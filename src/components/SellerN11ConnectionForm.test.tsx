// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SellerN11ConnectionForm from "./SellerN11ConnectionForm";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("n11 mağazasını doğrular, ürünleri listeler ve önizleme formunu açar", async () => {
  const apiUrl = "https://example.test/api";
  const base = `${apiUrl}/seller/marketplace-connections/n11`;
  const response = (data: unknown) => new Response(JSON.stringify(data));
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(response([{ id: "store-1", externalStoreId: "42" }]))
    .mockResolvedValueOnce(response({ verified: true }))
    .mockResolvedValueOnce(response({
      page: 0,
      hasMore: true,
      items: [{
        externalProductId: "123",
        title: "Örnek tekstil ürünü",
        stockCode: "SKU-1",
        sourceStock: 20,
        sourceSalePrice: 90,
        currency: "TRY",
      }],
    }))
    .mockResolvedValueOnce(response({ page: 1, hasMore: false, items: [] }));

  vi.stubGlobal("fetch", fetchMock);

  render(
    <SellerN11ConnectionForm
      apiUrl={apiUrl}
      getToken={() => "test-token"}
      onPreviewCreated={vi.fn()}
      categories={[{ id: "textile", name: "Tekstil" }]}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Mağazaları getir" }));
  await waitFor(() => {
    expect((screen.getByRole("combobox", { name: "Mağaza" }) as HTMLSelectElement).value)
      .toBe("store-1");
  });

  fireEvent.click(screen.getByRole("button", { name: "Mağazayı doğrula" }));
  await screen.findByText("n11 mağaza numarası doğrulandı.");

  fireEvent.click(screen.getByRole("button", { name: "Ürünleri getir" }));
  await screen.findByText("Örnek tekstil ürünü");
  fireEvent.click(screen.getByRole("button", { name: "Ön izlemeye hazırla" }));
  expect(screen.getByLabelText("Nex kategorisi")).toBeTruthy();
  expect(screen.queryByText("Bu varyantı aktar")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Sonraki sayfa" }));
  await screen.findByText("Bu sayfada ürün bulunamadı.");
  expect(screen.queryByText("Örnek tekstil ürünü")).toBeNull();
  expect(screen.getByRole("button", { name: "Sonraki sayfa" }).hasAttribute("disabled")).toBe(true);

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    [base, "GET"],
    [`${base}/store-1/verify`, "POST"],
    [`${base}/store-1/products?page=0`, "GET"],
    [`${base}/store-1/products?page=1`, "GET"],
  ]);
  for (const [, options] of fetchMock.mock.calls) {
    expect(options.headers.Authorization).toBe("Bearer test-token");
  }
});
