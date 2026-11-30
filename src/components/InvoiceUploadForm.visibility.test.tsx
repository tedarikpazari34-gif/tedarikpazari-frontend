// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import InvoiceUploadForm from "./InvoiceUploadForm";
import { invoiceApi } from "../lib/invoiceApi";

vi.mock("../lib/invoiceApi", () => ({
  invoiceApi: {
    canWrite: vi.fn(),
    uploadSale: vi.fn(),
    uploadReturn: vi.fn(),
  },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("InvoiceUploadForm yazma kilidi", () => {
  it("alici icin yazma kapaliysa formu gostermez", () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(false);

    render(
      <InvoiceUploadForm
        role="BUYER"
        orderId="order-1"
        disputeId="dispute-1"
        invoices={[]}
      />,
    );

    expect(screen.queryByRole("form")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("satici icin yazma kapaliysa formu gostermez", () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(false);

    render(
      <InvoiceUploadForm
        role="SELLER"
        orderId="order-1"
        invoices={[]}
      />,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(invoiceApi.uploadSale).not.toHaveBeenCalled();
  });

  it("yazma aciksa form gorunur; kendiliginden HTTP yapmaz", () => {
    vi.mocked(invoiceApi.canWrite).mockReturnValue(true);

    render(
      <InvoiceUploadForm
        role="SELLER"
        orderId="order-1"
        invoices={[]}
      />,
    );

    expect(
      screen.getByRole("button", { name: "invoice.submit" }),
    ).not.toBeNull();

    expect(invoiceApi.uploadSale).not.toHaveBeenCalled();
    expect(invoiceApi.uploadReturn).not.toHaveBeenCalled();
  });
});
