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
