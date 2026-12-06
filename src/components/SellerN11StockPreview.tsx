import { useRef, useState } from "react";

type Preview = {
  productId: string;
  currentStock: number | null;
  sourceStock: number | null;
  reservedQuantity: number;
  difference: number | null;
  belowReservation: boolean | null;
};

type TrendyolPreview = {
  productId: string;
  variants: Array<Omit<Preview, "productId"> & {
    variantId: string;
    name: string;
    barcode: string | null;
    matched: boolean;
  }>;
};

export default function SellerN11StockPreview({
  apiUrl, productId, provider = "n11",
}: { apiUrl: string; productId: string; provider?: "n11" | "trendyol" }) {
  const providerName = provider === "trendyol" ? "Trendyol" : "n11";
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | TrendyolPreview | null>(null);

  async function loadPreview() {
    if (inFlight.current) return;
    setError("");
    setPreview(null);

    const token = localStorage.getItem("token");
    if (!token) {
      setError("Oturumunuz sona erdi. Yeniden giriş yapın.");
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      const endpoint = `${apiUrl}/seller/marketplace-connections/${provider}/stock-preview/${encodeURIComponent(productId)}`;
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!response.ok) {
        const messages: Record<number, string> = {
          400: `${providerName} mağaza bilgilerini veya ürünün varyant durumunu kontrol edin.`,
          401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
          403: "Bu ürün için stok önizlemesi yapma yetkiniz yok.",
          404: `Ürün veya bağlı ${providerName} ilanı bulunamadı.`,
          503: `${providerName} şu anda yanıt veremiyor. Bir süre sonra tekrar deneyin.`,
        };
        setError(messages[response.status] ?? `${providerName} stok bilgisi alınamadı.`);
        return;
      }

      const data: Preview | TrendyolPreview = await response.json();
      if (
        !data ||
        data.productId !== productId ||
        (provider === "trendyol"
          ? !("variants" in data) || !Array.isArray(data.variants)
          : !("currentStock" in data))
      ) {
        throw new Error("Stok önizleme yanıtı geçersiz");
      }
      setPreview(data);
    } catch {
      setError(`${providerName} stok bilgisi alınamadı.`);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div style={{ marginBlock: 12 }}>
      <button type="button" disabled={busy} onClick={() => void loadPreview()}>
        {busy ? `${providerName} stoğu sorgulanıyor…` : `${providerName} stok önizlemesi`}
      </button>
      {error && <p role="alert">{error}</p>}
      {preview && "variants" in preview && (
        <div role="status">
          <ul>
            {preview.variants.map((variant) => (
              <li key={variant.variantId}>
                <strong>{variant.name}</strong>
                {variant.barcode && <span> · {variant.barcode}</span>}
                <dl>
                  <dt>Nex stoğu</dt>
                  <dd>{variant.currentStock ?? "Belirtilmemiş"}</dd>
                  <dt>Trendyol stoğu</dt>
                  <dd>{!variant.matched ? "Barkod eşleşmedi" : variant.sourceStock ?? "Alınamadı"}</dd>
                  <dt>Siparişlere ayrılan</dt>
                  <dd>{variant.reservedQuantity}</dd>
                  {variant.difference !== null && (
                    <>
                      <dt>Stok farkı (Trendyol − Nex)</dt>
                      <dd>{variant.difference}</dd>
                    </>
                  )}
                </dl>
                {variant.belowReservation && (
                  <p>Trendyol stoğu, siparişlere ayrılan miktarın altında.</p>
                )}
              </li>
            ))}
          </ul>
          <p>Bu önizleme stok miktarlarını değiştirmez.</p>
        </div>
      )}
      {preview && "currentStock" in preview && (
        <div role="status">
          <dl>
            <dt>Nex stoğu</dt>
            <dd>{preview.currentStock ?? "Belirtilmemiş"}</dd>
            <dt>n11 stoğu</dt>
            <dd>{preview.sourceStock ?? "Alınamadı"}</dd>
            <dt>Siparişlere ayrılan</dt>
            <dd>{preview.reservedQuantity}</dd>
            {preview.difference !== null && (
              <>
                <dt>Stok farkı (n11 − Nex)</dt>
                <dd>{preview.difference}</dd>
              </>
            )}
          </dl>
          {preview.belowReservation && (
            <p>n11 stoğu, siparişlere ayrılan miktarın altında.</p>
          )}
          <p>Bu önizleme stok miktarlarını değiştirmez.</p>
        </div>
      )}
    </div>
  );
}
