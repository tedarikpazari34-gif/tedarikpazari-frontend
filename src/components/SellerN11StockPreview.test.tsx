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

const n11StockSnapshot = {
  productId,
  currentStock: 36,
  sourceStock: 5,
  reservedQuantity: 8,
  difference: -31,
  belowReservation: true,
};

async function enterNewStock() {
  const input = await screen.findByRole("spinbutton", { name: "Yeni Nex toplam stoğu" });
  fireEvent.change(input, { target: { value: "20" } });
}

it("Nex stok kaydını açık satıcı onayıyla gönderir", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(n11StockSnapshot)))
    .mockResolvedValueOnce(new Response(JSON.stringify({
      productId,
      stockQuantity: 20,
      reservedQuantity: 8,
      availableStock: 12,
    })));
  vi.stubGlobal("fetch", fetchMock);

  openPreview();
  await enterNewStock();
  expect(fetchMock).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Nex stoğunu kaydet" }));

  await screen.findByText("Nex toplam stoğu 20 olarak kaydedildi.");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, options] = fetchMock.mock.calls[1];
  expect(url).toBe(`${apiUrl}/seller/marketplace-connections/n11/stock/${productId}`);
  expect(options.method).toBe("PATCH");
  expect(options.headers.Authorization).toBe("Bearer test-token");
  expect(JSON.parse(options.body)).toEqual({
    expectedStock: 36,
    expectedReservedQuantity: 8,
    newTotalStock: 20,
  });
  expect(screen.queryByRole("spinbutton", { name: "Yeni Nex toplam stoğu" })).toBeNull();
});

it("409 sonrasında eski önizlemeyi kapatır ve yeniden sorgulamaya izin verir", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(n11StockSnapshot)))
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({
      ...n11StockSnapshot,
      reservedQuantity: 10,
    })));
  vi.stubGlobal("fetch", fetchMock);

  openPreview();
  await enterNewStock();
  fireEvent.click(screen.getByRole("button", { name: "Nex stoğunu kaydet" }));

  await screen.findByText("Ürün, stok veya rezervasyon değişti. Önizlemeyi yeniden açın.");
  expect(screen.queryByRole("button", { name: "Nex stoğunu kaydet" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "n11 stok önizlemesi" }));

  const updatedInput = await screen.findByRole("spinbutton", { name: "Yeni Nex toplam stoğu" });
  expect(updatedInput.getAttribute("min")).toBe("10");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("Yalnızca seçilen Trendyol varyantının stoğunu gönderir", async () => {
  const matched = {
    variantId: "blue",
    name: "Mavi",
    barcode: "8690000000001",
    matched: true,
    currentStock: 36,
    sourceStock: 30,
    reservedQuantity: 8,
    difference: -6,
    belowReservation: false,
  };
  const unmatched = {
    ...matched,
    variantId: "red",
    name: "Kırmızı",
    barcode: "8690000000002",
    matched: false,
    sourceStock: null,
    difference: null,
    belowReservation: null,
  };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({
      productId,
      variants: [matched, unmatched],
    })))
    .mockResolvedValueOnce(new Response(JSON.stringify({
      productId,
      variantId: "blue",
      stockQuantity: 20,
      reservedQuantity: 8,
      availableStock: 12,
    })));
  vi.stubGlobal("fetch", fetchMock);

  render(<SellerN11StockPreview apiUrl={apiUrl} productId={productId} provider="trendyol" />);
  fireEvent.click(screen.getByRole("button", { name: "Trendyol stok önizlemesi" }));

  const input = await screen.findByRole("spinbutton", { name: "Yeni Nex varyant toplam stoğu" });
  const save = screen.getByRole("button", { name: "Varyant stoğunu kaydet" });
  const matchedRow = screen.getByText("Mavi").closest("li");
  expect(matchedRow?.contains(input)).toBe(true);
  expect(matchedRow?.contains(save)).toBe(true);
  expect(input.getAttribute("min")).toBe("8");

  fireEvent.change(input, { target: { value: "20" } });
  expect(fetchMock).toHaveBeenCalledTimes(1);

  fireEvent.click(save);
  await screen.findByText("Nex varyant stoğu 20 olarak kaydedildi.");

  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, options] = fetchMock.mock.calls[1];
  expect(url).toBe(`${apiUrl}/seller/marketplace-connections/trendyol/stock/${productId}/variants/blue`);
  expect(options.method).toBe("PATCH");
  expect(options.headers.Authorization).toBe("Bearer test-token");
  expect(JSON.parse(options.body)).toEqual({
    expectedBarcode: "8690000000001",
    expectedStock: 36,
    expectedReservedQuantity: 8,
    newTotalStock: 20,
  });
});
