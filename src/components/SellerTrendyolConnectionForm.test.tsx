// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SellerTrendyolConnectionForm from "./SellerTrendyolConnectionForm";

const apiUrl = "https://nex-test.invalid/api";
const listUrl = `${apiUrl}/seller/marketplace-connections/trendyol`;
const getToken = () => "fake-session-token";

describe("SellerTrendyolConnectionForm", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    fetchMock.mockReset();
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

  async function render() {
    await act(async () => {
      root.render(<SellerTrendyolConnectionForm apiUrl={apiUrl} getToken={getToken} onPreviewCreated={vi.fn()} categories={[]} />);
    });
  }

  it("loads saved stores and verifies the selected store", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { id: "connection-one", externalStoreId: "12345" },
        { id: "connection-two", externalStoreId: "67890" },
      ])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ verified: true })));

    await render();

    expect(fetchMock).toHaveBeenCalledWith(listUrl, expect.objectContaining({
      headers: { Authorization: "Bearer fake-session-token" },
    }));
    const select = container.querySelector("select");
    if (!select) throw new Error("Kayıtlı mağaza listesi bulunamadı");
    expect(Array.from(select.options, (option) => option.textContent)).toEqual([
      "Mağaza 12345",
      "Mağaza 67890",
    ]);

    await act(async () => {
      select.value = "connection-two";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const verify = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Bağlantıyı doğrula",
    );
    if (!verify) throw new Error("Bağlantı doğrulama düğmesi bulunamadı");
    await act(async () => verify.click());

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${listUrl}/connection-two/verify`,
      { method: "POST", headers: { Authorization: "Bearer fake-session-token" } },
    );
    expect(container.querySelector('[role="status"]')?.textContent)
      .toBe("Trendyol bağlantısı doğrulandı.");
  });

  it("loads and pages store products, then clears them when the store changes", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { id: "connection-one", externalStoreId: "12345" },
        { id: "connection-two", externalStoreId: "67890" },
      ])))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        page: 0,
        hasMore: true,
        items: [{
          contentId: "42",
          title: "İlk mağazanın ürünü",
          variants: [
            { barcode: "0001", stockCode: "SKU-1", sourceStock: 0, sourceSalePrice: 150 },
            { barcode: "0002", stockCode: null, sourceStock: null, sourceSalePrice: null },
          ],
        }],
      })))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        page: 1,
        hasMore: false,
        items: [{ contentId: "43", title: "İkinci sayfadaki ürün", variants: [] }],
      })))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        page: 0,
        hasMore: false,
        items: [{ contentId: "44", title: "Diğer mağazanın ürünü", variants: [] }],
      })));

    async function click(label: string) {
      const button = Array.from(container.querySelectorAll("button"))
        .find((item) => item.textContent === label);
      if (!button) throw new Error(`Düğme bulunamadı: ${label}`);
      await act(async () => button.click());
    }

    await render();
    await click("Trendyol ürünlerini getir");

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${listUrl}/connection-one/products?page=0`,
      expect.objectContaining({ headers: { Authorization: "Bearer fake-session-token" } }),
    );
    expect(container.textContent).toContain("İlk mağazanın ürünü");
    expect(container.textContent).toContain("Trendyol stoğu 0");
    expect(container.textContent).toContain("Trendyol stoğu Belirtilmemiş");

    await click("Sonraki");
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      `${listUrl}/connection-one/products?page=1`,
      expect.anything(),
    );
    expect(container.textContent).toContain("İkinci sayfadaki ürün");
    expect(container.textContent).not.toContain("İlk mağazanın ürünü");

    const select = container.querySelector("select");
    if (!select) throw new Error("Kayıtlı mağaza listesi bulunamadı");
    await act(async () => {
      select.value = "connection-two";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).not.toContain("İkinci sayfadaki ürün");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await click("Trendyol ürünlerini getir");
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      `${listUrl}/connection-two/products?page=0`,
      expect.anything(),
    );
    expect(container.textContent).toContain("Diğer mağazanın ürünü");
  });

  it("shows a list error without offering verification for an unknown store", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

    await render();

    expect(container.querySelector('[role="alert"]')?.textContent)
      .toBe("Kayıtlı mağazalar yüklenemedi.");
    expect(container.querySelector("select")).toBeNull();
    expect(container.textContent).not.toContain("Bağlantıyı doğrula");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
