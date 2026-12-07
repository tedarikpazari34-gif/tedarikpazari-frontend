import { useState } from "react";

type Job = {
  id: string;
  status: string;
  createdAt: string;
  totalRows: number;
  updateRows: number;
  unchangedRows: number;
  errorRows: number;
  seller: { name: string };
  rows: Array<{ rowNumber: number; sku: string | null; errors: unknown }>;
};

type History = { items: Job[]; hasMore: boolean };

const statusLabels: Record<string, string> = {
  READY: "Onay bekliyor",
  VALIDATED: "Ön kontrol tamamlandı",
  IMPORTING: "İşleniyor",
  COMPLETED: "Tamamlandı",
  FAILED: "Başarısız",
  CANCELLED: "İptal edildi",
};

const formatter = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

export default function AdminStockPriceJobs({
  apiUrl, token,
}: { apiUrl: string; token: string | null }) {
  const [history, setHistory] = useState<History | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setHistory(null);
    if (!token) {
      setError("Oturumunuz sona erdi. Yeniden giriş yapın.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`${apiUrl}/admin/stock-price-jobs`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401 || response.status === 403) {
        setError("Bu işlem geçmişini görüntüleme yetkiniz yok.");
        return;
      }
      if (!response.ok) throw new Error("İşlem geçmişi alınamadı.");

      const result: History = await response.json();
      if (!Array.isArray(result?.items) || typeof result.hasMore !== "boolean") {
        throw new Error("İşlem geçmişi alınamadı.");
      }

      setHistory(result);
    } catch {
      setError("İşlem geçmişi alınamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="stock-price-jobs-title" style={{ marginBlock: 20 }}>
      <h2 id="stock-price-jobs-title">Toplu stok ve fiyat işlemleri</h2>
      <button type="button" disabled={busy} onClick={() => void load()}>
        {busy ? "İşlem geçmişi yükleniyor…" : "İşlem geçmişini getir"}
      </button>
      {error && <p role="alert">{error}</p>}
      {history?.items.length === 0 && <p role="status">Henüz işlem kaydı yok.</p>}
      {history && history.items.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Satıcı</th>
                <th scope="col">İşlem tarihi</th>
                <th scope="col">Durum</th>
                <th scope="col">Satırlar</th>
                <th scope="col">Hata detayları</th>
              </tr>
            </thead>
            <tbody>
              {history.items.map((job) => (
                <tr key={job.id}>
                  <th scope="row">{job.seller.name}</th>
                  <td>{formatter.format(new Date(job.createdAt))}</td>
                  <td>{statusLabels[job.status] ?? job.status}</td>
                  <td>
                    {job.totalRows} toplam · {job.updateRows}{" "}
                    {job.status === "COMPLETED" ? "güncellendi" : "güncelleme satırı"} ·{" "}
                    {job.unchangedRows} değişiklik yok · {job.errorRows} hatalı
                  </td>
                  <td>
                    {job.rows.length ? (
                      <details>
                        <summary>{job.errorRows} hatalı satır</summary>
                        <ul>
                          {job.rows.map((row) => (
                            <li key={row.rowNumber}>
                              Satır {row.rowNumber}{row.sku ? ` · ${row.sku}` : ""}{" — "}
                              {Array.isArray(row.errors)
                                ? row.errors.filter((item) => typeof item === "string").join(" · ")
                                : "Hata ayrıntısı yok"}
                            </li>
                          ))}
                        </ul>
                        {job.errorRows > job.rows.length && (
                          <p>İlk {job.rows.length} hatalı satır gösteriliyor.</p>
                        )}
                      </details>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history.hasMore && <p>En yeni {history.items.length} işlem gösteriliyor.</p>}
        </div>
      )}
    </section>
  );
}
