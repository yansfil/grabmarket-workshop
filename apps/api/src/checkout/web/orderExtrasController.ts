// 주문 상세 (결제 내역·배송·취소·반품 정보를 같이 싣는다)
import type { Router } from "express";
import { addBusinessDays, addHours, courierName, fmtMdHm, getDb, getServices, isAdmin, loadPayment, mustLogin, notFoundError, ok, one, paramInt, wrap, ymd } from "../../legacy/legacyUtils.ts";
import { SqliteOrderRepository } from "../../orders/infra/sqlite-order-repository.ts";
import { toOrderDetailDto } from "../../orders/web/order-mapper.ts";
import { isCancellable } from "../../orders/domain/order-status.ts";
import { eligibilityFor, forOrder } from "../../returns/returnManager.ts";

export function paymentDto(pay: any): any {
  if (!pay) return null;
  const coupon = pay.coupon_id ? one("SELECT code, name FROM coupons WHERE id = ?", pay.coupon_id) : null;
  return {
    couponCode: coupon ? coupon.code : null,
    couponName: coupon ? coupon.name : null,
    couponDiscount: pay.coupon_discount,
    pointUsed: pay.point_used,
    paidAmount: pay.paid_amount,
    rewardPoints: pay.reward_points,
    refundedAmount: pay.refunded_amount,
    refundedPoints: pay.refunded_points,
    refundStatus: pay.refund_status,
  };
}

const CARD_REFUND_BUSINESS_DAYS = 3;

// legacyUtils의 날짜 계산은 UTC 날짜 기준이라, 9시간을 더해 한국 날짜를 만들어 넘긴다.
function kstDate(value: string | Date): string {
  return ymd(addHours(value, 9));
}

/** 카드 환불 예정일(한국 날짜)과 지남 여부. 취소 시각 기록이 없으면 날짜를 지어내지 않는다. */
function cardRefundSchedule(cancelledAt: string | null): { cardDueDate: string | null; cardOverdue: boolean } {
  if (!cancelledAt) return { cardDueDate: null, cardOverdue: false };
  const cardDueDate = ymd(addBusinessDays(kstDate(cancelledAt), CARD_REFUND_BUSINESS_DAYS));
  return { cardDueDate, cardOverdue: kstDate(getServices().clock.now()) > cardDueDate };
}

function cancelInfo(order: any): any {
  if (order.status === "cancelled") {
    const c = one("SELECT * FROM order_cancellations WHERE order_id = ?", order.id);
    return { cancellable: false, cancelBlockedReason: "이미 취소된 주문이에요.", cancelledAt: c ? c.created_at : null, cancelledAtText: c ? fmtMdHm(c.created_at) : null, refundSchedule: cardRefundSchedule(c ? c.created_at : null) };
  }
  if (isCancellable(order.status)) return { cancellable: true, cancelBlockedReason: null, cancelledAt: null, cancelledAtText: null };
  return {
    cancellable: false,
    cancelBlockedReason: order.status === "delivered" ? "배송이 끝난 주문은 반품으로 신청해 주세요." : "배송이 시작돼 취소할 수 없어요. 받은 뒤 반품을 신청해 주세요.",
    cancelledAt: null,
    cancelledAtText: null,
  };
}

export function registerOrderExtrasRoutes(router: Router): void {
  router.get(
    "/api/order-extras/:orderId",
    wrap((req, res) => {
      const user = mustLogin(res);
      const orders = new SqliteOrderRepository(getDb());
      const orderId = paramInt(req, "orderId");
      // 고객은 내 주문만, 남의 주문이면 있다는 사실도 드러내지 않고 404. 관리자는 모든 주문.
      const order = isAdmin(user) ? orders.findById(orderId) : orders.findForCustomer(user.id, orderId);
      if (!order) throw notFoundError("주문을 찾을 수 없습니다.");
      const shipment = one("SELECT * FROM shipments WHERE order_id = ?", order.id);
      ok(res, {
        order: { ...toOrderDetailDto(order), customerName: order.customer.name },
        payment: paymentDto(loadPayment(order.id)),
        shipment: shipment
          ? { courierCode: shipment.courier_code, courierName: courierName(shipment.courier_code), trackingNo: shipment.tracking_no, deliveredAt: shipment.delivered_at }
          : null,
        ...cancelInfo(order),
        ...eligibilityFor({ id: order.id, status: order.status }),
        returns: forOrder(order.id),
      });
    }),
  );
}
