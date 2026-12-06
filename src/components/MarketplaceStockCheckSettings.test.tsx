// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MarketplaceStockCheckSettings from "./MarketplaceStockCheckSettings";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("seçili mağazanın ayarını okur ve yalnızca satıcı kaydedince günceller", async () => {
  const apiUrl = "https://example.test/api";
  const endpoint = `${apiUrl}/seller/marketplace-connections/store-a/stock-check-settings`;
  const defaults = {
    connectionId: "store-a",
    isActive: false,
    intervalMinutes: 60,
    nextCheckAt: null,
    lastCheckedAt: null,
  };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(defaults)))
    .mockResolvedValueOnce(new Response(JSON.stringify({
      ...defaults,
      isActive: true,
      intervalMinutes: 90,
      nextCheckAt: "2026-12-07T02:00:00.000Z",
    })));
  vi.stubGlobal("fetch", fetchMock);

  render(
    <MarketplaceStockCheckSettings
      apiUrl={apiUrl}
      connectionId="store-a"
      getToken={() => "test-token"}
    />,
  );
  expect(fetchMock).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Stok kontrolü ayarlarını getir" }));
  const enabled = await screen.findByRole<HTMLInputElement>("checkbox", {
    name: "Düzenli stok kontrolü açık",
  });
  const interval = screen.getByRole<HTMLInputElement>("spinbutton", {
    name: "Kontrol aralığı (dakika)",
  });
  expect(enabled.checked).toBe(false);
  expect(interval.value).toBe("60");

  fireEvent.click(enabled);
  fireEvent.change(interval, { target: { value: "90" } });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Stok kontrolü ayarını kaydet" }));
  await screen.findByText("Stok kontrolü ayarı kaydedildi.");

  expect(fetchMock).toHaveBeenNthCalledWith(1, endpoint, {
    method: "GET",
    cache: "no-store",
    headers: { Authorization: "Bearer test-token" },
  });
  expect(fetchMock).toHaveBeenNthCalledWith(2, endpoint, {
    method: "PUT",
    cache: "no-store",
    headers: {
      Authorization: "Bearer test-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ isActive: true, intervalMinutes: 90 }),
  });
  expect(enabled.checked).toBe(true);
  expect(interval.value).toBe("90");
});
