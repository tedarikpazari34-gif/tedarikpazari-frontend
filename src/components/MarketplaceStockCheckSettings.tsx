import { useRef, useState, type FormEvent } from "react";

type StockCheckResult = {
  checkedProducts: number;
  checkedItems: number;
  differenceCount: number;
  unavailableCount: number;
  differences: Array<{
    productId: string;
    title: string;
    variantId?: string | null;
    variantName: string | null;
    currentStock: number | null;
    sourceStock: number;
    reservedQuantity: number;
    difference: number | null;
    belowReservation: boolean;
  }>;
};

const dateFormatter = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

function formatCheckDate(value?: string | null) {
  const timestamp = value ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? dateFormatter.format(timestamp) : "Henüz yok";
}

type Settings = {
  connectionId: string;
  isActive: boolean;
  intervalMinutes: number;
  nextCheckAt: string | null;
  lastCheckedAt: string | null;
  lastAttemptAt?: string | null;
  lastErrorCode?: string | null;
  lastResult?: StockCheckResult | null;
};

type Props = {
  apiUrl: string;
  connectionId: string;
  getToken: () => string | null;
  onPreviewCreated?: (id: string) => void | Promise<void>;
};

export default function MarketplaceStockCheckSettings({
  apiUrl, connectionId, getToken, onPreviewCreated,
}: Props) {
  const inFlight = useRef(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [isActive, setIsActive] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState("60");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  async function request(input?: { isActive: boolean; intervalMinutes: number }) {
    if (inFlight.current) return;
    setNotice(null);

    const token = getToken();
    if (!token) {
      setNotice({ text: "Oturumunuz sona erdi. Yeniden giriş yapın.", error: true });
      return;
    }

    const base = apiUrl.replace(/\/$/, "");
    const url = `${base}/seller/marketplace-connections/${encodeURIComponent(connectionId)}/stock-check-settings`;
    inFlight.current = true;
    setBusy(true);
    try {
      const response = await fetch(url, {
        method: input ? "PUT" : "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(input ? { "Content-Type": "application/json" } : {}),
        },
        ...(input ? { body: JSON.stringify(input) } : {}),
      });

      if (!response.ok) {
        const messages: Record<number, string> = {
          400: "Kontrol aralığı 30 ile 1440 dakika arasında olmalı.",
          401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
          403: "Bu mağazanın stok kontrolü ayarlarına erişim yetkiniz yok.",
          404: "Mağaza bağlantısı bulunamadı.",
        };
        throw new Error(messages[response.status] ?? "Stok kontrolü ayarı alınamadı veya kaydedilemedi.");
      }

      const data: Settings = await response.json();
      if (
        data?.connectionId !== connectionId ||
        typeof data.isActive !== "boolean" ||
        !Number.isInteger(data.intervalMinutes) ||
        data.intervalMinutes < 30 ||
        data.intervalMinutes > 1440
      ) {
        throw new Error("Stok kontrolü ayarı doğrulanamadı.");
      }

      setSettings(data);
      setSelectedRows([]);
      setIsActive(data.isActive);
      setIntervalMinutes(String(data.intervalMinutes));
      if (input) setNotice({ text: "Stok kontrolü ayarı kaydedildi.", error: false });
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "İşlem tamamlanamadı.",
        error: true,
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function previewDifferences() {
    const checkedAt = settings?.lastCheckedAt;
    if (inFlight.current || !checkedAt || !selectedRows.length || !onPreviewCreated) return;

    const token = getToken();
    if (!token) {
      setNotice({ text: "Oturumunuz sona erdi. Yeniden giriş yapın.", error: true });
      return;
    }

    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const base = apiUrl.replace(/\/$/, "");
      const url = `${base}/seller/marketplace-connections/${encodeURIComponent(connectionId)}/stock-check-preview`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ checkedAt, rowIndexes: selectedRows }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.id !== "string" || !data.id) {
        throw new Error(typeof data?.message === "string"
          ? data.message
          : "Stok farkı önizlemesi oluşturulamadı.");
      }

      await onPreviewCreated(data.id);
      setSelectedRows([]);
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Önizleme açılamadı.",
        error: true,
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minutes = Number(intervalMinutes);
    if (!Number.isInteger(minutes) || minutes < 30 || minutes > 1440) {
      setNotice({ text: "Kontrol aralığı 30 ile 1440 dakika arasında olmalı.", error: true });
      return;
    }
    void request({ isActive, intervalMinutes: minutes });
  }

  return (
    <section aria-label="Düzenli stok kontrolü" style={{ marginBlock: 12 }}>
      <button type="button" disabled={busy} onClick={() => void request()}>
        Stok kontrolü ayarlarını getir
      </button>
      {settings && (
        <form onSubmit={save}>
          <fieldset disabled={busy} style={{ display: "grid", gap: 8, marginTop: 8 }}>
            <legend>Düzenli stok kontrolü</legend>
            <p>Bu ayar stokları karşılaştırmak için kullanılır. Stok miktarlarını değiştirmez.</p>
            <label>
              <input type="checkbox" checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)} />
              Düzenli stok kontrolü açık
            </label>
            <label>
              Kontrol aralığı (dakika)
              <input type="number" required min={30} max={1440} step={1}
                value={intervalMinutes}
                onChange={(event) => setIntervalMinutes(event.target.value)} />
            </label>
            <button type="submit">Stok kontrolü ayarını kaydet</button>
          </fieldset>
        </form>
      )}
      {settings && (
        <section aria-label="Stok kontrolü sonuçları" style={{ marginTop: 12 }}>
          <h3>Stok kontrolü sonuçları</h3>
          <dl>
            <dt>Son deneme</dt>
            <dd>{formatCheckDate(settings.lastAttemptAt)}</dd>
            <dt>Son başarılı kontrol</dt>
            <dd>{formatCheckDate(settings.lastCheckedAt)}</dd>
            <dt>Sonraki kontrol</dt>
            <dd>{settings.isActive ? formatCheckDate(settings.nextCheckAt) : "Kapalı"}</dd>
          </dl>
          {settings.lastErrorCode && (
            <p role="alert">Son stok kontrolü tamamlanamadı ({settings.lastErrorCode}).</p>
          )}
          {settings.lastResult ? (
            <>
              <p>
                {settings.lastResult.checkedProducts} ürün incelendi,{" "}
                {settings.lastResult.checkedItems} stok değeri karşılaştırıldı,{" "}
                {settings.lastResult.differenceCount} fark bulundu,{" "}
                {settings.lastResult.unavailableCount} stok değeri alınamadı.
              </p>
              {settings.lastResult.differences.length > 0 && (
                <div style={{ overflowX: "auto" }}>
                  <table>
                    <caption>Son başarılı kontroldeki stok farkları</caption>
                    <thead>
                      <tr>
                        {onPreviewCreated && <th scope="col">Seç</th>}
                        <th scope="col">Ürün / varyant</th>
                        <th scope="col">Nex</th>
                        <th scope="col">Mağaza</th>
                        <th scope="col">Ayrılan</th>
                        <th scope="col">Fark</th>
                        <th scope="col">Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {settings.lastResult.differences.map((item, index) => (
                        <tr key={`${item.productId}-${index}`}>
                          {onPreviewCreated && (
                            <td>
                              <input
                                type="checkbox"
                                aria-label={[item.title, item.variantName].filter(Boolean).join(" / ")}
                                checked={selectedRows.includes(index)}
                                disabled={busy || !settings.lastCheckedAt ||
                                  item.variantId === undefined || item.belowReservation ||
                                  item.sourceStock < item.reservedQuantity}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setSelectedRows((current) => checked
                                    ? [...current, index]
                                    : current.filter((value) => value !== index));
                                }}
                              />
                            </td>
                          )}
                          <th scope="row">{item.title}{item.variantName ? ` / ${item.variantName}` : ""}</th>
                          <td>{item.currentStock ?? "Belirtilmemiş"}</td>
                          <td>{item.sourceStock}</td>
                          <td>{item.reservedQuantity}</td>
                          <td>{item.difference ?? "Hesaplanamadı"}</td>
                          <td>{item.belowReservation ? "Ayrılan miktarın altında" : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {onPreviewCreated && (
                    <button
                      type="button"
                      disabled={busy || selectedRows.length === 0}
                      onClick={() => void previewDifferences()}
                    >
                      Seçilenleri önizle
                    </button>
                  )}
                </div>
              )}
              {settings.lastResult.differenceCount > settings.lastResult.differences.length && (
                <p>İlk {settings.lastResult.differences.length} fark gösteriliyor.</p>
              )}
            </>
          ) : (
            <p>Henüz başarılı stok kontrolü yok.</p>
          )}
        </section>
      )}
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    </section>
  );
}
