import { describe, expect, it } from "vitest";
import {
  financeLanguages,
  financeUiText,
  financeStatusText,
} from "./financeDisplayTranslations";

describe("finans ekrani yedi dil", () => {
  it("yedi dil bulunur", () => {
    expect(financeLanguages).toHaveLength(7);
  });

  for (const language of financeLanguages) {
    it(`${language}: gorunen etiketler doludur`, () => {
      for (const key of [
        "reconcileTitle", "attemptId", "paymentId",
        "markFailed", "webhookTitle", "eventType", "refresh",
      ] as const) {
        expect(financeUiText(language, key).trim().length).toBeGreaterThan(0);
      }
    });

    it(`${language}: teknik durumlar cevrilir`, () => {
      for (const code of [
        "INITIATED", "REVIEW", "SUCCESS", "FAILED",
        "PENDING_PAYMENT", "COMPLETED",
      ]) {
        expect(financeStatusText(language, code)).not.toBe(code);
      }
    });
  }

  it("bilinmeyen teknik kod korunur", () => {
    expect(financeStatusText("tr", "NEW_STATUS")).toBe("NEW_STATUS");
  });

  it("bilinmeyen dil Turkceye doner", () => {
    expect(financeUiText("xx", "paymentId")).toBe(
      financeUiText("tr", "paymentId"),
    );
  });
});
