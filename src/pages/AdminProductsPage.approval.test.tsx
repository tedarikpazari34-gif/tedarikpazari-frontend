// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminProductsPage from "./AdminProductsPage";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key.split(".").pop() || key,
    i18n: { language: "tr" },
  }),
}));

vi.mock("../components/admin/AdminSidebar", () => ({
  default: () => <nav>Yönetici menüsü</nav>,
}));

vi.mock("../components/admin/AdminProductRevisions", () => ({
  default: () => <section>Ürün revizyonları</section>,
}));

const product = {
  id: "denetim-urun-1",
  title: "Denetim Ürünü",
  description: "Ekran testi ürünü",
  basePrice: 100,
  stockQuantity: 10,
  reservedQuantity: 0,
  minStockThreshold: 0,
  isActive: true,
  isApproved: false,
  archivedAt: null,
  seller: { name: "Denetim Satıcısı" },
  variants: [],
  images: [],
};

function response(status: number, data: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

function prepareApi(approvalStatus: number, message: unknown) {
  let productReads = 0;
  let approvalCalls = 0;

  const fetchMock = vi.fn(async (input: unknown, options?: RequestInit) => {
    const url = String(input);

    if (url.endsWith("/admin/products")) {
      productReads++;
      return response(200, [product]);
    }

    if (url.endsWith("/admin/product-reports")) {
      return response(200, []);
    }

    if (url.endsWith("/admin/products/denetim-urun-1/approve")) {
      expect(options?.method).toBe("POST");
      approvalCalls++;
      return response(approvalStatus, { message });
    }

    throw new Error("Beklenmeyen test API adresi: " + url);
  });

  vi.stubGlobal("fetch", fetchMock);

  return {
    productReads: () => productReads,
    approvalCalls: () => approvalCalls,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Yönetici ürün onay ekranı", () => {
  it("403 hatasında uyarı gösterir ve listeyi yenilemez", async () => {
    const api = prepareApi(403, "Yetkiniz bulunmuyor");
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(<AdminProductsPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "approveProduct" })
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Ürün onaylanamadı: Yetkiniz bulunmuyor"
      );
    });

    expect(api.approvalCalls()).toBe(1);
    expect(api.productReads()).toBe(1);
  });

  it("500 hatasında Türkçe sunucu uyarısı gösterir", async () => {
    const api = prepareApi(500, null);
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(<AdminProductsPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "approveProduct" })
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Ürün onaylanamadı: Sunucu hatası (HTTP 500)"
      );
    });

    expect(api.approvalCalls()).toBe(1);
    expect(api.productReads()).toBe(1);
  });

  it("başarılı onayda ürün listesini yeniler", async () => {
    const api = prepareApi(200, "Onaylandı");
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    render(<AdminProductsPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "approveProduct" })
    );

    await waitFor(() => {
      expect(api.productReads()).toBe(2);
    });

    expect(api.approvalCalls()).toBe(1);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
