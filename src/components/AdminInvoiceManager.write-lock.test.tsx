// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import AdminInvoiceManager from "./AdminInvoiceManager";
import { invoiceApi } from "../lib/invoiceApi";

vi.mock("../lib/invoiceApi", () => ({
  invoiceApi: {
    admin: vi.fn(),
    canWrite: vi.fn(),
    download: vi.fn(),
    review: vi.fn(),
  },
}));

vi.mock("./InvoiceList", () => ({
  default: () => null,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const pendingInvoice = {
  id: "invoice-1",
  orderId: "order-1",
  kind: "SALE" as const,
  status: "PENDING_REVIEW" as const,
  invoiceNumber: "TEST-FATURA-1",
  totalAmount: 100,
  currency: "TRY",
  createdAt: "2026-11-20T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(invoiceApi.admin).mockResolvedValue([
    pendingInvoice,
  ]);
});

afterEach(() => {
  cleanup();
});

describe("AdminInvoiceManager yazma güvenliği", () => {
  it("yazma kapalıyken onay ve ret düğmeleri pasiftir", async () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(false);

    render(<AdminInvoiceManager />);

    await screen.findByText("TEST-FATURA-1");

    const approve = screen.getByRole("button", {
      name: "invoice.approve",
    }) as HTMLButtonElement;

    const reject = screen.getByRole("button", {
      name: "invoice.reject",
    }) as HTMLButtonElement;

    expect(approve.disabled).toBe(true);
    expect(reject.disabled).toBe(true);

    expect(invoiceApi.review).not.toHaveBeenCalled();
  });

  it("yazma kapalıyken PDF inceleme düğmesi korunur", async () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(false);

    render(<AdminInvoiceManager />);

    await screen.findByText("TEST-FATURA-1");

    const inspect = screen.getByRole("button", {
      name: "invoice.inspectPdf",
    }) as HTMLButtonElement;

    expect(inspect.disabled).toBe(false);
    expect(invoiceApi.download).not.toHaveBeenCalled();
    expect(invoiceApi.review).not.toHaveBeenCalled();
  });

  it("yazma açıkken ret kullanılabilir, onay önce inceleme ister", async () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(true);

    render(<AdminInvoiceManager />);

    await screen.findByText("TEST-FATURA-1");

    const approve = screen.getByRole("button", {
      name: "invoice.approve",
    }) as HTMLButtonElement;

    const reject = screen.getByRole("button", {
      name: "invoice.reject",
    }) as HTMLButtonElement;

    expect(approve.disabled).toBe(true);
    expect(reject.disabled).toBe(false);

    expect(invoiceApi.review).not.toHaveBeenCalled();
  });
});
