import type { Database } from "@grabmarket/db";
import { won } from "@grabmarket/shared";
import { selectAll } from "../../shared/infra/rows.ts";
import type { RefundLine } from "../domain/refund.ts";
import type { RefundPayment, RefundRecords } from "../domain/refund-records.ts";

export class SqliteRefundRecords implements RefundRecords {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  lines(orderId: number): RefundLine[] {
    return selectAll<{ id: number; product_name: string; unit_price: number; quantity: number; returned: number }>(
      this.#db,
      `SELECT i.id, i.product_name, i.unit_price, i.quantity,
              (SELECT COALESCE(SUM(ri.quantity), 0) FROM return_request_items ri JOIN return_requests r ON r.id = ri.return_id
                WHERE ri.order_item_id = i.id AND r.state IN ('requested', 'approved')) AS returned
         FROM order_items i WHERE i.order_id = ? ORDER BY i.id`,
      orderId,
    ).map((row) => ({
      orderItemId: row.id,
      productName: row.product_name,
      unitPrice: won(row.unit_price),
      quantity: row.quantity,
      // 환불 실행이 아직 없어 환불한 수량은 없다.
      refundedQuantity: 0,
      returnedQuantity: row.returned,
    }));
  }

  payment(orderId: number): RefundPayment | undefined {
    const [row] = selectAll<{ coupon_discount: number; paid_amount: number; point_used: number; refunded_points: number; pg_payment_id: string | null }>(
      this.#db,
      "SELECT coupon_discount, paid_amount, point_used, refunded_points, pg_payment_id FROM order_payments WHERE order_id = ?",
      orderId,
    );
    if (row === undefined) return undefined;
    return {
      couponDiscount: won(row.coupon_discount),
      cardPaid: won(row.paid_amount),
      pointUsed: won(row.point_used),
      pointRefunded: won(row.refunded_points),
      pgPaymentId: row.pg_payment_id,
    };
  }
}
