import InvoiceUploadForm from "../components/InvoiceUploadForm";
import { invoiceApi, type InvoiceRecord } from "../lib/invoiceApi";
import InvoiceList from "../components/InvoiceList";
import SellerDisputesPanel from "../components/SellerDisputesPanel";
import { useEffect, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { unitLabel } from "../lib/unitLabel";

type Order = {
  id: string;
  status: string;
  totalAmount?: number | string;
  commissionAmount?: number | string;
  shippingMethod?: "CARGO" | "FREIGHT" | null;
  shippingCompany?: string | null;
  shippingTrackingNo?: string | null;
  shippingDispatchNo?: string | null;
  shippedAt?: string | null;
  quantity?: number | null;
  unitPriceSnapshot?: number | string | null;
  productTitleSnapshot?: string | null;
  productSkuSnapshot?: string | null;
  unitTypeSnapshot?: string | null;
  variantName?: string | null;
  variantSku?: string | null;
  product?: {
    id?: string;
    title?: string;
    unitType?: string | null;
    basePrice?: number | string;
  } | null;
  rfq?: {
    quantity?: number;
    title?: string | null;
    product?: {
      title?: string;
    };
  };
  quote?: {
    unitPrice?: number | string;
  };
  buyer?: {
    id?: string;
    name?: string;
    companyName?: string;
    email?: string;
  };
};

const API =
  import.meta.env.VITE_API_URL ||
  "https://tedarik-backend.onrender.com/api";

function formatPrice(value: number | string | undefined, locale: string) {
  const numeric = Number(value || 0);
  return `${numeric.toLocaleString(locale)} ₺`;
}

function statusLabel(status: string, t: any) {
  if (status === "PENDING_PAYMENT") return t("sellerOrdersPage.pendingPayment");
  if (status === "PAID") return t("sellerOrdersPage.paid");
  if (status === "PREPARING") return t("sellerOrdersPage.preparing");
  if (status === "SHIPPED") return t("sellerOrdersPage.shipped");
  if (status === "COMPLETED") return t("sellerOrdersPage.completed");
  if (status === "CANCELLED") return t("sellerOrdersPage.cancelled");
  return status || "-";
}

function statusStyle(status: string): CSSProperties {
  if (status === "PAID") return { background: "#dbeafe", color: "#1d4ed8" };
  if (status === "PREPARING") return { background: "#ede9fe", color: "#6d28d9" };
  if (status === "SHIPPED") return { background: "#cffafe", color: "#155e75" };
  if (status === "COMPLETED") return { background: "#dcfce7", color: "#166534" };
  if (status === "PENDING_PAYMENT") return { background: "#fef3c7", color: "#92400e" };
  return { background: "#e5e7eb", color: "#374151" };
}

export default function SellerOrdersPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "tr-TR";

  const [isMobile, setIsMobile] = useState(
    () => window.innerWidth <= 768
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [orders, setOrders] = useState<Order[]>([]);
  const [invoiceRecords, setInvoiceRecords] = useState<InvoiceRecord[]>([]);
  const [invoiceError, setInvoiceError] = useState("");
  const [invoiceLoading, setInvoiceLoading] = useState(true);
  const [invoiceRefreshKey, setInvoiceRefreshKey] = useState(0);

  const reloadInvoiceRecords = async () => {
    setInvoiceLoading(true);
    try {
      const data = await invoiceApi.mine();
      if (!Array.isArray(data)) {
        throw new Error("Fatura listesi geçersiz");
      }
      setInvoiceRecords(data);
      setInvoiceError("");
      setInvoiceRefreshKey(key => key + 1);
    } catch (err) {
      setInvoiceError(
        err instanceof Error ? err.message : "Faturalar yüklenemedi",
      );
    } finally {
      setInvoiceLoading(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shippingOrderId, setShippingOrderId] = useState<string | null>(null);
  const [shippingMethod, setShippingMethod] = useState<"CARGO" | "FREIGHT">("CARGO");
  const [shippingCompany, setShippingCompany] = useState("");
  const [shippingTrackingNo, setShippingTrackingNo] = useState("");
  const [shippingDispatchNo, setShippingDispatchNo] = useState("");
  const [shippingSubmitting, setShippingSubmitting] = useState(false);

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        setError(t("sellerOrdersPage.loginRequired"));
        setOrders([]);
        return;
      }

      const res = await fetch(`${API}/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || t("sellerOrdersPage.loadFailed"));
        setOrders([]);
        return;
      }

      const safeOrders = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];

      setOrders(safeOrders);
    } catch (err) {
      console.error("ORDER LOAD ERROR:", err);
      setError(t("sellerOrdersPage.loadFailed"));
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePrepare = async (orderId: string) => {
    try {
      const token = localStorage.getItem("token");

      const res = await fetch(`${API}/orders/${orderId}/prepare`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.message || t("sellerOrdersPage.prepareFailed"));
        return;
      }

      alert(t("sellerOrdersPage.prepareSuccess"));
      loadOrders();
    } catch (err) {
      console.error("PREPARE ERROR:", err);
      alert(t("sellerOrdersPage.prepareError"));
    }
  };

  const openShippingModal = (orderId: string) => {
    setShippingOrderId(orderId);
    setShippingMethod("CARGO");
    setShippingCompany("");
    setShippingTrackingNo("");
    setShippingDispatchNo("");
  };

  const closeShippingModal = () => {
    if (shippingSubmitting) return;
    setShippingOrderId(null);
    setShippingMethod("CARGO");
    setShippingCompany("");
    setShippingTrackingNo("");
    setShippingDispatchNo("");
  };

  const handleShip = async () => {
    if (
      !shippingOrderId ||
      !shippingCompany.trim() ||
      !shippingTrackingNo.trim() ||
      shippingSubmitting
    ) {
      return;
    }

    try {
      setShippingSubmitting(true);

      const token = localStorage.getItem("token");

      if (!token) {
        alert(t("sellerOrdersPage.loginShort"));
        return;
      }

      const res = await fetch(`${API}/orders/${shippingOrderId}/ship`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shippingMethod,
          shippingCompany: shippingCompany.trim(),
          shippingTrackingNo: shippingTrackingNo.trim(),
          ...(shippingDispatchNo.trim()
            ? { shippingDispatchNo: shippingDispatchNo.trim() }
            : {}),
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.message || t("sellerOrdersPage.shippingFailed"));
        return;
      }

      setShippingOrderId(null);
      setShippingMethod("CARGO");
      setShippingCompany("");
      setShippingTrackingNo("");
      setShippingDispatchNo("");
      alert(t("sellerOrdersPage.shippingSuccess"));
      await loadOrders();
    } catch {
      alert(t("sellerOrdersPage.shippingError"));
    } finally {
      setShippingSubmitting(false);
    }
  };

  const handleOpenDispute = async (orderId: string) => {
    const reason = window.prompt(t("sellerOrdersPage.disputeReasonPrompt"));

    if (!reason?.trim()) return;

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert(t("sellerOrdersPage.loginShort"));
        return;
      }

      const res = await fetch(`${API}/disputes/${orderId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reason: reason.trim(),
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.message || t("sellerOrdersPage.disputeFailed"));
        return;
      }

      alert(t("sellerOrdersPage.disputeSuccess"));
      loadOrders();
    } catch (err) {
      console.error("DISPUTE ERROR:", err);
      alert(t("sellerOrdersPage.disputeError"));
    }
  };
  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    void reloadInvoiceRecords();
  }, []);


  if (loading) {
    return (
      <main style={pageStyle}>
        <div style={emptyCardStyle}>{t("sellerOrdersPage.loading")}</div>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <section
        style={{
          ...heroStyle,
          flexDirection: isMobile ? "column" : "row",
          alignItems: isMobile ? "stretch" : "center",
          padding: isMobile ? 24 : 32,
        }}
      >
        <div>
          <div style={eyebrowStyle}>{t("sellerOrdersPage.eyebrow")}</div>
          <h1 style={titleStyle}>{t("sellerOrdersPage.title")}</h1>
          <p style={descStyle}>
            {t("sellerOrdersPage.description")}
          </p>
        </div>

        <div
          style={{
            ...heroStatStyle,
            width: isMobile ? "100%" : "auto",
            minWidth: isMobile ? 0 : 160,
            boxSizing: "border-box",
            marginTop: isMobile ? 16 : 0,
          }}
        >
          <span>{t("sellerOrdersPage.totalOrders")}</span>
          <strong>{orders.length}</strong>
        </div>
      </section>

      <InvoiceList role="SELLER" refreshKey={invoiceRefreshKey} />

      {invoiceError && <p role="alert">{invoiceError}</p>}
      {invoiceLoading && <p>{t("invoice.loading")}</p>}
      {!invoiceLoading && !invoiceError && orders
        .filter(o =>
          ["PAID", "PREPARING", "SHIPPED", "COMPLETED"].includes(o.status),
        )
        .map(o => {
          const sales = invoiceRecords.filter(
            record => record.orderId === o.id && record.kind === "SALE",
          );
          const hasActiveSale = sales.some(
            record => record.status === "PENDING_REVIEW" || record.status === "RECORDED",
          );
          const rejectedSale = sales.find(record => record.status === "REJECTED");
          const canUploadSale =
            !hasActiveSale && invoiceApi.canWrite?.() === true;
          const showRejectedReason =
            !hasActiveSale && Boolean(rejectedSale?.reviewNote);

          // Do not render an orphan order heading when uploads are locked.
          // Preserve existing rejection explanations as read-only information.
          if (!canUploadSale && !showRejectedReason) return null;

          return (
            <div key={`invoice-${o.id}`} style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 10, fontSize: 16 }}>{t("invoice.orderReference")}: <code>{o.id.slice(-8)}</code></h3>
              {showRejectedReason && (
                <p role="note" style={{ color: "#b91c1c" }}>
                  {t("invoice.rejected")}: {rejectedSale?.reviewNote}
                </p>
              )}
              {canUploadSale && (
                <InvoiceUploadForm
                  role="SELLER"
                  orderId={o.id}
                  invoices={invoiceRecords}
                  onUploaded={() => { void reloadInvoiceRecords(); }}
                />
              )}
            </div>
          );
        })}


      <section style={statsStyle}>
        <Stat label={t("sellerOrdersPage.paidStat")} value={orders.filter((o) => o.status === "PAID").length} />
        <Stat label={t("sellerOrdersPage.preparingStat")} value={orders.filter((o) => o.status === "PREPARING").length} />
        <Stat label={t("sellerOrdersPage.shippedStat")} value={orders.filter((o) => o.status === "SHIPPED").length} />
      </section>

      {error ? (
        <div style={errorCardStyle}>{error}</div>
      ) : orders.length === 0 ? (
        <div style={emptyCardStyle}>
          <h2 style={{ marginTop: 0 }}>{t("sellerOrdersPage.emptyTitle")}</h2>
          <p style={{ color: "#64748b", lineHeight: 1.7 }}>
            {t("sellerOrdersPage.emptyText")}
          </p>
        </div>
      ) : (
        <section style={gridStyle}>
          {orders.map((o) => (
            <article key={o.id} style={cardStyle}>
              <div style={cardTopStyle}>
                <div>
                  <div style={smallLabelStyle}>{t("sellerOrdersPage.orderRequest")}</div>
                  <h2 style={cardTitleStyle}>
                    {o.productTitleSnapshot ||
                      o.product?.title ||
                      o.rfq?.product?.title ||
                      o.rfq?.title ||
                      t("sellerOrdersPage.buyingRequest")}
                  </h2>
                  {!o.productTitleSnapshot && Boolean(o.product?.title) && (
                    <p
                      role="note"
                      style={{
                        color: "#92400e",
                        fontSize: 12,
                        lineHeight: 1.5,
                        margin: "6px 0 0"
                      }}
                    >
                      {t("sellerOrdersPage.currentProductInfoNotice")}
                    </p>
                  )}
                  {(o.productSkuSnapshot || o.variantName || o.variantSku) && (
                    <div style={{
                      fontSize: 12,
                      color: "#64748b",
                      marginTop: 4,
                      overflowWrap: "anywhere"
                    }}>
                      {[
                        o.productSkuSnapshot
                          ? `SKU: ${o.productSkuSnapshot}` : null,
                        o.variantName,
                        o.variantSku
                          ? `V-SKU: ${o.variantSku}` : null
                      ].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </div>

                <span style={{ ...badgeStyle, ...statusStyle(o.status) }}>
                  {statusLabel(o.status, t)}
                </span>
              </div>

              <div style={infoGridStyle}>
                <Info label={t("sellerOrdersPage.buyer")} value={o.buyer?.id ? `NEX-ALICI-${o.buyer.id.slice(-12).toUpperCase()}` : "-"} />
                <Info
                  label={t("sellerOrdersPage.quantity")}
                  value={
                    o.quantity
                      ? `${o.quantity} ${(o.unitTypeSnapshot ?? o.product?.unitType) ? unitLabel(o.unitTypeSnapshot ?? o.product?.unitType, t) : ""}`.trim()
                      : o.rfq?.quantity || "-"
                  }
                />
                <Info
                  label={t("sellerOrdersPage.unitPrice")}
                  value={formatPrice(
                    o.unitPriceSnapshot ??
                      (o.quantity && Number(o.quantity) > 0
                        ? Number(o.totalAmount || 0) / Number(o.quantity)
                        : (o.quote?.unitPrice ?? 0)),
                    locale
                  )}
                />
                <Info label={t("sellerOrdersPage.total")} value={formatPrice(o.totalAmount, locale)} />
              </div>

              {["SHIPPED", "COMPLETED"].includes(o.status) && (
                <section
                  aria-label={t("adminOrdersPage.shippingInfo")}
                  style={{
                    marginBottom: 16,
                    padding: 14,
                    borderRadius: 12,
                    background: "#f0fdfa",
                    border: "1px solid #99f6e4",
                    overflowWrap: "anywhere",
                  }}
                >
                  <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>
                    {t("adminOrdersPage.shippingInfo")}
                  </h3>
                  <Info
                    label={t("adminOrdersPage.shippingInfo")}
                    value={o.shippingMethod === "FREIGHT"
                      ? t("adminOrdersPage.freight")
                      : o.shippingMethod === "CARGO"
                        ? t("adminOrdersPage.cargo")
                        : "-"}
                  />
                  <Info
                    label={t("adminOrdersPage.carrier")}
                    value={o.shippingCompany || "-"}
                  />
                  <Info
                    label={t("adminOrdersPage.trackingNo")}
                    value={o.shippingTrackingNo || "-"}
                  />
                  {o.shippingDispatchNo && (
                    <Info
                      label={t("adminOrdersPage.dispatchNo")}
                      value={o.shippingDispatchNo}
                    />
                  )}
                  <Info
                    label={t("adminOrdersPage.shippedAt")}
                    value={o.shippedAt && Number.isFinite(Date.parse(o.shippedAt))
                      ? new Date(o.shippedAt).toLocaleString(i18n.language || "tr")
                      : "-"}
                  />
                </section>
              )}

              <div style={commissionBoxStyle}>
                <span>{t("sellerOrdersPage.platformCommission")}</span>
                <strong>{formatPrice(o.commissionAmount, locale)}</strong>
              </div>

              <div style={actionsStyle}>
                {o.status === "PAID" && (
                  <button onClick={() => handlePrepare(o.id)} style={orangeButtonStyle}>
                    {t("sellerOrdersPage.startPreparing")}
                  </button>
                )}

                {o.status === "PREPARING" && (
                  <button
                    onClick={() => openShippingModal(o.id)}
                    style={blueButtonStyle}
                  >
                    {t("sellerOrdersPage.shipOrder")}
                  </button>
                )}

                {o.status !== "PAID" && o.status !== "PREPARING" && (
                  <div style={passiveActionStyle}>
                    {t("sellerOrdersPage.noActionRequired")}
                  </div>
                )}

                {!o.status.includes("CANCELLED") && (
                  <button
                    onClick={() => handleOpenDispute(o.id)}
                    style={disputeButtonStyle}
                  >
                    {t("sellerOrdersPage.openDispute")}
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
        <SellerDisputesPanel />

        {shippingOrderId && (
          <div
            style={modalOverlayStyle}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeShippingModal();
            }}
          >
            <div
              style={modalCardStyle}
              role="dialog"
              aria-modal="true"
              aria-labelledby="shipping-modal-title"
            >
              <div style={modalHeaderStyle}>
                <div>
                  <div style={smallLabelStyle}>{t("adminOrdersPage.shippingInfo")}</div>
                  <h2 id="shipping-modal-title" style={modalTitleStyle}>
                    {t("adminOrdersPage.shippingInfo")}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeShippingModal}
                  disabled={shippingSubmitting}
                  style={modalCloseButtonStyle}
                  aria-label={t("adminOrdersPage.close")}
                >
                  ×
                </button>
              </div>

              <p style={modalDescriptionStyle}>
                {t("shippingForm.description")}
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
                <button
                  type="button"
                  onClick={() => setShippingMethod("CARGO")}
                  disabled={shippingSubmitting}
                  style={{
                    padding: "14px 12px",
                    borderRadius: 12,
                    border: shippingMethod === "CARGO" ? "2px solid #2563eb" : "1px solid #d1d5db",
                    background: shippingMethod === "CARGO" ? "#eff6ff" : "#fff",
                    cursor: shippingSubmitting ? "not-allowed" : "pointer",
                    textAlign: "left",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: 4 }}>{t("adminOrdersPage.cargo")}</strong>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    {t("shippingForm.cargoDescription")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShippingMethod("FREIGHT")}
                  disabled={shippingSubmitting}
                  style={{
                    padding: "14px 12px",
                    borderRadius: 12,
                    border: shippingMethod === "FREIGHT" ? "2px solid #2563eb" : "1px solid #d1d5db",
                    background: shippingMethod === "FREIGHT" ? "#eff6ff" : "#fff",
                    cursor: shippingSubmitting ? "not-allowed" : "pointer",
                    textAlign: "left",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: 4 }}>
                    {t("adminOrdersPage.freight")}
                  </strong>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    {t("shippingForm.freightDescription")}
                  </span>
                </button>
              </div>

              <label style={modalLabelStyle}>
                <span>
                  {shippingMethod === "FREIGHT"
                    ? t("shippingForm.freightCarrier")
                    : t("shippingForm.cargoCarrier")}
                </span>
                <input
                  value={shippingCompany}
                  onChange={(e) => setShippingCompany(e.target.value)}
                  placeholder={
                    shippingMethod === "FREIGHT"
                      ? t("shippingForm.freightExample")
                      : t("shippingForm.cargoExample")
                  }
                  maxLength={100}
                  autoFocus
                  style={modalInputStyle}
                />
              </label>

              <label style={modalLabelStyle}>
                <span>
                  {shippingMethod === "FREIGHT"
                    ? t("shippingForm.freightReference")
                    : t("shippingForm.trackingNumber")}
                </span>
                <input
                  value={shippingTrackingNo}
                  onChange={(e) => setShippingTrackingNo(e.target.value)}
                  placeholder={
                    shippingMethod === "FREIGHT"
                      ? t("shippingForm.freightReferenceExample")
                      : t("shippingForm.trackingExample")
                  }
                  maxLength={150}
                  style={modalInputStyle}
                />
              </label>

              <label style={modalLabelStyle}>
                <span>{t("shippingForm.optionalDispatch")}</span>
                <input
                  value={shippingDispatchNo}
                  onChange={(e) => setShippingDispatchNo(e.target.value)}
                  placeholder={t("shippingForm.dispatchExample")}
                  maxLength={100}
                  style={modalInputStyle}
                />
              </label>

              <div style={modalInfoStyle}>
                {t("shippingForm.dateNotice")}
              </div>

              <div style={modalActionsStyle}>
                <button
                  type="button"
                  onClick={closeShippingModal}
                  disabled={shippingSubmitting}
                  style={modalCancelButtonStyle}
                >
                  {t("shippingForm.cancel")}
                </button>

                <button
                  type="button"
                  onClick={handleShip}
                  disabled={
                    shippingSubmitting ||
                    !shippingCompany.trim() ||
                    !shippingTrackingNo.trim()
                  }
                  style={{
                    ...blueButtonStyle,
                    opacity:
                      shippingSubmitting ||
                      !shippingCompany.trim() ||
                      !shippingTrackingNo.trim()
                        ? 0.55
                        : 1,
                    cursor:
                      shippingSubmitting ||
                      !shippingCompany.trim() ||
                      !shippingTrackingNo.trim()
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {shippingSubmitting ? t("shippingForm.saving") : t("shippingForm.confirm")}
                </button>
              </div>
            </div>
          </div>
        )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={statCardStyle}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={infoBoxStyle}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const pageStyle: CSSProperties = {
  minHeight: "100vh",
  background: "#f8fafc",
  padding: 40,
};

const heroStyle: CSSProperties = {
  maxWidth: 1180,
  margin: "0 auto 24px",
  background: "linear-gradient(135deg, #0f172a, #1e3a8a)",
  color: "white",
  borderRadius: 28,
  padding: 32,
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 20,
  boxShadow: "0 24px 50px rgba(15,23,42,0.18)",
};

const eyebrowStyle: CSSProperties = {
  color: "#93c5fd",
  fontSize: 13,
  fontWeight: 900,
  marginBottom: 8,
};

const titleStyle: CSSProperties = {
  margin: "0 0 8px",
  fontSize: 40,
  fontWeight: 900,
};

const descStyle: CSSProperties = {
  margin: 0,
  maxWidth: 720,
  color: "#cbd5e1",
  lineHeight: 1.7,
};

const heroStatStyle: CSSProperties = {
  background: "rgba(255,255,255,0.12)",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: 20,
  padding: 20,
  minWidth: 160,
  display: "grid",
  gap: 6,
};

const statsStyle: CSSProperties = {
  maxWidth: 1180,
  margin: "0 auto 24px",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 16,
};

const statCardStyle: CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 20,
  padding: 20,
  boxShadow: "0 12px 28px rgba(15,23,42,0.08)",
  display: "grid",
  gap: 8,
  color: "#0f172a",
};

const gridStyle: CSSProperties = {
  maxWidth: 1180,
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
  gap: 20,
};

const cardStyle: CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 22,
  padding: 22,
  boxShadow: "0 14px 34px rgba(15,23,42,0.10)",
};

const cardTopStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "start",
  marginBottom: 18,
};

const smallLabelStyle: CSSProperties = {
  color: "#2563eb",
  fontSize: 12,
  fontWeight: 900,
  marginBottom: 6,
};

const cardTitleStyle: CSSProperties = {
  color: "#0f172a",
  margin: 0,
  fontSize: 21,
  fontWeight: 900,
};

const badgeStyle: CSSProperties = {
  borderRadius: 999,
  padding: "7px 11px",
  fontSize: 12,
  fontWeight: 900,
  whiteSpace: "nowrap",
};

const infoGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 12,
  marginBottom: 14,
};

const infoBoxStyle: CSSProperties = {
  background: "#f8fafc",
  borderRadius: 14,
  padding: 13,
  display: "grid",
  gap: 4,
  color: "#334155",
};

const commissionBoxStyle: CSSProperties = {
  background: "#f0fdf4",
  color: "#166534",
  border: "1px solid #bbf7d0",
  borderRadius: 14,
  padding: 14,
  marginBottom: 16,
  display: "grid",
  gap: 4,
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
};

const orangeButtonStyle: CSSProperties = {
  border: "none",
  background: "#f59e0b",
  color: "white",
  padding: "12px 16px",
  borderRadius: 12,
  cursor: "pointer",
  fontWeight: 900,
};

const blueButtonStyle: CSSProperties = {
  border: "none",
  background: "#2563eb",
  color: "white",
  padding: "12px 16px",
  borderRadius: 12,
  cursor: "pointer",
  fontWeight: 900,
};

const passiveActionStyle: CSSProperties = {
  background: "#f1f5f9",
  color: "#64748b",
  padding: "12px 16px",
  borderRadius: 12,
  fontWeight: 900,
};

const emptyCardStyle: CSSProperties = {
  maxWidth: 720,
  margin: "0 auto",
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 24,
  padding: 32,
  boxShadow: "0 14px 34px rgba(15,23,42,0.10)",
};

const errorCardStyle: CSSProperties = {
  ...emptyCardStyle,
  color: "#991b1b",
};
const disputeButtonStyle: CSSProperties = {
  border: "none",
  background: "#dc2626",
  color: "white",
  padding: "12px 16px",
  borderRadius: 12,
  cursor: "pointer",
  fontWeight: 900,
};
const modalOverlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(15, 23, 42, 0.62)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
};

const modalCardStyle: CSSProperties = {
  width: "100%",
  maxWidth: 520,
  background: "white",
  borderRadius: 24,
  padding: 24,
  boxShadow: "0 28px 70px rgba(15,23,42,0.28)",
  boxSizing: "border-box",
};

const modalHeaderStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 16,
  marginBottom: 14,
};

const modalTitleStyle: CSSProperties = {
  margin: 0,
  color: "#0f172a",
  fontSize: 24,
  fontWeight: 900,
};

const modalCloseButtonStyle: CSSProperties = {
  width: 38,
  height: 38,
  border: "none",
  borderRadius: 12,
  background: "#f1f5f9",
  color: "#475569",
  cursor: "pointer",
  fontSize: 24,
  lineHeight: 1,
};

const modalDescriptionStyle: CSSProperties = {
  margin: "0 0 20px",
  color: "#64748b",
  lineHeight: 1.6,
};

const modalLabelStyle: CSSProperties = {
  display: "grid",
  gap: 8,
  marginBottom: 16,
  color: "#334155",
  fontSize: 14,
  fontWeight: 800,
};

const modalInputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 12,
  padding: "13px 14px",
  fontSize: 15,
  color: "#0f172a",
  background: "white",
  outline: "none",
};

const modalInfoStyle: CSSProperties = {
  padding: 13,
  marginBottom: 20,
  borderRadius: 12,
  background: "#eff6ff",
  color: "#1e40af",
  fontSize: 13,
  lineHeight: 1.5,
};

const modalActionsStyle: CSSProperties = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 10,
  flexWrap: "wrap",
};

const modalCancelButtonStyle: CSSProperties = {
  border: "1px solid #cbd5e1",
  background: "white",
  color: "#334155",
  padding: "12px 16px",
  borderRadius: 12,
  cursor: "pointer",
  fontWeight: 900,
};
