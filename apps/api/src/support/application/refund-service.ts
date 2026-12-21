import { formatWon, type Money, won } from "@grabmarket/shared";
import { DomainError, notFound } from "../../shared/domain/domain-error.ts";
import type { CustomerOrder, CustomerRecords, PaymentLookup } from "../domain/customer-records.ts";
import type { InquiryRepository } from "../domain/inquiry.ts";
import { quoteRefund, refundableQuantity, type RefundQuote, type RefundSelection } from "../domain/refund.ts";
import type { RefundPayment, RefundRecords } from "../domain/refund-records.ts";

export interface RefundOptions {
  /** 환불할 수 없으면 그 이유 */
  blockedReason: string | null;
  lines: { orderItemId: number; productName: string; quantity: number; refundableQuantity: number }[];
}

/** 상담원 부분 환불. 지금은 금액을 계산해 보여 주기만 하고 아무것도 바꾸지 않는다. */
export class RefundService {
  readonly #inquiries: InquiryRepository;
  readonly #customers: CustomerRecords;
  readonly #records: RefundRecords;
  readonly #payments: PaymentLookup;

  constructor(inquiries: InquiryRepository, customers: CustomerRecords, records: RefundRecords, payments: PaymentLookup) {
    this.#inquiries = inquiries;
    this.#customers = customers;
    this.#records = records;
    this.#payments = payments;
  }

  options(order: CustomerOrder): RefundOptions {
    const lines = this.#records.lines(order.id).map((line) => ({
      orderItemId: line.orderItemId,
      productName: line.productName,
      quantity: line.quantity,
      refundableQuantity: refundableQuantity(line),
    }));
    const blocked = this.#check(order);
    if ("reason" in blocked) return { blockedReason: blocked.reason, lines };
    return { blockedReason: lines.every((line) => line.refundableQuantity === 0) ? "환불할 수 있는 수량이 남지 않았어요" : null, lines };
  }

  preview(inquiryId: number, selections: RefundSelection[]): RefundQuote {
    const inquiry = this.#inquiries.find(inquiryId);
    if (inquiry === undefined) throw notFound("문의");
    const order = inquiry.order === null ? undefined : this.#customers.findOrderOf(inquiry.customerId, inquiry.order.id);
    if (order === undefined) throw notFound("주문");
    const checked = this.#check(order);
    if ("reason" in checked) throw new DomainError("REFUND_NOT_ALLOWED", checked.reason);
    const { payment, cardRemaining } = checked;
    const quote = quoteRefund({ ...payment, lines: this.#records.lines(order.id) }, selections);
    const pointsRemaining = won(Math.max(0, payment.pointUsed - payment.pointRefunded));
    if (quote.card > cardRemaining || quote.points > pointsRemaining) {
      throw new DomainError(
        "REFUND_NOT_ALLOWED",
        `남은 금액이 모자라요. 카드 남은 ${formatWon(cardRemaining)} · 포인트 남은 ${pointsRemaining.toLocaleString("ko-KR")}P`,
      );
    }
    return quote;
  }

  /** 주문 단위로 환불할 수 있는지. 할 수 있으면 결제 내역과 카드 거래에 남은 금액 */
  #check(order: CustomerOrder): { reason: string } | { payment: RefundPayment; cardRemaining: Money } {
    if (order.status !== "delivered") return { reason: "배송완료 주문만 환불할 수 있어요" };
    const payment = this.#records.payment(order.id);
    if (payment === undefined) return { reason: "결제 내역이 없는 주문이라 환불할 수 없어요" };
    const transaction = this.#payments.forOrder(order.orderNumber).find((item) => item.id === payment.pgPaymentId);
    if (transaction === undefined && payment.cardPaid > 0) return { reason: "카드 결제의 결제사 거래가 없어 환불할 수 없어요" };
    return { payment, cardRemaining: won(transaction === undefined ? 0 : Math.max(0, transaction.amount - transaction.cancelledAmount)) };
  }
}
