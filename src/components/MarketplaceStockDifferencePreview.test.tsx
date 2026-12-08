// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MarketplaceStockCheckSettings from "./MarketplaceStockCheckSettings";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("önizlemeye yalnızca seçilen geçerli stok farkı satırını gönderir", async () => {
  const checkedAt = "2026-12-08T20:00:00.000Z";
  const validRow = {
    productId: "product-1",
    variantId: "variant-1",
    title: "Test ürünü",
    variantName: "Mavi",
    currentStock: 30,
    sourceStock: 24,
    reservedQuantity: 10,
    difference: -6,
    belowReservation: false,
  };
  const settings = {
    connectionId: "store-1",
    isActive: true,
    intervalMinutes: 60,
    nextCheckAt: null,
    lastCheckedAt: checkedAt,
    lastResult: {
      checkedProducts: 3,
      checkedItems: 3,
      differenceCount: 3,
      unavailableCount: 0,
      differences: [
        validRow,
        {
          ...validRow,
          productId: "product-2",
          title: "Rezervasyonlu ürün",
          variantId: null,
          variantName: null,
          sourceStock: 8,
          belowReservation: true,
        },
        {
          ...validRow,
          productId: "product-3",
          title: "Eski sonuç",
          variantId: undefined,
          variantName: null,
        },
      ],
    },
  };
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(JSON.stringify(settings)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "preview-1" }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  const onPreviewCreated = vi.fn();
  render(
    <MarketplaceStockCheckSettings
      apiUrl="https://example.test/api"
      connectionId="store-1"
      getToken={() => "seller-test-token"}
      onPreviewCreated={onPreviewCreated}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Stok kontrolü ayarlarını getir" }));
  const selectable = await screen.findByRole("checkbox", { name: "Test ürünü / Mavi" });
  expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Rezervasyonlu ürün" }).disabled).toBe(true);
  expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Eski sonuç" }).disabled).toBe(true);

  const previewButton = screen.getByRole<HTMLButtonElement>("button", { name: "Seçilenleri önizle" });
  expect(previewButton.disabled).toBe(true);
  fireEvent.click(selectable);
  fireEvent.click(previewButton);

  await waitFor(() => expect(onPreviewCreated).toHaveBeenCalledWith("preview-1"));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, request] = fetchMock.mock.calls[1];
  expect(url).toBe("https://example.test/api/seller/marketplace-connections/store-1/stock-check-preview");
  expect(request?.method).toBe("POST");
  expect(JSON.parse(String(request?.body))).toEqual({ checkedAt, rowIndexes: [0] });
});
