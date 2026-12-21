// 환불 계산에 쓰는 주문 기록. 조회만 한다.
import type { Money } from "@grabmarket/shared";
import type { RefundLine } from "./refund.ts";

export interface RefundPayment {
  couponDiscount: Money;
  cardPaid: Money;
  pointUsed: Money;
  pointRefunded: Money;
  /** 결제사 거래 번호. 포인트 · 쿠폰으로만 낸 주문은 null */
  pgPaymentId: string | null;
}

export interface RefundRecords {
  lines(orderId: number): RefundLine[];
  /** 결제 내역이 없는 주문이면 undefined */
  payment(orderId: number): RefundPayment | undefined;
}
