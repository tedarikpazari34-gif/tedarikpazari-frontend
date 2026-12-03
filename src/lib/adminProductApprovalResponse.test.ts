import { describe, expect, it } from "vitest";
import { assertAdminProductApprovalResponse } from "./adminProductApprovalResponse";

describe("Yönetici ürün onay yanıtı", () => {
  it("başarılı onayı kabul eder", async () => {
    const response = new Response(null, { status: 200 });

    await expect(
      assertAdminProductApprovalResponse(response)
    ).resolves.toBeUndefined();
  });

  it("403 hatasını başarı olarak kabul etmez", async () => {
    const response = new Response(
      JSON.stringify({ message: "Yetkiniz bulunmuyor" }),
      { status: 403 }
    );

    await expect(
      assertAdminProductApprovalResponse(response)
    ).rejects.toThrow("Yetkiniz bulunmuyor");
  });

  it("doğrulama hatalarını Türkçe açıklamayla döndürür", async () => {
    const response = new Response(
      JSON.stringify({
        message: ["Ürün uygun değil", "Eksik bilgi var"]
      }),
      { status: 400 }
    );

    await expect(
      assertAdminProductApprovalResponse(response)
    ).rejects.toThrow("Ürün uygun değil, Eksik bilgi var");
  });

  it("JSON olmayan sunucu hatasını da yakalar", async () => {
    const response = new Response("Sunucu yanıtı", {
      status: 500
    });

    await expect(
      assertAdminProductApprovalResponse(response)
    ).rejects.toThrow("Sunucu hatası (HTTP 500)");
  });
});
