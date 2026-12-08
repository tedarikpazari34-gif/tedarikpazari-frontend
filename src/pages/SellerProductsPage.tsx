import { useEffect, useRef, useState, type CSSProperties } from "react";
import SellerLayout from "../components/SellerLayout";
import SellerN11StockPreview from "../components/SellerN11StockPreview";
import { useTranslation } from "react-i18next";
import { unitLabel } from "../lib/unitLabel";

const BASE_URL = "https://tedarik-backend.onrender.com";

type Product = {
  id: string;
  title: string;
  imageUrl?: string | null;
  description?: string | null;
  unitType: string;
  moq: number;
  basePrice: string;
  leadTimeDays: number;
  stockType: string;
  vatRate: number;
  rfqEnabled: boolean;
  isActive: boolean;
  isApproved: boolean;
  marketplaceRejectedAt?: string | null;
  marketplaceResubmittedAt?: string | null;
  marketplaceRejectionReason?: string | null;
  n11StockPreviewAvailable?: boolean;
  trendyolStockPreviewAvailable?: boolean;
  createdAt: string;
  variants?: Array<{
    id: string;
    name: string;
    stockQuantity?: number | null;
    reservedQuantity?: number;
    minStockThreshold?: number | null;
  }>;
  category?: {
    id: string;
    name: string;
  };
};



type RevisionCategory = {
  id: string;
  name: string;
  children?: RevisionCategory[];
};

type ProductRevision = {
  id: string;
  brandName?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  proposedData: Record<string, unknown>;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const revisionFieldLabels: Record<string, string> = {
  title: "Ürün Adı",
  description: "Ürün Açıklaması",
  categoryId: "Kategori Kimliği",
  brandId: "Marka",
  imageUrl: "Ana Görsel",
  images: "Ürün Görselleri",
  sku: "Stok Kodu (SKU)",
  barcode: "Barkod",
  manufacturerCode: "Üretici Kodu",
  unitType: "Birim Türü",
  moq: "Minimum Sipariş Miktarı",
  quantityStep: "Miktar Artış Adımı",
  vatRate: "KDV Oranı (%)",
  leadTimeDays: "Hazırlama Süresi (Gün)",
  stockType: "Stok Türü",
  sourceLanguage: "Ürün Dili",
  country: "Ülke",
  city: "Şehir",
  attributeValues: "Ürün Özellikleri",
  variants: "Ürün Varyantları",
};

function findRevisionCategoryName(
  categories: RevisionCategory[],
  categoryId: string
): string | null {
  for (const category of categories) {
    if (category.id === categoryId) {
      return category.name;
    }

    const childName = findRevisionCategoryName(
      category.children ?? [],
      categoryId
    );

    if (childName) return childName;
  }

  return null;
}

function formatRevisionValue(value: unknown): string {
  if (value === null || value === undefined) return "Belirtilmemiş";
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return JSON.stringify(value, null, 2);
}

export default function SellerProductsPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "tr-TR";

  const [products, setProducts] = useState<Product[]>([]);
  const [archivingProductId, setArchivingProductId] = useState<string | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, string>>({});
  const [variantSaving, setVariantSaving] = useState<string | null>(null);
  const [variantMessage, setVariantMessage] = useState<{
    id: string;
    text: string;
    error: boolean;
  } | null>(null);
  const [revisionCategories, setRevisionCategories] = useState<RevisionCategory[]>([]);

  const [openRevisionProductId, setOpenRevisionProductId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<ProductRevision[]>([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [revisionsError, setRevisionsError] = useState("");
  const revisionRequestId = useRef(0);


  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE" | "APPROVED" | "PENDING"
  >("ALL");

  const saveVariantStockThreshold = async (
    productId: string,
    variantId: string,
    previousThreshold: number | null | undefined
  ) => {
    const raw = variantDrafts[variantId] ??
      (previousThreshold == null ? "" : String(previousThreshold));

    const threshold = raw.trim() === "" ? null : Number(raw);

    if (
      threshold !== null &&
      (!Number.isSafeInteger(threshold) ||
        threshold < 0 ||
        threshold > 2147483647)
    ) {
      setVariantMessage({
        id: variantId,
        text: "Kritik stok seviyesi 0 ile 2147483647 arasında tam sayı olmalıdır.",
        error: true,
      });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setVariantMessage({
        id: variantId,
        text: "Oturumunuz sona ermiş. Yeniden giriş yapın.",
        error: true,
      });
      return;
    }

    setVariantSaving(variantId);
    setVariantMessage(null);

    try {
      const response = await fetch(
        `${BASE_URL}/api/products/mine/${encodeURIComponent(productId)}` +
        `/variants/${encodeURIComponent(variantId)}/stock-threshold`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ minStockThreshold: threshold }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        const message = Array.isArray(result?.message)
          ? result.message.join(", ")
          : typeof result?.message === "string"
            ? result.message
            : "Kritik stok seviyesi kaydedilemedi.";
        throw new Error(message);
      }

      if (
        result?.id !== variantId ||
        result?.minStockThreshold !== threshold
      ) {
        throw new Error("Sunucu yanıtı doğrulanamadı.");
      }

      setProducts((previous) =>
        previous.map((product) =>
          product.id !== productId
            ? product
            : {
                ...product,
                variants: product.variants?.map((variant) =>
                  variant.id === variantId
                    ? { ...variant, minStockThreshold: threshold }
                    : variant
                ),
              }
        )
      );

      setVariantMessage({
        id: variantId,
        text: "Kritik stok seviyesi kaydedildi.",
        error: false,
      });
    } catch (error) {
      setVariantMessage({
        id: variantId,
        text: error instanceof Error ? error.message : "Kayıt başarısız.",
        error: true,
      });
    } finally {
      setVariantSaving(null);
    }
  };

  const [resubmittingProductId, setResubmittingProductId] = useState<string | null>(null);
  const [resubmitError, setResubmitError] = useState<{ id: string; text: string } | null>(null);

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        setError(t("sellerProductsPage.loginAgain"));
        setProducts([]);
        return;
      }

      const res = await fetch(`${BASE_URL}/api/products/mine`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || t("sellerProductsPage.loadFailed"));
        setProducts([]);
        return;
      }

      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("SELLER PRODUCTS ERROR:", err);
      setError(t("sellerProductsPage.loadError"));
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadRevisionCategories = async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/api/categories/tree?lang=${encodeURIComponent(i18n.language)}`
        );

        if (!res.ok) {
          throw new Error("Kategori listesi yüklenemedi.");
        }

        const data: unknown = await res.json();

        if (!cancelled) {
          setRevisionCategories(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setRevisionCategories([]);
          console.error("REVISION CATEGORY ERROR:", err);
        }
      }
    };

    setRevisionCategories([]);
    void loadRevisionCategories();

    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase(locale);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      !normalizedSearch ||
      product.title?.toLocaleLowerCase(locale).includes(normalizedSearch) ||
      product.description?.toLocaleLowerCase(locale).includes(normalizedSearch) ||
      product.category?.name
        ?.toLocaleLowerCase(locale)
        .includes(normalizedSearch);

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && product.isActive) ||
      (statusFilter === "INACTIVE" && !product.isActive) ||
      (statusFilter === "APPROVED" && product.isApproved) ||
      (statusFilter === "PENDING" && !product.isApproved && !product.marketplaceRejectedAt);

    return matchesSearch && matchesStatus;
  });

  const openRevisionHistory = async (productId: string) => {
    const requestId = ++revisionRequestId.current;

    if (openRevisionProductId === productId) {
      setOpenRevisionProductId(null);
      setRevisions([]);
      setRevisionsError("");
      setRevisionsLoading(false);
      return;
    }

    setOpenRevisionProductId(productId);
    setRevisions([]);
    setRevisionsError("");
    setRevisionsLoading(true);

    const token = localStorage.getItem("token");

    if (!token) {
      setRevisionsError("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      setRevisionsLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `${BASE_URL}/api/products/${encodeURIComponent(productId)}/revisions`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (requestId !== revisionRequestId.current) return;

      const data = await res.json();

      if (requestId !== revisionRequestId.current) return;

      if (!res.ok) {
        throw new Error(
          Array.isArray(data?.message)
            ? data.message.join(", ")
            : data?.message || "Revizyon geçmişi yüklenemedi."
        );
      }

      if (!Array.isArray(data)) {
        throw new Error("Sunucudan beklenmeyen yanıt alındı.");
      }

      setRevisions(data);
    } catch (err) {
      if (requestId !== revisionRequestId.current) return;
      setRevisionsError(
        err instanceof Error ? err.message : "Revizyon geçmişi yüklenemedi."
      );
    } finally {
      if (requestId === revisionRequestId.current) {
        setRevisionsLoading(false);
      }
    }
  };

  const archiveProduct = async (product: Product) => {
    if (archivingProductId !== null) return;

    const confirmed = window.confirm(
      `"${product.title}" ürününü silmek istediğinize emin misiniz?\n\n` +
      "Ürün satıştan kaldırılacak ve normal ürün listenizden çıkarılacak. " +
      "Geçmiş sipariş ve ödeme kayıtları korunacaktır."
    );

    if (!confirmed) return;

    const token = localStorage.getItem("token");

    if (!token) {
      setError(t("sellerProductsPage.loginAgain"));
      return;
    }

    setArchivingProductId(product.id);
    setError("");

    try {
      const res = await fetch(
        `${BASE_URL}/api/products/mine/${encodeURIComponent(product.id)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.message || "Ürün silinemedi.");
      }

      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ürün silinirken bir hata oluştu."
      );
    } finally {
      setArchivingProductId(null);
    }
  };

  const resubmitMarketplaceProduct = async (product: Product) => {
    if (resubmittingProductId) return;

    const token = localStorage.getItem("token");
    if (!token) {
      setResubmitError({ id: product.id, text: t("sellerProductsPage.loginAgain") });
      return;
    }

    const api = (
      import.meta.env.VITE_API_URL || "https://tedarik-backend.onrender.com/api"
    ).replace(/\/$/, "");

    setResubmittingProductId(product.id);
    setResubmitError(null);
    try {
      const response = await fetch(
        `${api}/products/${encodeURIComponent(product.id)}/marketplace-resubmit`,
        { method: "POST", headers: { Authorization: `Bearer ${token}` } },
      );

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setResubmitError({
          id: product.id,
          text: typeof body?.message === "string"
            ? body.message
            : "Ürün yeniden onaya gönderilemedi.",
        });
        return;
      }

      await loadProducts();
    } catch {
      setResubmitError({
        id: product.id,
        text: "Ürün durumu alınamadı. Sayfayı yenileyin.",
      });
    } finally {
      setResubmittingProductId(null);
    }
  };

  const toggleProductActive = async (product: Product) => {
    const nextActive = !product.isActive;

    const confirmed = window.confirm(
      nextActive
        ? `"${product.title}" ürününü yeniden yayına almak istiyor musunuz?`
        : `"${product.title}" ürününü yayından kaldırmak istiyor musunuz?`
    );

    if (!confirmed) return;

    const token = localStorage.getItem("token");

    if (!token) {
      setError(t("sellerProductsPage.loginAgain"));
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/api/products/${product.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isActive: nextActive,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || "Ürün durumu değiştirilemedi.");
        return;
      }

      await loadProducts();
    } catch (err) {
      console.error("PRODUCT ACTIVE STATUS ERROR:", err);
      setError("Ürün durumu değiştirilirken bir hata oluştu.");
    }
  };

  return (
    <SellerLayout title={t("sellerProductsPage.title")}>
      <main style={pageStyle}>
        <div style={headerStyle}>
          <div>
            <p
              style={{
                ...subtitleStyle,
                marginTop: 0,
              }}
            >
              {t("sellerProductsPage.description")}
            </p>
          </div>

          <div style={headerActionsStyle}>
            <a href="/seller/products/import" style={bulkButtonStyle}>
              Toplu Ürün Yönetimi
            </a>
            <a href="/seller/products/new" style={addButtonStyle}>
              {t("sellerProductsPage.newProduct")}
            </a>
          </div>
        </div>

        {loading && (
          <div style={infoBoxStyle}>{t("sellerProductsPage.loading")}</div>
        )}

        {!loading && error && <div style={errorBoxStyle}>{error}</div>}

        {!loading && !error && products.length === 0 && (
          <div style={emptyStyle}>
            <h2 style={{ marginTop: 0 }}>
              {t("sellerProductsPage.emptyTitle")}
            </h2>
            <p>{t("sellerProductsPage.emptyText")}</p>
            <a href="/seller/products/new" style={addButtonStyle}>
              {t("sellerProductsPage.addFirstProduct")}
            </a>
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <>
            <section style={productToolsStyle}>
              <div style={productSearchRowStyle}>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Ürün adı, kategori veya açıklama ara..."
                  aria-label="Ürünlerde ara"
                  style={productSearchInputStyle}
                />

                <strong style={productResultCountStyle}>
                  {filteredProducts.length} / {products.length} ürün
                </strong>
              </div>

              <div style={productFilterRowStyle}>
                {[
                  ["ALL", "Tümü"],
                  ["ACTIVE", "Aktif"],
                  ["INACTIVE", "Pasif"],
                  ["APPROVED", "Onaylı"],
                  ["PENDING", "Onay Bekleyen"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      setStatusFilter(
                        value as
                          | "ALL"
                          | "ACTIVE"
                          | "INACTIVE"
                          | "APPROVED"
                          | "PENDING"
                      )
                    }
                    aria-pressed={statusFilter === value}
                    style={{
                      ...productFilterButtonStyle,
                      ...(statusFilter === value
                        ? productFilterButtonActiveStyle
                        : {}),
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {filteredProducts.length === 0 && (
              <div style={filteredEmptyStyle}>
                <strong style={filteredEmptyTitleStyle}>
                  Ürün bulunamadı
                </strong>
                <p style={filteredEmptyTextStyle}>
                  Aramanıza veya seçtiğiniz filtreye uygun ürün bulunamadı.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("ALL");
                  }}
                  style={clearFiltersButtonStyle}
                >
                  Filtreleri Temizle
                </button>
              </div>
            )}

          <div style={gridStyle}>
            {filteredProducts.map((product) => (
              <article key={product.id} style={cardStyle}>
                <div style={imageWrapStyle}>
                  {product.imageUrl ? (
                    <img
                      src={
                        product.imageUrl.startsWith("http")
                          ? product.imageUrl
                          : `${BASE_URL}${product.imageUrl}`
                      }
                      alt={product.title}
                      style={imageStyle}
                    />
                  ) : (
                    <div style={imagePlaceholderStyle}>
                      {t("sellerProductsPage.noImage")}
                    </div>
                  )}


                </div>

                <div style={contentStyle}>
                  <div style={categoryStyle}>
                    {product.category?.name || t("sellerProductsPage.noCategory")}
                  </div>

                  <h2 style={productTitleStyle}>{product.title}</h2>

                  {product.marketplaceRejectedAt && (
                    <p style={{ color: "#991b1b", overflowWrap: "anywhere" }}>
                      <strong>Ret gerekçesi:</strong>{" "}
                      {product.marketplaceRejectionReason?.trim() || "Ret gerekçesi kaydedilmemiş."}
                    </p>
                  )}
                  {!product.isApproved && product.marketplaceRejectedAt && (
                    <div>
                      <button
                        type="button"
                        disabled={resubmittingProductId !== null}
                        onClick={() => void resubmitMarketplaceProduct(product)}
                      >
                        {resubmittingProductId === product.id
                          ? "Gönderiliyor…"
                          : "Yeniden onaya gönder"}
                      </button>
                      {resubmitError?.id === product.id && (
                        <p role="alert">{resubmitError.text}</p>
                      )}
                    </div>
                  )}
                  {!product.isApproved && !product.marketplaceRejectedAt && product.marketplaceResubmittedAt && (
                    <p>Yeniden onaya gönderildi. Yönetici kararı bekleniyor.</p>
                  )}
                  {product.isApproved && !product.isActive && !product.marketplaceRejectedAt && (
                    <p>Ürün onaylı ve şu anda pasif.</p>
                  )}

                  <p style={descriptionStyle}>
                    {product.description || t("sellerProductsPage.noDescription")}
                  </p>

                  <div style={priceStyle}>
                    <div>
                      {Number(product.basePrice || 0).toLocaleString(locale)} ₺
                      <span
                        style={{
                          marginLeft: 6,
                          fontSize: 14,
                          fontWeight: 700,
                          color: "#64748b",
                        }}
                      >
                        / {unitLabel(product.unitType, t)}
                      </span>
                    </div>

                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#64748b",
                      }}
                    >
                      KDV dahil birim fiyat
                    </div>
                  </div>

                  <div style={detailsGridStyle}>
                    <Info
                      label="Minimum Sipariş"
                      value={`${product.moq} ${unitLabel(product.unitType, t)}`}
                    />

                    <Info
                      label="Kargoya Hazırlama"
                      value={`${product.leadTimeDays} iş günü`}
                    />

                    <Info
                      label="Stok Durumu"
                      value={
                        product.stockType === "STOCK"
                          ? "Stoktan Teslim"
                          : "Sipariş Üzerine"
                      }
                    />

                    <Info
                      label={t("sellerProductsPage.vat")}
                      value={`%${product.vatRate}`}
                    />
                  </div>

                  {product.n11StockPreviewAvailable && (
                    <SellerN11StockPreview apiUrl={`${BASE_URL}/api`} productId={product.id} />
                  )}
                  {product.trendyolStockPreviewAvailable && (
                    <SellerN11StockPreview
                      apiUrl={`${BASE_URL}/api`}
                      productId={product.id}
                      provider="trendyol"
                    />
                  )}

                  {product.variants && product.variants.length > 0 && (
                    <details style={{
                      marginTop: 12,
                      padding: 12,
                      border: "1px solid #99f6e4",
                      borderRadius: 12,
                      background: "#f0fdfa",
                    }}>
                      <summary style={{
                        cursor: "pointer",
                        color: "#0f766e",
                        fontWeight: 800,
                      }}>
                        Varyant Stok Uyarıları ({product.variants.length})
                      </summary>

                      {product.variants.map((variant) => {
                        const available = variant.stockQuantity == null
                          ? null
                          : Math.max(
                              0,
                              variant.stockQuantity - (variant.reservedQuantity ?? 0)
                            );

                        return (
                          <div key={variant.id} style={{
                            padding: "12px 0",
                            borderBottom: "1px solid #ccfbf1",
                          }}>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>
                              {variant.name}
                            </div>

                            <div style={{
                              fontSize: 12,
                              margin: "5px 0 9px",
                              color: "#475569",
                            }}>
                              Toplam stok: {variant.stockQuantity ?? "Belirtilmemiş"}
                              {" · "}
                              Kullanılabilir: {available ?? "Belirtilmemiş"}
                            </div>

                            <div style={{
                              display: "flex",
                              gap: 8,
                              alignItems: "end",
                              flexWrap: "wrap",
                            }}>
                              <label style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 5,
                                fontSize: 12,
                                color: "#334155",
                              }}>
                                Kritik Stok Seviyesi
                                <input
                                  type="number"
                                  min="0"
                                  max="2147483647"
                                  step="1"
                                  value={
                                    variantDrafts[variant.id] ??
                                    (variant.minStockThreshold == null
                                      ? ""
                                      : String(variant.minStockThreshold))
                                  }
                                  onChange={(e) => {
                                    setVariantDrafts((previous) => ({
                                      ...previous,
                                      [variant.id]: e.target.value,
                                    }));
                                    setVariantMessage(null);
                                  }}
                                  placeholder="Boş: uyarı kapalı"
                                  style={{
                                    width: 170,
                                    padding: 9,
                                    border: "1px solid #94a3b8",
                                    borderRadius: 8,
                                  }}
                                />
                              </label>

                              <button
                                type="button"
                                disabled={variantSaving !== null}
                                onClick={() => void saveVariantStockThreshold(
                                  product.id,
                                  variant.id,
                                  variant.minStockThreshold
                                )}
                                style={{
                                  padding: "10px 14px",
                                  border: "none",
                                  borderRadius: 8,
                                  background: "#0f766e",
                                  color: "white",
                                  fontWeight: 700,
                                  cursor: variantSaving ? "wait" : "pointer",
                                  opacity: variantSaving ? 0.6 : 1,
                                }}
                              >
                                {variantSaving === variant.id
                                  ? "Kaydediliyor..."
                                  : "Kaydet"}
                              </button>
                            </div>

                            {variantMessage?.id === variant.id && (
                              <div role="status" style={{
                                marginTop: 7,
                                fontSize: 12,
                                color: variantMessage.error
                                  ? "#b91c1c"
                                  : "#166534",
                              }}>
                                {variantMessage.text}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </details>
                  )}

                  <div style={badgeRowStyle}>
                    <span
                      style={{
                        ...smallBadgeStyle,
                        ...(product.isApproved
                          ? approvedBadgeStyle
                          : pendingBadgeStyle),
                      }}
                    >
                      {product.marketplaceRejectedAt ? "Reddedildi" : product.isApproved
                        ? `✓ ${t("sellerProductsPage.approved")}`
                        : `⏳ ${t("sellerProductsPage.pendingApproval")}`}
                    </span>

                    <span
                      style={{
                        ...smallBadgeStyle,
                        background: product.isActive ? "#dcfce7" : "#f1f5f9",
                        color: product.isActive ? "#166534" : "#475569",
                      }}
                    >
                      {product.isActive
                        ? `● ${t("sellerProductsPage.active")}`
                        : `○ ${t("sellerProductsPage.inactive")}`}
                    </span>
                  </div>

                  <div style={actionsStyle}>
                    <div style={primaryActionsStyle}>
                      <a
                        href={`/seller/products/${product.id}/edit`}
                        style={editButtonStyle}
                        aria-label={`${product.title} ürününü düzenle`}
                      >
                        Düzenle
                      </a>

                      <a
                        href={`/seller/products/${product.id}/view`}
                        style={viewButtonStyle}
                        aria-label={`${product.title} ürününü görüntüle`}
                      >
                        Görüntüle
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={() => void openRevisionHistory(product.id)}
                      aria-expanded={openRevisionProductId === product.id}
                      aria-controls={`revisions-${product.id}`}
                      style={{
                        padding: "11px 14px",
                        borderRadius: 12,
                        border: "1px solid #0f766e",
                        background: "#f0fdfa",
                        color: "#0f766e",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {openRevisionProductId === product.id
                        ? "Revizyon Geçmişini Kapat"
                        : "Revizyon Geçmişi"}
                    </button>

                    {openRevisionProductId === product.id && (
                      <section
                        id={`revisions-${product.id}`}
                        aria-label={`${product.title} revizyon geçmişi`}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          background: "#f8fafc",
                          border: "1px solid #cbd5e1",
                        }}
                      >
                        {revisionsLoading && <p>Revizyonlar yükleniyor...</p>}

                        {revisionsError && (
                          <p role="alert" style={{ color: "#b91c1c" }}>
                            {revisionsError}
                          </p>
                        )}

                        {!revisionsLoading && !revisionsError &&
                          revisions.length === 0 && (
                            <p>Bu ürün için revizyon geçmişi bulunmuyor.</p>
                          )}

                        {!revisionsLoading && !revisionsError &&
                          revisions.map((revision) => (
                            <div
                              key={revision.id}
                              style={{
                                padding: 12,
                                marginTop: 10,
                                borderRadius: 10,
                                background: "white",
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              <strong>
                                {revision.status === "PENDING"
                                  ? "⏳ Onay Bekliyor"
                                  : revision.status === "APPROVED"
                                    ? "✓ Onaylandı"
                                    : revision.status === "REJECTED"
                                      ? "✕ Reddedildi"
                                      : revision.status}
                              </strong>
                              <p style={{ fontSize: 13 }}>
                                Talep tarihi:{" "}
                                {new Date(revision.createdAt).toLocaleString(locale)}
                              </p>
                              {revision.reviewedAt && (
                                <p style={{ fontSize: 13 }}>
                                  İnceleme tarihi:{" "}
                                  {new Date(revision.reviewedAt).toLocaleString(locale)}
                                </p>
                              )}
                              {revision.rejectionReason && (
                                <p style={{ color: "#b91c1c" }}>
                                  <strong>Ret gerekçesi:</strong>{" "}
                                  {revision.rejectionReason}
                                </p>
                              )}
                              <details>
                                <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                                  Değişiklikleri görüntüle
                                </summary>
                                <pre style={{
                                  whiteSpace: "pre-wrap",
                                  overflowWrap: "anywhere",
                                  fontSize: 12,
                                }}>
                                  {Object.entries(revision.proposedData ?? {})
                                    .map(([field, value]) =>
                                      `${field === "categoryId" ? "Kategori" : revisionFieldLabels[field] ?? field}: ${
                                        field === "categoryId" && typeof value === "string"
                                          ? findRevisionCategoryName(revisionCategories, value) ?? value
                                          : field === "brandId" && typeof value === "string"
                                            ? revision.brandName ?? value
                                            : formatRevisionValue(value)
                                      }`
                                    )
                                    .join("\n\n")}
                                </pre>
                              </details>
                            </div>
                          ))}
                      </section>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => archiveProduct(product)}
                      disabled={archivingProductId !== null}
                      aria-label={`${product.title} ürününü sil`}
                      style={{
                        padding: "10px 8px",
                        border: "1px solid #fca5a5",
                        borderRadius: 10,
                        background: "#fee2e2",
                        minWidth: 0,
                        color: "#b91c1c",
                        fontWeight: 600,
                        cursor: archivingProductId !== null ? "wait" : "pointer",
                        opacity: archivingProductId !== null ? 0.6 : 1,
                      }}
                    >
                        {archivingProductId === product.id ? "Siliniyor..." : "Sil"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProductActive(product)}
                      disabled={!product.isApproved && !product.isActive}
                      aria-label={
                        !product.isApproved && !product.isActive
                          ? `${product.title} onay bekliyor`
                          : product.isActive
                            ? `${product.title} ürününü yayından kaldır`
                            : `${product.title} ürününü yeniden yayınla`
                      }
                      style={
                        !product.isApproved && !product.isActive
                          ? pendingButtonStyle
                          : product.isActive
                            ? deactivateButtonStyle
                            : activateButtonStyle
                      }
                    >
                      {!product.isApproved && !product.isActive
                        ? "Onay Bekleniyor"
                        : product.isActive
                          ? "Yayından Kaldır"
                            : "Yeniden Yayınla"}
                    </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
          </>
        )}
      </main>
    </SellerLayout>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={infoItemStyle}>
      <span style={infoLabelStyle}>{label}</span>
      <strong style={infoValueStyle}>{value}</strong>
    </div>
  );
}

const pageStyle: CSSProperties = {
  padding: "10px 0 40px",
};

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 26,
  gap: 20,
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 34,
  fontWeight: 900,
  color: "#0f172a",
};

const subtitleStyle: CSSProperties = {
  marginTop: 8,
  color: "#64748b",
};

const headerActionsStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: 10,
  flexWrap: "wrap",
};

const bulkButtonStyle: CSSProperties = {
  background: "white",
  whiteSpace: "nowrap",
  flexShrink: 0,
  fontSize: 14,
  color: "#0f766e",
  textDecoration: "none",
  padding: "12px 17px",
  borderRadius: 14,
  fontWeight: 800,
  border: "1px solid #0f766e",
  boxShadow: "0 8px 20px rgba(15,118,110,0.10)",
};

const addButtonStyle: CSSProperties = {
  background: "#2563eb",
  whiteSpace: "nowrap",
  flexShrink: 0,
  fontSize: 14,
  color: "white",
  textDecoration: "none",
  padding: "13px 18px",
  borderRadius: 14,
  fontWeight: 800,
  boxShadow: "0 10px 25px rgba(37,99,235,0.25)",
};

const gridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
  gap: 22,
};

const cardStyle: CSSProperties = {
  background: "white",
  borderRadius: 22,
  overflow: "hidden",
  border: "1px solid #e2e8f0",
  boxShadow: "0 16px 35px rgba(15,23,42,0.08)",
};

const imageWrapStyle: CSSProperties = {
  position: "relative",
  height: 180,
  background: "#e2e8f0",
};

const imageStyle: CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "contain",
  background: "#ffffff",
};

const imagePlaceholderStyle: CSSProperties = {
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#64748b",
  fontWeight: 800,
};

const approvedBadgeStyle: CSSProperties = {
  background: "#dcfce7",
  color: "#166534",
};

const pendingBadgeStyle: CSSProperties = {
  background: "#fef3c7",
  color: "#92400e",
};

const contentStyle: CSSProperties = {
  padding: 22,
};

const categoryStyle: CSSProperties = {
  color: "#2563eb",
  fontWeight: 800,
  fontSize: 13,
  marginBottom: 8,
};

const productTitleStyle: CSSProperties = {
  fontSize: 22,
  fontWeight: 900,
  color: "#0f172a",
  margin: "0 0 10px",
};

const descriptionStyle: CSSProperties = {
  color: "#64748b",
  fontSize: 14,
  minHeight: 42,
  lineHeight: 1.5,
};

const priceStyle: CSSProperties = {
  fontSize: 26,
  fontWeight: 900,
  color: "#16a34a",
  margin: "18px 0",
};

const detailsGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 10,
};

const infoItemStyle: CSSProperties = {
  background: "#f8fafc",
  padding: 12,
  borderRadius: 12,
};

const infoLabelStyle: CSSProperties = {
  display: "block",
  color: "#64748b",
  fontSize: 12,
  marginBottom: 4,
};

const infoValueStyle: CSSProperties = {
  color: "#0f172a",
  fontSize: 14,
};

const badgeRowStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 16,
  flexWrap: "wrap",
};

const smallBadgeStyle: CSSProperties = {
  padding: "7px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 900,
};

const actionsStyle: CSSProperties = {
  marginTop: 14,
  display: "flex",
  flexDirection: "column",
  gap: 8,
};

const primaryActionsStyle: CSSProperties = {
  display: "flex",
  gap: 10,
};

const editButtonStyle: CSSProperties = {
  flex: 1,
  textAlign: "center",
  background: "#0d9488",
  color: "white",
  textDecoration: "none",
  padding: "12px 10px",
  borderRadius: 12,
  fontWeight: 800,
  fontSize: 13,
};

const viewButtonStyle: CSSProperties = {
  flex: 1,
  textAlign: "center",
  background: "#0f172a",
  color: "white",
  textDecoration: "none",
  padding: "12px 10px",
  borderRadius: 12,
  fontWeight: 800,
  fontSize: 13,
};

const deactivateButtonStyle: CSSProperties = {
  width: "100%",
  border: "1px solid #fecaca",
  background: "#fff7f7",
  color: "#b91c1c",
  padding: "11px 14px",
  borderRadius: 12,
  fontWeight: 800,
  cursor: "pointer",
};

const activateButtonStyle: CSSProperties = {
  width: "100%",
  border: "1px solid #bbf7d0",
  background: "#f0fdf4",
  color: "#166534",
  padding: "11px 14px",
  borderRadius: 12,
  fontWeight: 800,
  cursor: "pointer",
};

const pendingButtonStyle: CSSProperties = {
  ...activateButtonStyle,
  border: "1px solid #cbd5e1",
  background: "#f1f5f9",
  color: "#475569",
  cursor: "not-allowed",
  padding: "10px 8px",
  fontSize: 12,
};

const infoBoxStyle: CSSProperties = {
  background: "white",
  padding: 22,
  borderRadius: 16,
  color: "#334155",
};

const errorBoxStyle: CSSProperties = {
  background: "#fee2e2",
  color: "#991b1b",
  padding: 16,
  borderRadius: 16,
};

const emptyStyle: CSSProperties = {
  background: "white",
  borderRadius: 20,
  padding: 36,
  boxShadow: "0 14px 30px rgba(15,23,42,0.08)",
};

const productToolsStyle: CSSProperties = {
  marginBottom: 18,
  padding: 14,
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
};

const productSearchRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap",
};

const productSearchInputStyle: CSSProperties = {
  flex: "1 1 260px",
  minWidth: 0,
  height: 44,
  padding: "0 14px",
  border: "1px solid #cbd5e1",
  borderRadius: 12,
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 14,
  outline: "none",
};

const productResultCountStyle: CSSProperties = {
  whiteSpace: "nowrap",
  color: "#64748b",
  fontSize: 13,
  fontWeight: 800,
};

const productFilterRowStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  marginTop: 12,
};

const productFilterButtonStyle: CSSProperties = {
  minHeight: 36,
  padding: "7px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: 999,
  background: "#ffffff",
  color: "#475569",
  fontSize: 13,
  fontWeight: 800,
  cursor: "pointer",
};

const productFilterButtonActiveStyle: CSSProperties = {
  background: "#0f172a",
  borderColor: "#0f172a",
  color: "#ffffff",
};

const filteredEmptyStyle: CSSProperties = {
  padding: "36px 20px",
  marginBottom: 18,
  textAlign: "center",
  background: "#ffffff",
  border: "1px dashed #cbd5e1",
  borderRadius: 16,
};

const filteredEmptyTitleStyle: CSSProperties = {
  display: "block",
  marginBottom: 8,
  color: "#0f172a",
  fontSize: 17,
  fontWeight: 800,
};

const filteredEmptyTextStyle: CSSProperties = {
  margin: "0 0 16px",
  color: "#64748b",
  fontSize: 14,
  lineHeight: 1.6,
};

const clearFiltersButtonStyle: CSSProperties = {
  minHeight: 40,
  padding: "8px 15px",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 13,
  fontWeight: 800,
  cursor: "pointer",
};
