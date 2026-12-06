// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SellerN11StockPreview from "./SellerN11StockPreview";

const apiUrl = "https://example.test/api";
const productId = "product-test";

beforeEach(() => {
  localStorage.setItem("token", "test-token");
});

afterEach(() => {
  cleanup();
  localStorage.removeItem("token");
  vi.unstubAllGlobals();
});

function openPreview() {
  render(<SellerN11StockPreview apiUrl={apiUrl} productId={productId} />);
  fireEvent.click(screen.getByRole("button", { name: "n11 stok önizlemesi" }));
}

it("stok farkını ve rezervasyon uyarısını salt okunur istekle gösterir", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    productId,
    currentStock: 20,
    sourceStock: 5,
    reservedQuantity: 8,
    difference: -15,
    belowReservation: true,
  })));
  vi.stubGlobal("fetch", fetchMock);

  openPreview();

  await screen.findByText("n11 stoğu, siparişlere ayrılan miktarın altında.");
  expect(screen.getByText("Nex stoğu").nextElementSibling?.textContent).toBe("20");
  expect(screen.getByText("n11 stoğu").nextElementSibling?.textContent).toBe("5");
  expect(screen.getByText("Siparişlere ayrılan").nextElementSibling?.textContent).toBe("8");
  expect(screen.getByText("Stok farkı (n11 − Nex)").nextElementSibling?.textContent).toBe("-15");
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    `${apiUrl}/seller/marketplace-connections/n11/stock-preview/${productId}`,
    { headers: { Authorization: "Bearer test-token" }, cache: "no-store" },
  );
});

it("bağlı ilan bulunamadığında hata gösterir", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

  openPreview();

  expect((await screen.findByRole("alert")).textContent)
    .toBe("Ürün veya bağlı n11 ilanı bulunamadı.");
  expect(screen.queryByText("Nex stoğu")).toBeNull();
});

it("oturum yoksa API isteği göndermez", async () => {
  localStorage.removeItem("token");
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  openPreview();

  expect((await screen.findByRole("alert")).textContent)
    .toBe("Oturumunuz sona erdi. Yeniden giriş yapın.");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("Trendyol varyantlarını ayrı gösterir ve eşleşmeyen barkoda stok yazmaz", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    productId,
    variants: [
      {
        variantId: "blue",
        name: "Mavi",
        barcode: "100",
        matched: true,
        currentStock: 20,
        sourceStock: 5,
        reservedQuantity: 8,
        difference: -15,
        belowReservation: true,
      },
      {
        variantId: "red",
        name: "Kırmızı",
        barcode: "200",
        matched: false,
        currentStock: 14,
        sourceStock: null,
        reservedQuantity: 2,
        difference: null,
        belowReservation: null,
      },
    ],
  })));
  vi.stubGlobal("fetch", fetchMock);

  render(<SellerN11StockPreview apiUrl={apiUrl} productId={productId} provider="trendyol" />);
  fireEvent.click(screen.getByRole("button", { name: "Trendyol stok önizlemesi" }));

  const matched = (await screen.findByText("Mavi")).closest("li");
  const unmatched = screen.getByText("Kırmızı").closest("li");

  expect(matched?.textContent).toContain("Trendyol stoğu5");
  expect(matched?.textContent).toContain("Siparişlere ayrılan8");
  expect(matched?.textContent).toContain("Stok farkı (Trendyol − Nex)-15");
  expect(matched?.textContent).toContain("Trendyol stoğu, siparişlere ayrılan miktarın altında.");
  expect(unmatched?.textContent).toContain("Barkod eşleşmedi");
  expect(unmatched?.textContent).not.toContain("Stok farkı");

  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    `${apiUrl}/seller/marketplace-connections/trendyol/stock-preview/${productId}`,
    { headers: { Authorization: "Bearer test-token" }, cache: "no-store" },
  );
});
