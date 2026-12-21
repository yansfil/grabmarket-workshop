// 부분 환불 금액 계산. 금액은 정수 원이고, 나눗셈의 원 미만은 누적 기준으로 버려 나눠 환불해도 합이 같다.
import { type Money, sumMoney, won } from "@grabmarket/shared";
import { DomainError } from "../../shared/domain/domain-error.ts";

export interface RefundLine {
  orderItemId: number;
  productName: string;
  unitPrice: Money;
  quantity: number;
  /** 이미 환불한 수량 */
  refundedQuantity: number;
  /** 반품 · 교환을 신청했거나 승인된 수량 */
  returnedQuantity: number;
}

export interface RefundOrder {
  lines: RefundLine[];
  couponDiscount: Money;
  cardPaid: Money;
  pointUsed: Money;
}

export interface RefundSelection {
  orderItemId: number;
  quantity: number;
}

export interface RefundQuoteLine {
  orderItemId: number;
  productName: string;
  quantity: number;
  amount: Money;
  couponShare: Money;
  refundAmount: Money;
}

export interface RefundQuote {
  lines: RefundQuoteLine[];
  total: Money;
  card: Money;
  points: Money;
}

export function refundableQuantity(line: RefundLine): number {
  return Math.max(0, line.quantity - line.refundedQuantity - line.returnedQuantity);
}

/** floor(a × b / c). 곱이 안전 정수를 넘어도 틀리지 않게 BigInt로 계산한다. */
function floorShare(a: number, b: number, c: number): number {
  return Number((BigInt(a) * BigInt(b)) / BigInt(c));
}

/**
 * 쿠폰 할인을 줄 금액에 비례해 나눈다. 원 미만은 버리고, 남는 원은 소수점 아래가 큰 줄부터(같으면 앞 줄부터) 1원씩 준다.
 */
export function couponShares(lineTotals: Money[], discount: Money): Money[] {
  const sum = sumMoney(lineTotals);
  if (sum === 0) return lineTotals.map(() => won(0));
  const parts = lineTotals.map((lineTotal, index) => {
    const product = BigInt(discount) * BigInt(lineTotal);
    return { index, share: Number(product / BigInt(sum)), remainder: Number(product % BigInt(sum)) };
  });
  let left = discount - parts.reduce((total, part) => total + part.share, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left === 0) break;
    part.share += 1;
    left -= 1;
  }
  return parts.map((part) => won(part.share));
}

export function quoteRefund(order: RefundOrder, selections: RefundSelection[]): RefundQuote {
  const selected = new Map<number, number>();
  for (const { orderItemId, quantity } of selections) {
    const line = order.lines.find((item) => item.orderItemId === orderItemId);
    if (line === undefined) throw invalid("이 주문의 상품이 아니에요.");
    if (selected.has(orderItemId)) throw invalid("같은 상품을 두 번 골랐어요.");
    if (!Number.isInteger(quantity) || quantity <= 0) throw invalid("수량은 1개 이상이어야 해요.");
    if (quantity > refundableQuantity(line)) throw invalid(`${line.productName}은(는) ${String(refundableQuantity(line))}개까지 환불할 수 있어요.`);
    selected.set(orderItemId, quantity);
  }
  if (selected.size === 0) throw invalid("환불할 상품을 골라 주세요.");

  const lineTotals = order.lines.map((line) => won(line.unitPrice * line.quantity));
  const shares = couponShares(lineTotals, order.couponDiscount);
  let refundedBefore = 0;
  const lines: RefundQuoteLine[] = [];
  order.lines.forEach((line, index) => {
    const net = (lineTotals[index] ?? 0) - (shares[index] ?? 0);
    const before = floorShare(net, line.refundedQuantity, line.quantity);
    refundedBefore += before;
    const quantity = selected.get(line.orderItemId);
    if (quantity === undefined) return;
    const amount = won(line.unitPrice * quantity);
    const refundAmount = won(floorShare(net, line.refundedQuantity + quantity, line.quantity) - before);
    lines.push({ orderItemId: line.orderItemId, productName: line.productName, quantity, amount, couponShare: won(amount - refundAmount), refundAmount });
  });

  const total = sumMoney(lines.map((line) => line.refundAmount));
  if (total === 0) throw new DomainError("REFUND_NOT_ALLOWED", "환불할 금액이 0원이에요.");
  const paid = order.cardPaid + order.pointUsed;
  const cardBefore = floorShare(refundedBefore, order.cardPaid, paid);
  const card = won(floorShare(refundedBefore + total, order.cardPaid, paid) - cardBefore);
  return { lines, total, card, points: won(total - card) };
}

function invalid(message: string): DomainError {
  return new DomainError("VALIDATION_FAILED", message);
}
