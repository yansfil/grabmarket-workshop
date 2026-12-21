import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { installFakeApi } from "../test/fake-api.ts";
import { renderApp } from "../test/render-app.tsx";

const api = installFakeApi();

const USER = { id: 2, email: "customer1@grabmarket.test", name: "김하늘", role: "customer", phone: null, address: null };

function serve({ status = "cancelled", card = 17_900, points = 3_000, due = "2026-12-28" as string | null, overdue = false }) {
  api.on("GET /api/auth/me", () => ({ json: { user: USER } }));
  api.on("GET /api/order-extras/7", () => ({
    json: {
      order: {
        id: 7,
        orderNumber: "GM-20261222-0001",
        status,
        items: [],
        subtotal: card + points,
        shippingFee: 0,
        total: card + points,
        paymentMethod: "virtual",
        shipping: { recipientName: "김하늘", phone: "010-1234-5678", address: "서울" },
        createdAt: "2026-12-22T01:00:00.000Z",
      },
      payment: { couponCode: null, couponName: null, couponDiscount: 0, pointUsed: points, paidAmount: card, rewardPoints: 0, refundedAmount: card, refundedPoints: points, refundStatus: "full" },
      shipment: null,
      cancellable: false,
      cancelBlockedReason: "이미 취소된 주문이에요.",
      cancelledAtText: null,
      returnable: false,
      returnBlockedReason: null,
      returns: [],
      ...(status === "cancelled" ? { refundSchedule: { cardDueDate: due, cardOverdue: overdue } } : {}),
    },
  }));
}

async function rows() {
  renderApp("/orders/7");
  const section = await screen.findByRole("region", { name: "환불 예정" });
  return within(section).getAllByRole("listitem").map((item) => item.textContent);
}

describe("취소 주문의 환불 예정 안내", () => {
  it("카드와 포인트를 함께 썼으면 두 줄이 각각 금액과 함께 보인다", async () => {
    serve({});

    expect(await rows()).toEqual(["포인트 3,000P바로 돌려드렸어요", "카드 17,900원12월 28일까지"]);
    expect(screen.queryByRole("link", { name: "1:1 문의해 주세요" })).not.toBeInTheDocument();
  });

  it("포인트로만 결제했으면 포인트 줄만 보인다", async () => {
    serve({ card: 0 });

    expect(await rows()).toEqual(["포인트 3,000P바로 돌려드렸어요"]);
  });

  it("카드로만 결제했으면 카드 줄만 보인다", async () => {
    serve({ points: 0 });

    expect(await rows()).toEqual(["카드 17,900원12월 28일까지"]);
  });

  it("예정일이 지났으면 1:1 문의 링크를 덧붙인다", async () => {
    serve({ points: 0, overdue: true });

    expect(await rows()).toEqual(["카드 17,900원12월 28일까지지났는데 안 들어왔으면 1:1 문의해 주세요"]);
    expect(screen.getByRole("link", { name: "1:1 문의해 주세요" })).toHaveAttribute("href", "/inquiries/new");
  });

  it("취소 시각 기록이 없으면 카드는 금액만 보이고, 포인트 줄은 그대로다", async () => {
    serve({ due: null });

    expect(await rows()).toEqual(["포인트 3,000P바로 돌려드렸어요", "카드 17,900원"]);
  });

  it.each([
    ["취소하지 않은 주문", { status: "paid" }],
    ["환불이 0원인 주문", { card: 0, points: 0 }],
  ])("%s에는 안내가 없다", async (_name, options) => {
    serve(options);
    renderApp("/orders/7");

    await screen.findByRole("heading", { name: /GM-20261222-0001/ });
    expect(screen.queryByRole("region", { name: "환불 예정" })).not.toBeInTheDocument();
  });
});
