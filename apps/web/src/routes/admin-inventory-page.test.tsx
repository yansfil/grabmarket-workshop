import type { InventoryItem, StockLevel } from "@grabmarket/contracts";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { installFakeApi } from "../test/fake-api.ts";
import { renderApp } from "../test/render-app.tsx";

const api = installFakeApi();

function item(productId: number, productName: string, quantity: number, safetyStock: number, stockLevel: StockLevel): InventoryItem {
  return { productId, productName, categoryName: "식품", quantity, safetyStock, stockLevel, updatedAt: "2026-11-14T01:00:00.000Z" };
}

const ITEMS = [item(1, "감귤", 4, 5, "low"), item(2, "백미", 2, 5, "low"), item(3, "젤리", 0, 5, "sold_out"), item(4, "수건", 5, 5, "normal"), item(5, "양말", 3, 0, "normal")];

function serve(items: InventoryItem[]) {
  api.on("GET /api/admin/inventory", () => ({ json: { items } }));
}

beforeEach(() => {
  api.on("GET /api/auth/me", () => ({ json: { user: { id: 1, name: "운영자", email: "admin@grabmarket.test", role: "admin", phone: null, address: null } } }));
  api.on("GET /api/admin/inventory/1/movements", () => ({ json: { item: ITEMS[0], movements: [] } }));
  serve(ITEMS);
});

/** 표에 보이는 줄을 "상품 | 수량 칸" 꼴로 */
function rows() {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole("cell");
      return `${cells[0]?.textContent} | ${cells[2]?.textContent}`;
    });
}

const onlyToggle = () => screen.getByRole("checkbox", { name: "부족한 상품만" });

describe("관리자 재고 화면의 부족 · 품절", () => {
  it("행마다 표시가 붙고 부족 · 품절 수가 보인다", async () => {
    renderApp("/admin/inventory");

    expect(await screen.findByRole("button", { name: "부족 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "품절 1" })).toBeInTheDocument();
    expect(rows()).toEqual(["감귤 | 부족4개", "백미 | 부족2개", "젤리 | 품절0개", "수건 | 5개", "양말 | 3개"]);
  });

  it("필터마다 해당 상품만 보이고 숫자는 그대로이며 전체로 돌아간다", async () => {
    renderApp("/admin/inventory");

    await userEvent.click(await screen.findByRole("checkbox", { name: "부족한 상품만" }));
    expect(rows()).toEqual(["감귤 | 부족4개", "백미 | 부족2개", "젤리 | 품절0개"]);
    expect(screen.getByText("부족 · 품절 상품만 보는 중")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "부족 2" }));
    expect(rows()).toEqual(["감귤 | 부족4개", "백미 | 부족2개"]);
    expect(onlyToggle()).not.toBeChecked();

    await userEvent.click(screen.getByRole("button", { name: "품절 1" }));
    expect(rows()).toEqual(["젤리 | 품절0개"]);
    expect(screen.getByRole("button", { name: "부족 2" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "전체 보기" }));
    expect(rows()).toHaveLength(5);
  });

  it("필터를 켠 채 입고하면 새로고침 없이 빠지고, 입고에서는 모든 상품을 고를 수 있다", async () => {
    api.on("POST /api/admin/inventory/1/inbound", () => ({
      status: 201,
      json: {
        item: item(1, "감귤", 5, 5, "normal"),
        movement: { id: 1, kind: "inbound", quantityDelta: 1, quantityAfter: 5, orderNumber: null, memo: null, createdByName: "운영자", createdAt: "2026-11-14T02:00:00.000Z" },
      },
    }));
    renderApp("/admin/inventory");
    await userEvent.click(await screen.findByRole("button", { name: "부족 2" }));

    await userEvent.click(screen.getByRole("button", { name: "입고 등록" }));
    const drawer = screen.getByRole("dialog");
    expect(within(drawer).getAllByRole("option").map((option) => option.textContent)).toEqual(["감귤", "백미", "젤리", "수건", "양말"]);
    await userEvent.selectOptions(within(drawer).getByLabelText("상품"), "1");
    await userEvent.type(within(drawer).getByLabelText("입고 수량"), "1");
    await userEvent.click(within(drawer).getByRole("button", { name: "입고 등록" }));

    expect(await screen.findByRole("button", { name: "부족 1" })).toBeInTheDocument();
    expect(rows()).toEqual(["백미 | 부족2개"]);
    await userEvent.click(screen.getByRole("button", { name: "전체 보기" }));
    expect(rows()[0]).toBe("감귤 | 5개");
  });

  it("필터에 맞는 상품이 없으면 빈 표 대신 안내한다", async () => {
    serve([item(4, "수건", 5, 5, "normal")]);
    renderApp("/admin/inventory");

    await userEvent.click(await screen.findByRole("button", { name: "품절 0" }));

    expect(screen.getByText("품절인 상품이 없어요")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
