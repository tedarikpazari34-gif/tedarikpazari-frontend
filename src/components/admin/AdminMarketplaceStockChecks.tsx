import { useState } from "react";

type StockCheck = {
  connectionId: string;
  isActive: boolean;
  intervalMinutes: number;
  nextCheckAt: string | null;
  lastAttemptAt: string | null;
  lastCheckedAt: string | null;
  lastErrorCode: string | null;
  connection: {
    provider: string;
    externalStoreId: string;
    seller: { id: string; name: string };
  };
};

type Result = { items: StockCheck[]; hasMore: boolean };

const formatter = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

function formatDate(value: string | null) {
  const timestamp = value ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? formatter.format(timestamp) : "—";
}

export default function AdminMarketplaceStockChecks({
  apiUrl, token,
}: { apiUrl: string; token: string | null }) {
  const [data, setData] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setData(null);
    if (!token) {
      setError("Oturumunuz sona erdi. Yeniden giriş yapın.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/admin/marketplace-stock-checks`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401 || response.status === 403) {
        setError("Stok kontrolü durumlarını görüntüleme yetkiniz yok.");
        return;
      }
      if (!response.ok) throw new Error("Stok kontrolü durumları alınamadı.");

      const result: Result = await response.json();
      if (!Array.isArray(result?.items) || typeof result.hasMore !== "boolean") {
        throw new Error("Stok kontrolü durumları alınamadı.");
      }
      setData(result);
    } catch {
      setError("Stok kontrolü durumları alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="marketplace-stock-checks-title" style={{ marginBlock: 20 }}>
      <h2 id="marketplace-stock-checks-title">Pazaryeri stok kontrolleri</h2>
      <button type="button" disabled={loading} onClick={() => void load()}>
        {loading ? "Durumlar yükleniyor…" : "Durumları getir"}
      </button>

      {error && <p role="alert">{error}</p>}
      {data?.items.length === 0 && <p role="status">Stok kontrolü ayarı bulunan mağaza yok.</p>}
      {data && data.items.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Satıcı / mağaza</th>
                <th scope="col">Kontrol</th>
                <th scope="col">Son deneme</th>
                <th scope="col">Son başarılı kontrol</th>
                <th scope="col">Sonraki kontrol</th>
                <th scope="col">Son deneme durumu</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => {
                const provider = row.connection.provider;
                const label = provider === "TRENDYOL" ? "Trendyol" : provider === "N11" ? "n11" : provider;
                return (
                  <tr key={row.connectionId}>
                    <th scope="row">
                      {row.connection.seller.name} · {label} · {row.connection.externalStoreId}
                    </th>
                    <td>{row.isActive ? `Açık · ${row.intervalMinutes} dk` : "Kapalı"}</td>
                    <td>{formatDate(row.lastAttemptAt)}</td>
                    <td>{formatDate(row.lastCheckedAt)}</td>
                    <td>{row.isActive ? formatDate(row.nextCheckAt) : "—"}</td>
                    <td>{row.lastErrorCode
                      ? `Başarısız (${row.lastErrorCode})`
                      : row.lastAttemptAt ? "Hata bildirilmedi" : "Bekliyor"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data.hasMore && <p>Son deneme zamanına göre ilk {data.items.length} mağaza gösteriliyor.</p>}
        </div>
      )}
    </section>
  );
}
