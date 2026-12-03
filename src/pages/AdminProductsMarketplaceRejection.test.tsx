// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import AdminProductsPage from "./AdminProductsPage";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "tr" } }),
}));

it("shows the seller-facing rejection reason and removes the approval action after reload", async () => {
  const reason = "Kategori seçimini düzeltin.";
  const pending = {
    id: "product-42",
    title: "Trendyol test ürünü",
    description: "",
    isActive: true,
    isApproved: false,
    marketplaceProvider: "TRENDYOL",
    seller: { name: "Test satıcı" },
  };
  let rejected = false;
  const fetchMock = vi.fn(async (input: string | URL, options?: RequestInit) => {
    const path = new URL(String(input), "https://nex-test.invalid").pathname;
    if (path.endsWith("/admin/products/product-42/reject-marketplace")) {
      expect(options?.method).toBe("POST");
      expect(options?.headers).toMatchObject({ Authorization: "Bearer fake-admin" });
      expect(JSON.parse(String(options?.body))).toEqual({ reason });
      rejected = true;
      return new Response(JSON.stringify({ id: pending.id, status: "REJECTED" }));
    }

    if (path.endsWith("/admin/products")) {
      return new Response(JSON.stringify([rejected ? {
        ...pending,
        isActive: false,
        marketplaceRejectedAt: new Date(0).toISOString(),
        marketplaceRejectionReason: reason,
      } : pending]));
    }

    return new Response(JSON.stringify([]));
  });

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchMock);
  localStorage.setItem("token", "fake-admin");

  const button = (label: string) => Array.from(container.querySelectorAll("button"))
    .find((item) => item.textContent?.trim() === label);

  try {
    await act(async () => root.render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    ));

    expect(container.textContent).toContain("Kaynak: Trendyol");
    expect(button("adminProductsPage.approveProduct")).toBeDefined();
    const reject = button("Gerekçeli reddet");
    if (!reject) throw new Error("Ret düğmesi bulunamadı");
    await act(async () => reject.click());

    const textarea = container.querySelector("textarea");
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    if (!textarea || !setValue) throw new Error("Ret gerekçesi alanı bulunamadı");
    await act(async () => {
      setValue.call(textarea, reason);
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const submit = button("Ret kararını kaydet");
    if (!submit) throw new Error("Ret kaydetme düğmesi bulunamadı");
    expect(submit.disabled).toBe(false);
    await act(async () => submit.click());

    expect(fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/admin/products/product-42/reject-marketplace"),
    )).toHaveLength(1);
    expect(container.textContent).toContain(reason);
    expect(button("adminProductsPage.approveProduct")).toBeUndefined();
    expect(button("Gerekçeli reddet")).toBeUndefined();
  } finally {
    act(() => root.unmount());
    localStorage.removeItem("token");
    container.remove();
    vi.unstubAllGlobals();
  }
});
