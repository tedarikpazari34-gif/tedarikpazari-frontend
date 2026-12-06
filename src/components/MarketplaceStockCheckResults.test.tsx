// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MarketplaceStockCheckSettings from "./MarketplaceStockCheckSettings";
import AdminMarketplaceStockChecks from "./admin/AdminMarketplaceStockChecks";

const apiUrl = "https://example.test/api";
const status = {
  connectionId: "store-a",
  isActive: true,
  intervalMinutes: 60,
  nextCheckAt: "2026-12-07T01:00:00.000Z",
  lastAttemptAt: "2026-12-07T00:00:00.000Z",
  lastCheckedAt: "2026-12-06T23:00:00.000Z",
  lastErrorCode: "HTTP_502",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("satıcıya hata uyarısıyla birlikte son başarılı karşılaştırmayı gösterir", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
    ...status,
    lastResult: {
      checkedProducts: 1,
      checkedItems: 1,
      differenceCount: 1,
      unavailableCount: 0,
      differences: [{
        productId: "product-a",
        title: "Örnek ürün",
        variantName: "Mavi",
        currentStock: 20,
        sourceStock: 5,
        reservedQuantity: 8,
        difference: -15,
        belowReservation: true,
      }],
    },
  }))));

  render(
    <MarketplaceStockCheckSettings
      apiUrl={apiUrl}
      connectionId="store-a"
      getToken={() => "seller-token"}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Stok kontrolü ayarlarını getir" }));

  expect((await screen.findByRole("alert")).textContent).toContain("HTTP_502");
  const table = screen.getByRole("table", {
    name: "Son başarılı kontroldeki stok farkları",
  });
  expect(within(table).getByRole("rowheader", { name: "Örnek ürün / Mavi" })).toBeTruthy();
  expect(within(table).getByRole("cell", { name: "-15" })).toBeTruthy();
  expect(within(table).getByRole("cell", { name: "Ayrılan miktarın altında" })).toBeTruthy();
});

it("admin isteğinde mağaza durumunu ve son hatayı gösterir", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    items: [{
      ...status,
      connection: {
        provider: "N11",
        externalStoreId: "42",
        seller: { id: "seller-a", name: "Örnek Satıcı" },
      },
    }],
    hasMore: false,
  })));
  vi.stubGlobal("fetch", fetchMock);

  render(<AdminMarketplaceStockChecks apiUrl={apiUrl} token="admin-token" />);
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Durumları getir" }));

  const table = await screen.findByRole("table");
  expect(within(table).getByRole("rowheader", { name: "Örnek Satıcı · n11 · 42" })).toBeTruthy();
  expect(within(table).getByRole("cell", { name: "Başarısız (HTTP_502)" })).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(`${apiUrl}/admin/marketplace-stock-checks`, {
    cache: "no-store",
    headers: { Authorization: "Bearer admin-token" },
  });
});
