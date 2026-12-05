// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MarketplacePreviewForm from "./SellerTrendyolPreviewForm";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Pazaryeri ürün önizleme formu", () => {
  const categories = [{ id: "textile", name: "Tekstil" }];
  const apiUrl = "https://example.test/api";
  const previewUrl = `${apiUrl}/seller/marketplace-connections/n11/test/products/123/preview`;

  it("n11 önizlemesini varyantsız gönderir ve aktarım sonucunu açar", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "job-n11" })));
    vi.stubGlobal("fetch", fetchMock);
    const onPreviewCreated = vi.fn();

    render(
      <MarketplacePreviewForm
        provider="n11"
        variants={[]}
        categories={categories}
        categoryApiUrl={apiUrl}
        previewUrl={previewUrl}
        getToken={() => "test-token"}
        onPreviewCreated={onPreviewCreated}
      />,
    );

    fireEvent.change(screen.getByLabelText("Nex kategorisi"), { target: { value: "textile" } });
    const submit = screen.getByRole("button", { name: "Ön izleme oluştur" });
    await waitFor(() => expect(submit.hasAttribute("disabled")).toBe(false));

    fireEvent.change(screen.getByLabelText("Nex SKU"), { target: { value: "N11-1" } });
    fireEvent.change(screen.getByLabelText("Satış birimi"), { target: { value: "ADET" } });
    fireEvent.change(screen.getByLabelText("Minimum sipariş miktarı"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Nex toptan fiyatı (TL)"), { target: { value: "90" } });
    fireEvent.change(screen.getByLabelText("Nex ürün stoğu"), { target: { value: "20" } });
    fireEvent.click(submit);

    await waitFor(() => expect(onPreviewCreated).toHaveBeenCalledWith("job-n11"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, request] = fetchMock.mock.calls[1];
    expect(url).toBe(previewUrl);
    expect(request.method).toBe("POST");
    expect(request.headers.Authorization).toBe("Bearer test-token");
    expect(JSON.parse(request.body)).toEqual({
      sku: "N11-1",
      categoryPath: "Tekstil",
      attributes: [],
      unitType: "ADET",
      moq: 10,
      basePrice: 90,
      stockQuantity: 20,
    });
  });
});
