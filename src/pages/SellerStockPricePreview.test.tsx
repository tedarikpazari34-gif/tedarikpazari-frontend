// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import SellerProductBulkImportPage from "./SellerProductBulkImportPage";

vi.mock("../components/SellerLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("../components/SellerXmlFeedManager", () => ({ default: () => null }));
vi.mock("../components/SellerTrendyolConnectionForm", () => ({ default: () => null }));
vi.mock("../components/SellerN11ConnectionForm", () => ({ default: () => null }));
vi.mock("../components/SellerImportHistory", () => ({
  default: ({ onOpen }: { onOpen: (id: string) => void }) => (
    <button type="button" onClick={() => onOpen("stock-price-test")}>Geçmiş kaydını aç</button>
  ),
}));

afterEach(() => {
  cleanup();
  localStorage.removeItem("token");
  vi.unstubAllGlobals();
});

it("geçmişten açılan toplu düzenlemede eski ve yeni değerleri gösterir", async () => {
  localStorage.setItem("token", "seller-token");
  const respond = (data: unknown) => new Response(JSON.stringify(data));
  const job = {
    id: "stock-price-test",
    source: "STOCK_PRICE",
    status: "READY",
    originalFileName: "Toplu stok ve fiyat düzenlemesi",
    totalRows: 2,
    readyRows: 2,
    errorRows: 0,
    newRows: 0,
    updateRows: 2,
    unchangedRows: 0,
    processedRows: 0,
    createdAt: "2026-12-07T19:00:00.000Z",
  };
  const row = { action: "UPDATE", errors: [], processedAt: null };

  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 0));
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL) => {
    const path = new URL(String(input)).pathname;
    if (path.endsWith("/bulk-import/jobs/stock-price-test")) return respond(job);
    if (path.endsWith("/bulk-import/jobs/stock-price-test/rows")) {
      return respond({
        page: 1, limit: 20, total: 2, totalPages: 1,
        rows: [
          { ...row, id: "row-a", productId: "product-a", rowNumber: 1, sku: "SKU-A",
            normalized: { title: "Tekil ürün", price: { before: "90", after: "101.25" } } },
          { ...row, id: "row-b", productId: "product-b", rowNumber: 2, sku: "SKU-B",
            normalized: { title: "Varyantlı ürün", variantName: "Mavi",
              stock: { before: 20, after: 28, reserved: 8 } } },
        ],
      });
    }
    return respond([]);
  }));

  render(<SellerProductBulkImportPage />);
  fireEvent.click(screen.getByRole("button", { name: "Geçmiş kaydını aç" }));

  const stockHeading = await screen.findByRole("columnheader", {
    name: "Toplam stok (önce → sonra)",
  });
  const table = within(stockHeading.closest("table")!);
  const priceRow = within(table.getByRole("row", { name: /SKU-A/ }));
  const stockRow = within(table.getByRole("row", { name: /SKU-B/ }));

  expect(screen.getByText("Toplu stok ve fiyat", { exact: true })).toBeTruthy();
  expect(priceRow.getByRole("cell", { name: "90 → 101.25 TL" })).toBeTruthy();
  expect(priceRow.getByRole("cell", { name: "Değişmeyecek" })).toBeTruthy();
  expect(stockRow.getByRole("cell", { name: "Varyantlı ürün / Mavi" })).toBeTruthy();
  expect(stockRow.getByRole("cell", { name: "20 → 28" })).toBeTruthy();
  expect(stockRow.getByRole("cell", { name: "8" })).toBeTruthy();
  expect(stockRow.getByRole("cell", { name: "Değişmeyecek" })).toBeTruthy();
});
