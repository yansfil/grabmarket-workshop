import type { InquiryDetailResponse, RefundPreviewResponse } from "@grabmarket/contracts";
import { useRef, useState } from "react";
import { callApi, isApiError } from "../api/client.ts";
import { krw } from "../lib/format.ts";
import { Button } from "./button.tsx";

type Refund = NonNullable<InquiryDetailResponse["refund"]>;
type Result = { status: "empty" | "loading" } | { status: "done"; quote: RefundPreviewResponse } | { status: "failed"; message: string };

/** 주문 카드의 부분 환불: 줄 · 수량을 고르면 환불 금액의 계산을 보여 준다. 환불 실행은 아직 없다. */
export function RefundPanel({ inquiryId, refund }: { inquiryId: number; refund: Refund }) {
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [result, setResult] = useState<Result>({ status: "empty" });
  // 늦게 온 앞 계산이 새로 고른 수량의 결과를 덮지 않게 한다.
  const latest = useRef(0);

  async function pick(orderItemId: number, quantity: number) {
    const next = { ...quantities, [orderItemId]: quantity };
    setQuantities(next);
    const request = ++latest.current;
    const items = Object.entries(next)
      .filter(([, count]) => count > 0)
      .map(([id, count]) => ({ orderItemId: Number(id), quantity: count }));
    if (items.length === 0) {
      setResult({ status: "empty" });
      return;
    }
    setResult({ status: "loading" });
    try {
      const quote = await callApi("previewRefund", { params: { inquiryId }, body: { items } });
      if (request === latest.current) setResult({ status: "done", quote });
    } catch (error) {
      if (!isApiError(error)) throw error;
      if (request === latest.current) setResult({ status: "failed", message: error.message });
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      <Button variant="secondary" size="sm" disabled={refund.blockedReason !== null} aria-expanded={open} onClick={() => { setOpen(!open); }}>
        부분 환불
      </Button>
      {refund.blockedReason !== null && <p className="mt-1.5 text-xs-plus text-ink-3">{refund.blockedReason}</p>}
      {open && refund.blockedReason === null && (
        <div className="mt-3 flex flex-col gap-3">
          <ul className="flex flex-col gap-2">
            {refund.lines.map((line) => (
              <li key={line.orderItemId} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-2">
                  {line.productName}
                  <span className="block text-xs-plus text-ink-3 tabular-nums">
                    주문 {line.quantity}개 · 환불 가능 {line.refundableQuantity}개
                  </span>
                </span>
                <select
                  aria-label={`${line.productName} 환불 수량`}
                  value={quantities[line.orderItemId] ?? 0}
                  disabled={line.refundableQuantity === 0}
                  onChange={(event) => void pick(line.orderItemId, Number(event.target.value))}
                  className="h-9 shrink-0 rounded-md border border-line bg-ground px-3 text-sm font-semibold text-ink"
                >
                  {Array.from({ length: line.refundableQuantity + 1 }, (_, count) => (
                    <option key={count} value={count}>
                      {count}개
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <div aria-live="polite">
            {result.status === "empty" && <p className="text-xs-plus text-ink-3">환불할 상품의 수량을 골라 주세요</p>}
            {result.status === "loading" && <p className="text-xs-plus text-ink-3">계산하는 중</p>}
            {result.status === "failed" && <p className="rounded-sm bg-danger-soft px-3 py-2 text-xs-plus font-semibold text-danger">{result.message}</p>}
            {result.status === "done" && <Quote quote={result.quote} />}
          </div>
          <p className="text-xs-plus text-ink-3">배송비 · 재고는 그대로예요. 지금은 금액만 계산하고 환불은 실행되지 않아요</p>
        </div>
      )}
    </div>
  );
}

function Quote({ quote }: { quote: RefundPreviewResponse }) {
  return (
    <div className="rounded-sm border border-line px-3 py-2 text-sm leading-6 tabular-nums">
      <ul className="flex flex-col gap-1.5">
        {quote.lines.map((line) => (
          <li key={line.orderItemId}>
            <span className="text-ink-2">
              {line.productName} {line.quantity}개
            </span>
            <span className="block text-right text-ink">
              상품 {krw(line.amount)} − 쿠폰 몫 {krw(line.couponShare)} = {krw(line.refundAmount)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between border-t border-line pt-2 font-extrabold text-ink">
        <span>환불액</span>
        <span>{krw(quote.total)}</span>
      </p>
      <p className="text-right text-ink-2">
        카드 {krw(quote.card)} + 포인트 {quote.points.toLocaleString("ko-KR")}P
      </p>
    </div>
  );
}
