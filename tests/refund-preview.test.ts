import { buildPath, InquiryDetailResponseSchema, MyInquiryResponseSchema, OrderResponseSchema, RefundPreviewResponseSchema, ROUTES } from "@grabmarket/contracts";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { ACCOUNT, createTestApp, givePoints, loginAs, orderBody, PRODUCT } from "./support/test-app.ts";

interface SetupOptions {
  items?: { productId: number; quantity: number }[];
  /** 주문 전에 바꿔 둘 상품 가격 */
  prices?: { productId: number; price: number }[];
  couponDiscount?: number;
  usePoints?: number;
}

async function setup({ items = [{ productId: PRODUCT.socks, quantity: 3 }], prices = [], couponDiscount = 0, usePoints = 0 }: SetupOptions = {}) {
  const { app, db } = createTestApp();
  for (const { productId, price } of prices) db.prepare("UPDATE products SET price = ? WHERE id = ?").run(price, productId);
  if (couponDiscount > 0) {
    db.prepare(
      "INSERT INTO coupons (code, name, discount_amount, min_order_amount, starts_at, ends_at, issue_limit, issued_count, used_count, created_by, created_at) VALUES ('REFUND', '환불 테스트 쿠폰', ?, 0, '2020-01-01T00:00:00.000Z', '2099-12-31T00:00:00.000Z', 10, 0, 0, 1, '2020-01-01T00:00:00.000Z')",
    ).run(couponDiscount);
  }
  if (usePoints > 0) givePoints(db, 2, usePoints);
  const customer = await loginAs(app, ACCOUNT.customerA);
  const placed = await customer
    .post("/api/checkout")
    .send({ ...orderBody(items), ...(couponDiscount > 0 && { couponCode: "REFUND" }), usePoints })
    .expect(201);
  const { order } = OrderResponseSchema.parse(placed.body);
  const asked = await customer
    .post(ROUTES.myInquiries)
    .send({ idempotencyKey: crypto.randomUUID(), category: "return_refund", orderId: order.id, title: "하나가 찢어졌어요", body: "세 개 중 하나만 환불해 주세요." })
    .expect(201);
  const { inquiry } = MyInquiryResponseSchema.parse(asked.body);
  const params = { inquiryId: inquiry.id };
  const agent = await loginAs(app, ACCOUNT.agent);
  const detail = async () => InquiryDetailResponseSchema.parse((await agent.get(buildPath(ROUTES.supportInquiry, params)).expect(200)).body);
  const orderItemIds = (db.prepare("SELECT id FROM order_items WHERE order_id = ? ORDER BY id").all(order.id) as { id: number }[]).map((row) => row.id);
  const [orderItemId = 0] = orderItemIds;
  const path = buildPath(ROUTES.supportRefundPreview, params);
  const body = { items: [{ orderItemId, quantity: 1 }] };
  const deliver = () => db.prepare("UPDATE orders SET status = 'delivered' WHERE id = ?").run(order.id);
  return { app, db, customer, agent, orderId: order.id, orderItemIds, detail, path, body, deliver };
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

  it("29,900원 3개를 쿠폰 · 포인트로 산 주문에서 1개만 환불하는 금액을 보여 준다", async () => {
    const { db, agent, orderItemIds, path, body, deliver } = await setup({
      prices: [{ productId: PRODUCT.socks, price: 29_900 }],
      couponDiscount: 3_000,
      usePoints: 500,
    });
    deliver();
    const before = snapshot(db);
    const quote = RefundPreviewResponseSchema.parse((await agent.post(path).send(body).expect(200)).body);
    expect(quote).toEqual({
      lines: [{ orderItemId: orderItemIds[0], productName: "면 양말 3켤레", quantity: 1, amount: 29_900, couponShare: 1_000, refundAmount: 28_900 }],
      total: 28_900,
      card: 28_733,
      points: 167,
    });
    expect(snapshot(db)).toEqual(before);
  });

  it("PRD 예시 주문에서 10,000원 줄의 환불 금액을 보여 준다", async () => {
    const { agent, orderItemIds, path, deliver } = await setup({
      items: [
        { productId: PRODUCT.tangerine, quantity: 1 },
        { productId: PRODUCT.charger, quantity: 1 },
        { productId: PRODUCT.socks, quantity: 1 },
      ],
      prices: [
        { productId: PRODUCT.tangerine, price: 20_000 },
        { productId: PRODUCT.charger, price: 10_000 },
      ],
      couponDiscount: 3_000,
      usePoints: 5_000,
    });
    deliver();
    const response = await agent.post(path).send({ items: [{ orderItemId: orderItemIds[1], quantity: 1 }] }).expect(200);
    expect(RefundPreviewResponseSchema.parse(response.body)).toEqual({
      lines: [{ orderItemId: orderItemIds[1], productName: "USB-C 고속 충전기 35W", quantity: 1, amount: 10_000, couponShare: 857, refundAmount: 9_143 }],
      total: 9_143,
      card: 7_714,
      points: 1_429,
    });
  });

  it("전액 포인트로 결제한 주문은 결제사 거래가 없어도 포인트로만 환불한다", async () => {
    // 양말 15,000원 + 배송비 3,000원을 모두 포인트로 낸다.
    const { agent, orderItemIds, detail, path, body, deliver } = await setup({ usePoints: 18_000 });
    deliver();
    expect((await detail()).refund?.blockedReason).toBeNull();
    const quote = RefundPreviewResponseSchema.parse((await agent.post(path).send(body).expect(200)).body);
    expect(quote).toEqual({
      lines: [{ orderItemId: orderItemIds[0], productName: "면 양말 3켤레", quantity: 1, amount: 5_000, couponShare: 0, refundAmount: 5_000 }],
      total: 5_000,
      card: 0,
      points: 5_000,
    });
  });

  it.each([
    ["결제 내역이 없는 주문", "DELETE FROM order_payments", "결제 내역이 없는 주문이라 환불할 수 없어요"],
    ["카드로 냈는데 결제사 거래가 없는 주문", "UPDATE order_payments SET pg_payment_id = NULL", "카드 결제의 결제사 거래가 없어 환불할 수 없어요"],
  ])("%s은 이유를 보이고 거절한다", async (_name, sql, reason) => {
    const { db, agent, detail, path, body, deliver } = await setup();
    deliver();
    db.prepare(sql).run();
    expect((await detail()).refund?.blockedReason).toBe(reason);
    const response = await agent.post(path).send(body).expect(409);
    expect(response.body).toMatchObject({ error: { code: "REFUND_NOT_ALLOWED", message: reason } });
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
