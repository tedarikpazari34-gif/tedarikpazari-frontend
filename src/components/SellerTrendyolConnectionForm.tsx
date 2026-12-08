import SellerTrendyolProductList from "./SellerTrendyolProductList";
import MarketplaceStockCheckSettings from "./MarketplaceStockCheckSettings";
import type { CategoryNode } from "./SellerTrendyolPreviewForm";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Props = {
  apiUrl: string;
  getToken: () => string | null;
  onPreviewCreated: (jobId: string) => void | Promise<void>;
  categories: CategoryNode[];
};

type Connection = {
  id: string;
  externalStoreId: string;
};

function isConnection(value: unknown): value is Connection {
  return Boolean(
    value && typeof value === "object"
    && "id" in value && typeof value.id === "string" && value.id
    && "externalStoreId" in value && typeof value.externalStoreId === "string"
    && value.externalStoreId,
  );
}

export default function SellerTrendyolConnectionForm({ apiUrl, getToken, onPreviewCreated, categories }: Props) {
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  const [connections, setConnections] = useState<Connection[]>([]);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const connectionsUrl = `${apiUrl.replace(/\/$/, "")}/seller/marketplace-connections/trendyol`;

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setListStatus("error");
      return;
    }

    const controller = new AbortController();
    setListStatus("loading");

    async function loadConnections() {
      try {
        const response = await fetch(connectionsUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Mağaza listesi alınamadı");

        const list: unknown = await response.json();
        if (!Array.isArray(list) || !list.every(isConnection)) {
          throw new Error("Geçersiz mağaza listesi");
        }

        if (controller.signal.aborted) return;
        setConnections((current) => [
          ...current,
          ...list.filter((item) => !current.some((saved) => saved.id === item.id)),
        ]);
        setConnectionId((current) => current ?? list[0]?.id ?? null);
        setListStatus("ready");
      } catch {
        if (!controller.signal.aborted) setListStatus("error");
      }
    }

    void loadConnections();
    return () => controller.abort();
  }, [connectionsUrl, getToken]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const token = getToken();
    if (!token) {
      setNotice({ text: "Oturumunuz sona erdi. Yeniden giriş yapın.", error: true });
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);
    const externalStoreId = String(values.get("externalStoreId") ?? "").trim();
    const apiKey = String(values.get("apiKey") ?? "").trim();
    const apiSecret = String(values.get("apiSecret") ?? "").trim();

    if (!apiKey || !apiSecret) {
      setNotice({ text: "API anahtarını ve gizli anahtarı girin.", error: true });
      return;
    }

    submitting.current = true;
    setBusy(true);
    setNotice(null);

    try {
      const response = await fetch(
        connectionsUrl,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ externalStoreId, apiKey, apiSecret }),
        },
      );

      if (response.ok) {
        const saved: unknown = await response.json().catch(() => null);
        const connection = isConnection(saved) ? saved : null;
        const id = connection?.id ?? null;
        form.reset();
        if (connection) {
          setConnections((current) => [
            connection,
            ...current.filter((item) => item.id !== connection.id),
          ]);
          setConnectionId(connection.id);
        }
        setNotice({
          text: id
            ? "Mağaza kaydedildi. Bağlantıyı doğrulayabilirsiniz."
            : "Mağaza kaydedildi, ancak doğrulama bilgisi alınamadı.",
          error: !id,
        });
        return;
      }

      const errors: Record<number, string> = {
        400: "Mağaza numarasını ve anahtar bilgilerini kontrol edin.",
        401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
        403: "Mağaza kaydı için onaylı ve doğrulanmış bir satıcı hesabı gerekir.",
        409: "Bu Trendyol mağazası zaten kayıtlı.",
      };
      setNotice({
        text: errors[response.status] ?? "Mağaza kaydedilemedi. Tekrar deneyin.",
        error: true,
      });
    } catch {
      setNotice({ text: "Bağlantı kurulamadı. Tekrar deneyin.", error: true });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function verify() {
    if (!connectionId || submitting.current) return;

    const token = getToken();
    if (!token) {
      setNotice({ text: "Oturumunuz sona erdi. Yeniden giriş yapın.", error: true });
      return;
    }

    submitting.current = true;
    setVerifying(true);
    setNotice(null);

    try {
      const response = await fetch(
        `${connectionsUrl}/${encodeURIComponent(connectionId)}/verify`,
        { method: "POST", headers: { Authorization: `Bearer ${token}` } },
      );

      if (response.ok) {
        const result: unknown = await response.json().catch(() => null);
        if (result && typeof result === "object" && "verified" in result && result.verified === true) {
          setNotice({ text: "Trendyol bağlantısı doğrulandı.", error: false });
          return;
        }
      }

      const errors: Record<number, string> = {
        400: "Trendyol erişimi reddetti. Mağaza ve API bilgilerini kontrol edin.",
        401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
        403: "Bağlantıyı doğrulamak için yetkiniz yok.",
        404: "Mağaza kaydı bulunamadı.",
        503: "Trendyol şu anda isteği işleyemiyor. Bir süre sonra tekrar deneyin.",
      };
      setNotice({
        text: errors[response.status] ?? "Bağlantı doğrulanamadı. Tekrar deneyin.",
        error: true,
      });
    } catch {
      setNotice({ text: "Bağlantı doğrulanamadı. Tekrar deneyin.", error: true });
    } finally {
      submitting.current = false;
      setVerifying(false);
    }
  }

  return (
    <section aria-labelledby="trendyol-connection-title"
      style={{ background: "#fff", border: "1px solid #dbe1e8", borderRadius: 12, padding: 20 }}>
      <h2 id="trendyol-connection-title" style={{ marginTop: 0, color: "#15283F" }}>
        Trendyol mağazası
      </h2>
      <form onSubmit={submit}>
        <fieldset disabled={busy || verifying} style={{
          border: 0, padding: 0, margin: 0, minWidth: 0, display: "grid", gap: 12,
        }}>
          <label style={{ display: "grid", gap: 4 }}>
            Trendyol satıcı numarası
            <input name="externalStoreId" inputMode="numeric"
              pattern="[1-9][0-9]{0,19}" maxLength={20} required />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            API anahtarı
            <input name="apiKey" type="password" autoComplete="off" maxLength={512} required />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            API gizli anahtarı
            <input name="apiSecret" type="password" autoComplete="off" maxLength={512} required />
          </label>
          <button type="submit" style={{
            justifySelf: "start", background: "#15283F", color: "#fff",
            border: 0, borderRadius: 6, padding: "9px 14px",
          }}>
            {busy ? "Kaydediliyor…" : "Mağazayı kaydet"}
          </button>
        </fieldset>
      </form>
      {listStatus === "loading" && <p role="status">Kayıtlı mağazalar yükleniyor…</p>}
      {listStatus === "error" && <p role="alert">Kayıtlı mağazalar yüklenemedi.</p>}
      {connections.length > 0 && (
        <label style={{ display: "grid", gap: 4, marginTop: 16 }}>
          Kayıtlı Trendyol mağazası
          <select
            value={connectionId ?? ""}
            disabled={busy || verifying}
            onChange={(event) => {
              setConnectionId(event.target.value);
              setNotice(null);
            }}
          >
            {connections.map((connection) => (
              <option key={connection.id} value={connection.id}>
                Mağaza {connection.externalStoreId}
              </option>
            ))}
          </select>
        </label>
      )}
      {connectionId && (
        <button type="button" onClick={verify} disabled={busy || verifying}
          style={{ marginTop: 12 }}>
          {verifying ? "Doğrulanıyor…" : "Bağlantıyı doğrula"}
        </button>
      )}
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      {connectionId && (
        <MarketplaceStockCheckSettings
          key={`stock-check-settings-${connectionId}`}
          apiUrl={apiUrl}
          connectionId={connectionId}
          getToken={getToken}
          onPreviewCreated={onPreviewCreated}
        />
      )}
      {connectionId && (
        <SellerTrendyolProductList
          key={connectionId}
          productsUrl={`${connectionsUrl}/${encodeURIComponent(connectionId)}/products`}
          getToken={getToken}
          onPreviewCreated={onPreviewCreated}
          categories={categories}
          categoryApiUrl={apiUrl}
        />
      )}
    </section>
  );
}
