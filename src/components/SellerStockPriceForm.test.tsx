// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SellerStockPriceForm from "./SellerStockPriceForm";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("yalnız seçilen fiyatı ve varyant stoğunu aynı önizlemeye gönderir", async () => {
  const apiUrl = "https://example.test/api";
  const onPreviewCreated = vi.fn();
  const respond = (data: unknown) => new Response(JSON.stringify(data));
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(respond([
      { id: "product-a", title: "Tekil ürün", variants: [] },
      { id: "product-b", title: "Varyantlı ürün", variants: [{ id: "blue", name: "Mavi" }] },
    ]))
    .mockResolvedValueOnce(respond({ id: "stock-price-job" }));
  vi.stubGlobal("fetch", fetchMock);

  render(
    <SellerStockPriceForm
      apiUrl={apiUrl}
      getToken={() => "seller-token"}
      onPreviewCreated={onPreviewCreated}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Nex ürünlerimi getir" }));
  const first = within(await screen.findByRole("group", { name: "Satır 1" }));

  fireEvent.change(first.getByRole("combobox"), {
    target: { value: JSON.stringify(["product-a", null]) },
  });
  fireEvent.change(first.getByLabelText("Yeni fiyat (TL)"), {
    target: { value: "101,25" },
  });

  fireEvent.click(screen.getByRole("button", { name: "Satır ekle" }));
  const second = within(screen.getByRole("group", { name: "Satır 2" }));

  fireEvent.change(second.getByRole("combobox"), {
    target: { value: JSON.stringify(["product-b", null]) },
  });
  expect((second.getByRole("spinbutton", { name: "Yeni toplam stok" }) as HTMLInputElement).disabled)
    .toBe(true);

  fireEvent.change(second.getByRole("combobox"), {
    target: { value: JSON.stringify(["product-b", "blue"]) },
  });
  fireEvent.change(second.getByRole("spinbutton", { name: "Yeni toplam stok" }), {
    target: { value: "28" },
  });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Stok ve fiyat önizlemesi oluştur" }));
  await waitFor(() => expect(onPreviewCreated).toHaveBeenCalledWith("stock-price-job"));

  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, request] = fetchMock.mock.calls[1];
  expect(url).toBe(`${apiUrl}/products/bulk-import/stock-price/preview`);
  expect(request.method).toBe("POST");
  expect(request.headers.Authorization).toBe("Bearer seller-token");
  expect(JSON.parse(request.body)).toEqual({
    rows: [
      { productId: "product-a", price: "101.25" },
      { productId: "product-b", variantId: "blue", stockQuantity: 28 },
    ],
  });
});
