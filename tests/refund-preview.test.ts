import { buildPath, InquiryDetailResponseSchema, MyInquiryResponseSchema, OrderResponseSchema, RefundPreviewResponseSchema, ROUTES } from "@grabmarket/contracts";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { ACCOUNT, createTestApp, loginAs, orderBody, PRODUCT } from "./support/test-app.ts";

async function setup() {
  const { app, db } = createTestApp();
  const customer = await loginAs(app, ACCOUNT.customerA);
  const placed = await customer.post("/api/checkout").send(orderBody([{ productId: PRODUCT.socks, quantity: 3 }]));
  const { order } = OrderResponseSchema.parse(placed.body);
  const asked = await customer
    .post(ROUTES.myInquiries)
    .send({ idempotencyKey: crypto.randomUUID(), category: "return_refund", orderId: order.id, title: "하나가 찢어졌어요", body: "세 개 중 하나만 환불해 주세요." })
    .expect(201);
  const { inquiry } = MyInquiryResponseSchema.parse(asked.body);
  const params = { inquiryId: inquiry.id };
  const agent = await loginAs(app, ACCOUNT.agent);
  const detail = async () => InquiryDetailResponseSchema.parse((await agent.get(buildPath(ROUTES.supportInquiry, params)).expect(200)).body);
  const { id: orderItemId } = db.prepare("SELECT id FROM order_items WHERE order_id = ?").get(order.id) as { id: number };
  const path = buildPath(ROUTES.supportRefundPreview, params);
  const body = { items: [{ orderItemId, quantity: 1 }] };
  const deliver = () => db.prepare("UPDATE orders SET status = 'delivered' WHERE id = ?").run(order.id);
  return { app, db, customer, agent, orderId: order.id, detail, path, body, deliver };
}

/** 미리 보기가 바꾸면 안 되는 것 */
function snapshot(db: Awaited<ReturnType<typeof setup>>["db"]) {
  return ["inventory", "inventory_movements", "orders", "order_payments", "partner_payments", "partner_payment_cancels", "point_balances", "point_ledger", "partner_messages", "notification_queue"].map(
    (table) => db.prepare(`SELECT * FROM ${table}`).all(),
  );
}

describe("부분 환불 미리 보기", () => {
  it("상담원 · 운영자가 금액을 계산해 보고, 아무것도 바뀌지 않는다", async () => {
    const { app, db, agent, detail, path, body, deliver } = await setup();
    deliver();
    expect((await detail()).refund).toMatchObject({ blockedReason: null, lines: [{ quantity: 3, refundableQuantity: 3 }] });
    const before = snapshot(db);
    for (const staff of [agent, await loginAs(app, ACCOUNT.admin)]) {
      const quote = RefundPreviewResponseSchema.parse((await staff.post(path).send(body).expect(200)).body);
      expect(quote).toMatchObject({ total: 5_000, card: 5_000, points: 0 });
    }
    expect(snapshot(db)).toEqual(before);
  });

  it("고객은 403, 로그인 전이면 401이다", async () => {
    const { app, customer, path, body, deliver } = await setup();
    deliver();
    await customer.post(path).send(body).expect(403);
    await request(app).post(path).send(body).expect(401);
  });

  it("배송완료 전 주문은 이유를 보이고 거절한다", async () => {
    const { agent, detail, path, body } = await setup();
    expect((await detail()).refund?.blockedReason).toContain("배송완료");
    const response = await agent.post(path).send(body).expect(409);
    expect(response.body).toMatchObject({ error: { code: "REFUND_NOT_ALLOWED" } });
  });

  it("반품 신청한 수량은 고를 수 없다", async () => {
    const { db, agent, orderId, detail, path, deliver } = await setup();
    deliver();
    db.prepare(
      "INSERT INTO return_requests (request_no, order_id, user_id, kind, reason_code, state, refund_amount, created_at) VALUES ('R-1', ?, 2, 'return', 'broken', 'requested', 10000, '2026-11-14T00:00:00.000Z')",
    ).run(orderId);
    db.prepare("INSERT INTO return_request_items (return_id, order_item_id, product_id, product_name, quantity, amount) SELECT 1, id, product_id, product_name, 2, 10000 FROM order_items WHERE order_id = ?").run(orderId);
    const [line] = (await detail()).refund?.lines ?? [];
    expect(line?.refundableQuantity).toBe(1);
    await agent.post(path).send({ items: [{ orderItemId: line?.orderItemId, quantity: 2 }] }).expect(400);
  });

  it("결제사에 남은 금액이 모자라면 거절한다", async () => {
    const { db, agent, path, body, deliver } = await setup();
    deliver();
    db.prepare("UPDATE partner_payments SET cancelled_amount = amount, status = 'cancelled'").run();
    const response = await agent.post(path).send(body).expect(409);
    expect(response.body).toMatchObject({ error: { code: "REFUND_NOT_ALLOWED" } });
  });
});
