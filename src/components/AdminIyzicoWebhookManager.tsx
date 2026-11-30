import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { financeUiText, financeStatusText, financeWebhookEventText, type FinanceUiKey } from "../i18n/financeDisplayTranslations";

const API = import.meta.env.VITE_API_URL || "https://tedarik-backend.onrender.com/api";

type WebhookEvent = {
  id: string;
  orderId: string | null;
  paymentAttemptId: string | null;
  paymentId: string;
  eventType: string;
  paymentStatus: string;
  status: string;
  receivedAt: string;
  deliveryCount: number;
};

export default function AdminIyzicoWebhookManager() {
  const { i18n } = useTranslation();
  const f = (key: FinanceUiKey) => financeUiText(i18n.language, key);
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [filter, setFilter] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setEvents([]);

      try {
        const token = localStorage.getItem("token");
        if (!token) throw new Error("Yönetici oturumu bulunamadı.");

        const query = filter ? "?status=" + encodeURIComponent(filter) : "";
        const response = await fetch(API + "/admin/iyzico-webhooks" + query, {
          headers: { Authorization: "Bearer " + token },
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("HTTP " + response.status);

        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error("Geçersiz API yanıtı");

        if (!controller.signal.aborted) setEvents(data as WebhookEvent[]);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Bağlantı hatası");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [filter, refresh]);

  return (
    <section style={{ background: "#fff", padding: 24, borderRadius: 20, marginBottom: 24 }}>
      <h2 style={{ color: "#0f172a" }}>{f("webhookTitle")}</h2>
      <p>{f("webhookDescription")}</p>

      <select
        aria-label={f("webhookFilter")}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">{f("all")}</option>
        <option value="RECEIVED">{f("received")}</option>
        <option value="INVESTIGATION_REQUIRED">{f("investigation")}</option>
      </select>

      <button type="button" onClick={() => setRefresh((x) => x + 1)}>
        {f("refresh")}
      </button>

      {loading && <p role="status">{f("loading")}</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && events.length === 0 && <p>{f("webhookEmpty")}</p>}

      {!loading && !error && events.map((event) => (
        <article key={event.id} style={{
          padding: 16, border: "1px solid #e2e8f0",
          borderRadius: 12, marginTop: 12, overflowWrap: "anywhere"
        }}>
          <strong>{financeStatusText(i18n.language, event.status)}</strong>
          <div>{f("order")}: {event.orderId || "-"}</div>
          <div>{f("attemptId")}: {event.paymentAttemptId || "-"}</div>
          <div>{f("paymentId")}: {event.paymentId}</div>
          <div>{f("eventType")}: {financeWebhookEventText(i18n.language, event.eventType)}</div>
          <div>{f("paymentStatus")}: {financeStatusText(i18n.language, event.paymentStatus)}</div>
          <div>{f("deliveryCount")}: {event.deliveryCount}</div>
          <div>{f("date")}: {new Date(event.receivedAt).toLocaleString(i18n.language)}</div>
        </article>
      ))}
    </section>
  );
}
