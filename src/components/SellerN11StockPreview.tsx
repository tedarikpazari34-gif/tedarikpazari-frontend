import { useRef, useState } from "react";

type Preview = {
  productId: string;
  currentStock: number | null;
  sourceStock: number | null;
  reservedQuantity: number;
  difference: number | null;
  belowReservation: boolean | null;
};

export default function SellerN11StockPreview({
  apiUrl, productId,
}: { apiUrl: string; productId: string }) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);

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
      const endpoint = `${apiUrl}/seller/marketplace-connections/n11/stock-preview/${encodeURIComponent(productId)}`;
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!response.ok) {
        const messages: Record<number, string> = {
          400: "n11 mağaza bilgilerini veya ürünün varyant durumunu kontrol edin.",
          401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
          403: "Bu ürün için stok önizlemesi yapma yetkiniz yok.",
          404: "Ürün veya bağlı n11 ilanı bulunamadı.",
          503: "n11 şu anda yanıt veremiyor. Bir süre sonra tekrar deneyin.",
        };
        setError(messages[response.status] ?? "n11 stok bilgisi alınamadı.");
        return;
      }

      const data: Preview = await response.json();
      if (data.productId !== productId) throw new Error("Ürün eşleşmedi");
      setPreview(data);
    } catch {
      setError("n11 stok bilgisi alınamadı.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div style={{ marginBlock: 12 }}>
      <button type="button" disabled={busy} onClick={() => void loadPreview()}>
        {busy ? "n11 stoğu sorgulanıyor…" : "n11 stok önizlemesi"}
      </button>
      {error && <p role="alert">{error}</p>}
      {preview && (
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
