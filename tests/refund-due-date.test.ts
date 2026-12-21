import { ROUTES, buildPath } from "@grabmarket/contracts";
import { describe, expect, it } from "vitest";
import { ACCOUNT, createTestApp, givePoints, loginAs, orderBody, PRODUCT, type TestApp } from "./support/test-app.ts";

// 감귤 1상자 17,900원 + 배송비. 금액은 주문 응답의 total과 비교한다.
type Schedule = { cardDueDate: string | null; cardOverdue: boolean };
type Detail = { refundSchedule?: Schedule; payment: { refundedAmount: number; refundedPoints: number } };

/** testApp의 시계를 그 시각으로 옮긴다. FixedClock은 앞으로만이 아니라 차이만큼 움직인다. */
function moveTo({ clock }: TestApp, at: string): void {
  clock.advance(new Date(at).getTime() - clock.now().getTime());
}

async function cancelledOrder(testApp: TestApp, cancelledAt: string, usePoints = 0) {
  moveTo(testApp, cancelledAt);
  const customer = await loginAs(testApp.app, ACCOUNT.customerA);
  const placed = await customer.post("/api/checkout").send({ ...orderBody([{ productId: PRODUCT.tangerine, quantity: 1 }]), usePoints }).expect(201);
  const { id } = (placed.body as { order: { id: number } }).order;
  await customer.post(buildPath(ROUTES.orderCancel, { orderId: id })).send({}).expect(200);
  return { id, customer };
}

/** 시계를 옮기면 세션이 끝날 수 있어 다시 로그인해 읽는다 */
async function detailAt(testApp: TestApp, orderId: number, at: string): Promise<Detail> {
  moveTo(testApp, at);
  const customer = await loginAs(testApp.app, ACCOUNT.customerA);
  return (await customer.get(`/api/order-extras/${String(orderId)}`).expect(200)).body as Detail;
}

describe("취소 주문의 카드 환불 예정일", () => {
  it.each([
    ["공휴일(12-25)과 주말을 뺀다", "2026-12-22T03:00:00.000Z", "2026-12-28"],
    ["금요일 취소는 주말을 뺀다", "2026-11-13T03:00:00.000Z", "2026-11-18"],
    ["UTC로는 전날이어도 한국 날짜로 센다", "2026-11-12T16:00:00.000Z", "2026-11-18"],
  ])("%s", async (_name, cancelledAt, due) => {
    const testApp = createTestApp();
    const { id } = await cancelledOrder(testApp, cancelledAt);

    expect((await detailAt(testApp, id, cancelledAt)).refundSchedule).toEqual({ cardDueDate: due, cardOverdue: false });
  });

  it("예정일 당일(한국 시간 끝)까지는 지남이 아니고 다음 날 0시부터 지남이다", async () => {
    const testApp = createTestApp();
    const { id } = await cancelledOrder(testApp, "2026-11-13T03:00:00.000Z");

    // 한국 11-18 23:59
    expect((await detailAt(testApp, id, "2026-11-18T14:59:00.000Z")).refundSchedule?.cardOverdue).toBe(false);
    // 한국 11-19 00:00
    expect((await detailAt(testApp, id, "2026-11-18T15:00:00.000Z")).refundSchedule?.cardOverdue).toBe(true);
  });

  it("카드와 포인트를 함께 쓴 주문은 수단별 환불액이 각각 나온다", async () => {
    const testApp = createTestApp();
    givePoints(testApp.db, 2, 5000);
    const { id, customer } = await cancelledOrder(testApp, "2026-11-13T03:00:00.000Z", 3000);

    const body = (await customer.get(`/api/order-extras/${String(id)}`).expect(200)).body as Detail & { order: { total: number }; payment: { paidAmount: number } };
    expect(body.payment.refundedPoints).toBe(3000);
    expect(body.payment.refundedAmount).toBe(body.payment.paidAmount);
  });

  it("취소 시각 기록이 없으면 날짜와 지남을 지어내지 않는다", async () => {
    const testApp = createTestApp();
    const { id } = await cancelledOrder(testApp, "2026-11-13T03:00:00.000Z");
    testApp.db.prepare("DELETE FROM order_cancellations WHERE order_id = ?").run(id);

    expect((await detailAt(testApp, id, "2026-12-01T03:00:00.000Z")).refundSchedule).toEqual({ cardDueDate: null, cardOverdue: false });
  });

  it("취소하지 않은 주문에는 예정 정보가 없고, 남의 주문은 404다", async () => {
    const testApp = createTestApp();
    const customer = await loginAs(testApp.app, ACCOUNT.customerA);
    const other = await loginAs(testApp.app, ACCOUNT.customerB);
    const placed = await customer.post(ROUTES.orders).send(orderBody([{ productId: PRODUCT.tangerine, quantity: 1 }])).expect(201);
    const { id } = (placed.body as { order: { id: number } }).order;

    const body = (await customer.get(`/api/order-extras/${String(id)}`).expect(200)).body as Detail;
    expect(body.refundSchedule).toBeUndefined();

    await customer.post(buildPath(ROUTES.orderCancel, { orderId: id })).send({}).expect(200);
    await other.get(`/api/order-extras/${String(id)}`).expect(404);
  });
});
