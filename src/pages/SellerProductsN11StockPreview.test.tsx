// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import SellerProductsPage from "./SellerProductsPage";

vi.mock("../components/SellerLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "tr" },
  }),
}));

afterEach(() => {
  cleanup();
  localStorage.removeItem("token");
  vi.unstubAllGlobals();
});

it("stok önizleme düğmelerini doğru pazaryeri kartında gösterir ve n11 önizlemesini açar", async () => {
  localStorage.setItem("token", "test-token");
  const product = {
    unitType: "ADET",
    moq: 2,
    basePrice: "50",
    leadTimeDays: 1,
    stockType: "STOCK",
    vatRate: 20,
    rfqEnabled: false,
    isActive: true,
    isApproved: true,
    createdAt: "2026-12-06T00:00:00.000Z",
    variants: [],
  };
  const respond = (data: unknown) => new Response(JSON.stringify(data));
  const fetchMock = vi.fn(async (input: string) => {
    const path = new URL(input).pathname;
    if (path === "/api/products/mine") {
      return respond([
        { ...product, id: "n11-product", title: "n11 ürünü", n11StockPreviewAvailable: true },
        { ...product, id: "trendyol-product", title: "Trendyol ürünü", trendyolStockPreviewAvailable: true },
        { ...product, id: "manual-product", title: "Manuel ürün", n11StockPreviewAvailable: false },
      ]);
    }
    if (path === "/api/categories/tree") return respond([]);
    if (path === "/api/seller/marketplace-connections/n11/stock-preview/n11-product") {
      return respond({
        productId: "n11-product",
        currentStock: 20,
        sourceStock: 22,
        reservedQuantity: 3,
        difference: 2,
        belowReservation: false,
      });
    }
    throw new Error(`Beklenmeyen test isteği: ${path}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<SellerProductsPage />);
  const n11Card = (await screen.findByRole("heading", { name: "n11 ürünü" })).closest("article")!;
  const manualCard = screen.getByRole("heading", { name: "Manuel ürün" }).closest("article")!;
  const button = { name: "n11 stok önizlemesi" };

  expect(within(manualCard).queryByRole("button", button)).toBeNull();
  const trendyolCard = screen.getByRole("heading", { name: "Trendyol ürünü" }).closest("article")!;
  const trendyolButton = { name: "Trendyol stok önizlemesi" };
  expect(within(trendyolCard).getByRole("button", trendyolButton)).toBeTruthy();
  expect(within(trendyolCard).queryByRole("button", button)).toBeNull();
  expect(within(n11Card).queryByRole("button", trendyolButton)).toBeNull();
  expect(within(manualCard).queryByRole("button", trendyolButton)).toBeNull();
  fireEvent.click(within(n11Card).getByRole("button", button));

  const sourceStock = await within(n11Card).findByText("n11 stoğu");
  expect(sourceStock.nextElementSibling?.textContent).toBe("22");
  expect(within(manualCard).queryByText("n11 stoğu")).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining("/n11/stock-preview/n11-product"),
    { headers: { Authorization: "Bearer test-token" }, cache: "no-store" },
  );
});

it("reddedilen ürünü onay bekleyenlerden ayırır ve pasif ürünü açıklar", async () => {
  localStorage.setItem("token", "test-token");
  const baseProduct = {
    unitType: "ADET",
    moq: 2,
    basePrice: "50",
    leadTimeDays: 1,
    stockType: "STOCK",
    vatRate: 20,
    rfqEnabled: false,
    variants: [],
    createdAt: "2026-12-07T00:00:00.000Z",
  };
  const products = [
    {
      ...baseProduct,
      id: "rejected-product",
      title: "Reddedilen ürün",
      isApproved: false,
      isActive: false,
      marketplaceRejectedAt: "2026-12-07T01:00:00.000Z",
      marketplaceRejectionReason: "Ürün görseli eksik.",
    },
    {
      ...baseProduct,
      id: "pending-product",
      title: "İncelenen ürün",
      isApproved: false,
      isActive: true,
    },
    {
      ...baseProduct,
      id: "inactive-product",
      title: "Onaylı pasif ürün",
      isApproved: true,
      isActive: false,
    },
  ];

  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    const path = new URL(input).pathname;
    if (path === "/api/products/mine") return new Response(JSON.stringify(products));
    if (path === "/api/categories/tree") return new Response(JSON.stringify([]));
    throw new Error(`Beklenmeyen test isteği: ${path}`);
  }));

  render(<SellerProductsPage />);

  const rejected = (await screen.findByRole("heading", { name: "Reddedilen ürün" })).closest("article")!;
  expect(within(rejected).getByText("Reddedildi", { exact: true })).toBeTruthy();
  expect(within(rejected).getByText(/Ürün görseli eksik\./)).toBeTruthy();
  expect(screen.getByText("Ürün onaylı ve şu anda pasif.")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Onay Bekleyen", exact: true }));
  expect(screen.getByRole("heading", { name: "İncelenen ürün" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Reddedilen ürün" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Onaylı pasif ürün" })).toBeNull();
});
