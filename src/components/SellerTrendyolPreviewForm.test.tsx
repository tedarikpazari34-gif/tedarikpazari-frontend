// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SellerTrendyolPreviewForm from "./SellerTrendyolPreviewForm";

const previewUrl = "https://nex-test.invalid/api/seller/marketplace-connections/trendyol/store/products/42/preview";
const variants = [{ barcode: "0001", stockCode: "SOURCE-SKU" }];

describe("SellerTrendyolPreviewForm", () => {
  let root: Root;
  let container: HTMLDivElement;
  const fetchMock = vi.fn();
  const openPreview = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    openPreview.mockReset();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function fillAndSubmit(fillAttributes?: (form: HTMLFormElement) => void) {
    await act(async () => {
      root.render(
        <SellerTrendyolPreviewForm
          previewUrl={previewUrl}
          getToken={() => "fake-session"}
          variants={variants}
          onPreviewCreated={openPreview}
          categoryApiUrl="https://nex-test.invalid/api"
          categories={[
            { id: "ev", name: "Ev", children: [{ id: "tekstil", name: "Tekstil" }] },
          ]}
        />,
      );
    });

    const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    const form = container.querySelector("form");
    if (!checkbox || !form) throw new Error("Ön izleme formu bulunamadı");
    await act(async () => checkbox.click());

    const category = form.elements.namedItem("categoryId");
    if (!(category instanceof HTMLSelectElement)) throw new Error("Kategori alanı bulunamadı");
    await act(async () => {
      category.value = "tekstil";
      category.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const values = {
      sku: "NEX-42",
      unitType: "adet",
      moq: "10",
      basePrice: "90",
      stockQuantity: "20",
      "variantSku-0": "NEX-42-MAVI",
      "variantPrice-0": "95",
      "variantStock-0": "0",
    };
    for (const [name, value] of Object.entries(values)) {
      const input = form.elements.namedItem(name);
      if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLSelectElement)) {
        throw new Error(`Alan bulunamadı: ${name}`);
      }
      input.value = value;
    }

    fillAttributes?.(form);

    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
  }

  it("sends the selected Nex sales values and opens the returned preview job", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "preview-42" }), { status: 201 }));

    await fillAndSubmit();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe(previewUrl);
    expect(options).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer fake-session", "Content-Type": "application/json" },
    });
    expect(JSON.parse(options.body)).toEqual({
      sku: "NEX-42",
      categoryPath: "Ev > Tekstil",
      attributes: [],
      unitType: "adet",
      moq: 10,
      basePrice: 90,
      stockQuantity: 20,
      variants: [{ barcode: "0001", sku: "NEX-42-MAVI", price: 95, stockQuantity: 0 }],
    });
    expect(openPreview).toHaveBeenCalledWith("preview-42");
  });

  it("shows an error and does not open another job when an ID is missing", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 201 }));

    await fillAndSubmit();

    expect(openPreview).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent)
      .toContain("Aktarım geçmişini kontrol edin.");
  });

  function categoryAttributesResponse() {
    return new Response(JSON.stringify([{
      id: "color",
      code: "COLOR",
      name: "Renk",
      type: "MULTI_SELECT",
      isRequired: true,
      options: [
        { id: "blue", code: "BLUE", name: "Mavi" },
        { id: "white", code: "WHITE", name: "Beyaz" },
      ],
    }]));
  }

  it("does not send a preview when a required category field is empty", async () => {
    fetchMock.mockResolvedValueOnce(categoryAttributesResponse());

    await fillAndSubmit();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(openPreview).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent)
      .toBe("Zorunlu kategori özelliklerini doldurun.");
  });

  it("sends selected option codes as one pipe-separated category value", async () => {
    fetchMock
      .mockResolvedValueOnce(categoryAttributesResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "preview-with-color" }), { status: 201 }));

    await fillAndSubmit((form) => {
      const colors = form.elements.namedItem("attribute-color");
      if (!(colors instanceof HTMLSelectElement)) throw new Error("Renk alanı bulunamadı");

      expect(colors.multiple).toBe(true);
      expect(colors.required).toBe(true);
      for (const option of Array.from(colors.options)) {
        option.selected = option.value === "BLUE" || option.value === "WHITE";
      }
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe(previewUrl);
    expect(JSON.parse(options.body).attributes).toEqual([
      { attributeCode: "COLOR", value: "BLUE|WHITE" },
    ]);
    expect(openPreview).toHaveBeenCalledWith("preview-with-color");
  });
});
