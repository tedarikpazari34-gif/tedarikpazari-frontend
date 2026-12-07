// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AdminStockPriceJobs from "./AdminStockPriceJobs";

const apiUrl = "https://example.test/api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("işlem sayılarını ve hatalı satırın nedenini gösterir", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    items: [{
      id: "job-a",
      status: "COMPLETED",
      createdAt: "2026-12-07T19:00:00.000Z",
      totalRows: 2,
      updateRows: 1,
      unchangedRows: 0,
      errorRows: 1,
      seller: { name: "Örnek Satıcı" },
      rows: [{
        rowNumber: 2,
        sku: "NEX-02",
        errors: ["Rezervasyon önizlemeden sonra değişti."],
      }],
    }],
    hasMore: false,
  })));
  vi.stubGlobal("fetch", fetchMock);

  render(<AdminStockPriceJobs apiUrl={apiUrl} token="admin-token" />);
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "İşlem geçmişini getir" }));

  const table = within(await screen.findByRole("table"));
  expect(table.getByRole("rowheader", { name: "Örnek Satıcı" })).toBeTruthy();
  expect(table.getByRole("cell", { name: "Tamamlandı" })).toBeTruthy();
  expect(table.getByText(/2 toplam · 1 güncellendi/)).toBeTruthy();

  const summary = table.getByText("1 hatalı satır");
  fireEvent.click(summary);
  expect(summary.closest("details")?.open).toBe(true);
  expect(table.getByText(/Satır 2 · NEX-02.*Rezervasyon önizlemeden sonra değişti/)).toBeTruthy();

  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${apiUrl}/admin/stock-price-jobs`, {
    cache: "no-store",
    headers: { Authorization: "Bearer admin-token" },
  });
});

it("API erişimi reddedildiğinde tablo yerine yetki mesajını gösterir", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));

  render(<AdminStockPriceJobs apiUrl={apiUrl} token="test-token" />);
  fireEvent.click(screen.getByRole("button", { name: "İşlem geçmişini getir" }));

  expect((await screen.findByRole("alert")).textContent)
    .toBe("Bu işlem geçmişini görüntüleme yetkiniz yok.");
  expect(screen.queryByRole("table")).toBeNull();
});
