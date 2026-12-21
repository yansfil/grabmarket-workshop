import { won } from "@grabmarket/shared";
import { describe, expect, it } from "vitest";
import { couponShares, quoteRefund, type RefundOrder } from "./refund.ts";

function line(orderItemId: number, unitPrice: number, quantity = 1, refundedQuantity = 0, returnedQuantity = 0) {
  return { orderItemId, productName: `상품${String(orderItemId)}`, unitPrice: won(unitPrice), quantity, refundedQuantity, returnedQuantity };
}

const EXAMPLE: RefundOrder = {
  lines: [line(1, 20_000), line(2, 10_000), line(3, 5_000)],
  couponDiscount: won(3_000),
  cardPaid: won(27_000),
  pointUsed: won(5_000),
};

describe("부분 환불 계산", () => {
  it("PRD 예시: 10,000원 줄은 쿠폰 몫 857원, 환불 9,143원 = 카드 7,714원 + 1,429P", () => {
    expect(quoteRefund(EXAMPLE, [{ orderItemId: 2, quantity: 1 }])).toMatchObject({
      lines: [{ amount: 10_000, couponShare: 857, refundAmount: 9_143 }],
      total: 9_143,
      card: 7_714,
      points: 1_429,
    });
  });

  it("쿠폰 몫의 합은 할인액과 같고, 남는 원은 소수점 아래가 큰 줄부터 준다", () => {
    expect(couponShares([won(20_000), won(10_000), won(5_000)], won(3_000))).toEqual([1_714, 857, 429]);
  });

  it("수량을 어떤 순서로 나눠 환불해도 합계 · 카드 · 포인트가 한 번에 환불한 것과 같다", () => {
    const order: RefundOrder = { lines: [line(1, 3_333, 3), line(2, 7_001, 2)], couponDiscount: won(1_000), cardPaid: won(18_001), pointUsed: won(5_000) };
    for (const sequence of [[1, 1, 1, 2, 2], [2, 1, 2, 1, 1]]) {
      const lines = order.lines.map((item) => ({ ...item }));
      const sum = { total: 0, card: 0, points: 0 };
      for (const orderItemId of sequence) {
        const quote = quoteRefund({ ...order, lines }, [{ orderItemId, quantity: 1 }]);
        sum.total += quote.total;
        sum.card += quote.card;
        sum.points += quote.points;
        const target = lines.find((item) => item.orderItemId === orderItemId);
        if (target !== undefined) target.refundedQuantity += 1;
      }
      expect(sum).toEqual({ total: 23_001, card: 18_001, points: 5_000 });
    }
  });

  it("전액 포인트 결제면 카드 몫은 0원이다", () => {
    expect(quoteRefund({ ...EXAMPLE, cardPaid: won(0), pointUsed: won(32_000) }, [{ orderItemId: 2, quantity: 1 }])).toMatchObject({ card: 0, points: 9_143 });
  });

  it.each([
    ["고른 줄 없음", []],
    ["수량 0", [{ orderItemId: 1, quantity: 0 }]],
    ["남은 수량 초과", [{ orderItemId: 1, quantity: 2 }]],
    ["다른 주문의 줄", [{ orderItemId: 99, quantity: 1 }]],
    ["같은 줄 두 번", [{ orderItemId: 1, quantity: 1 }, { orderItemId: 1, quantity: 1 }]],
  ])("거절: %s", (_name, selections) => {
    expect(() => quoteRefund(EXAMPLE, selections)).toThrow();
  });

  it("반품 신청한 수량은 고를 수 없고, 쿠폰이 금액 전부면 거절한다", () => {
    expect(() => quoteRefund({ ...EXAMPLE, lines: [line(1, 20_000, 1, 0, 1)] }, [{ orderItemId: 1, quantity: 1 }])).toThrow("0개까지");
    expect(() => quoteRefund({ ...EXAMPLE, couponDiscount: won(35_000), cardPaid: won(0), pointUsed: won(0) }, [{ orderItemId: 1, quantity: 1 }])).toThrow("0원");
  });
});
