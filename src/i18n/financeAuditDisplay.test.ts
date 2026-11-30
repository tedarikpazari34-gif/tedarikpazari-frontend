import { describe, expect, it } from "vitest";
import {
  financeLanguages,
  financeLedgerTypeText,
  financeWebhookEventText,
} from "./financeDisplayTranslations";

describe("finans ve webhook teknik kod gorunumu", () => {
  for (const language of financeLanguages) {
    it(`${language}: bilinen finans hareketleri cevrilir`, () => {
      for (const code of [
        "ESCROW_REFUND_BUYER",
        "COMMISSION_REVERSAL",
        "ADJUSTMENT",
      ]) {
        const label = financeLedgerTypeText(language, code);
        expect(label).not.toBe(code);
        expect(label.trim().length).toBeGreaterThan(0);
      }
    });

    it(`${language}: bilinen webhook olaylari cevrilir`, () => {
      for (const code of [
        "PAYMENT_SUCCESS",
        "PAYMENT_FAILED",
        "PAYMENT_COMPLETED",
        "REFUND_SUCCESS",
        "REFUND_FAILED",
      ]) {
        const label = financeWebhookEventText(language, code);
        expect(label).not.toBe(code);
        expect(label.trim().length).toBeGreaterThan(0);
      }
    });

    it(`${language}: bilinmeyen kod kaybolmaz`, () => {
      expect(
        financeLedgerTypeText(language, "UNKNOWN_LEDGER"),
      ).toContain("UNKNOWN_LEDGER");

      expect(
        financeWebhookEventText(language, "UNKNOWN_EVENT"),
      ).toContain("UNKNOWN_EVENT");
    });
  }

  it("Turkce finans hareketi dogru gorunur", () => {
    expect(
      financeLedgerTypeText("tr", "COMMISSION_REVERSAL"),
    ).toBe("Komisyon iadesi");
  });

  it("Turkce webhook olayi dogru gorunur", () => {
    expect(
      financeWebhookEventText("tr", "PAYMENT_SUCCESS"),
    ).toBe("Ödeme başarılı");
  });

  it("bilinmeyen dil Turkceye doner", () => {
    expect(
      financeLedgerTypeText("xx", "COMMISSION_REVERSAL"),
    ).toBe("Komisyon iadesi");
  });
});
