// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import BuyerDisputesPanel from "./BuyerDisputesPanel";
import { invoiceApi, type InvoiceRecord } from "../../lib/invoiceApi";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "tr" },
  }),
}));

vi.mock("../../lib/invoiceApi", () => ({
  invoiceApi: { mine: vi.fn() },
}));

vi.mock("../InvoiceUploadForm", () => ({
  default: ({
    role,
    orderId,
    disputeId,
  }: {
    role: string;
    orderId: string;
    disputeId?: string;
  }) => (
    <div data-testid="buyer-return-upload">
      {role}:{orderId}:{disputeId}
    </div>
  ),
}));

const sale: InvoiceRecord = {
  id: "sale-1",
  orderId: "order-1",
  kind: "SALE",
  status: "RECORDED",
  totalAmount: 100,
  currency: "TRY",
  createdAt: "2026-11-20T00:00:00.000Z",
};

type TestDispute = {
  id: string;
  orderId: string;
  status: string;
  reason: string;
  description: string;
  createdAt: string;
  resolution: string | null;
  resolvedAt: string | null;
  order: { status: string };
};

const dispute: TestDispute = {
  id: "dispute-1",
  orderId: "order-1",
  status: "OPEN",
  reason: "Urun sorunu",
  description: "Kontrol",
  createdAt: "2026-11-20T00:00:00.000Z",
  resolution: null,
  resolvedAt: null,
  order: { status: "PAID" },
};

async function openPanel(
  rows: InvoiceRecord[],
  currentDispute = dispute,
) {
  vi.mocked(invoiceApi.mine).mockResolvedValue(rows);

  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    json: async () => [currentDispute],
  })));

  localStorage.setItem("token", "isolated-test-token");

  render(<BuyerDisputesPanel />);

  await screen.findByText("Urun sorunu");

  await waitFor(() => {
    expect(invoiceApi.mine).toHaveBeenCalledTimes(1);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("BuyerDisputesPanel iade faturasi guvenligi", () => {
  it("uygun dispute ve kayitli satis faturasi varsa formu gosterir", async () => {
    await openPanel([sale]);

    const form = await screen.findByTestId("buyer-return-upload");

    expect(form.textContent).toContain(
      "BUYER:order-1:dispute-1",
    );
  });

  it("kayitli satis faturasi olmadan formu gostermez", async () => {
    await openPanel([]);

    await waitFor(() => {
      expect(
        screen.queryByTestId("buyer-return-upload"),
      ).toBeNull();
    });
  });

  it("bekleyen iade faturasi varsa ikinci formu acmaz", async () => {
    const existing: InvoiceRecord = {
      ...sale,
      id: "return-1",
      kind: "RETURN",
      status: "PENDING_REVIEW",
    };

    await openPanel([sale, existing]);

    await waitFor(() => {
      expect(
        screen.queryByTestId("buyer-return-upload"),
      ).toBeNull();
    });
  });

  it("uygun olmayan siparis durumunda formu acmaz", async () => {
    await openPanel(
      [sale],
      { ...dispute, order: { status: "COMPLETED" } },
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId("buyer-return-upload"),
      ).toBeNull();
    });
  });

  it("tam iade ile cozulmus uygun dispute icin formu gosterir", async () => {
    await openPanel(
      [sale],
      {
        ...dispute,
        status: "RESOLVED_BUYER",
        resolution: "REFUND_TO_BUYER",
        resolvedAt: "2026-11-21T12:00:00.000Z",
        order: { status: "CANCELLED" },
      },
    );

    expect(
      await screen.findByTestId("buyer-return-upload"),
    ).not.toBeNull();
  });

  it("fatura listesi hatasinda yukleme formunu gizler", async () => {
    vi.mocked(invoiceApi.mine).mockRejectedValue(
      new Error("invoice unavailable"),
    );

    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      json: async () => [dispute],
    })));

    localStorage.setItem("token", "isolated-test-token");

    render(<BuyerDisputesPanel />);

    await screen.findByText("Urun sorunu");

    await waitFor(() => {
      expect(invoiceApi.mine).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.queryByTestId("buyer-return-upload"),
    ).toBeNull();
  });
});
