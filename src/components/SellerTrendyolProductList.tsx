import { useEffect, useRef, useState } from "react";
import SellerTrendyolPreviewForm, { type CategoryNode } from "./SellerTrendyolPreviewForm";

type Variant = {
  barcode: string;
  stockCode: string | null;
  sourceStock: number | null;
  sourceSalePrice: number | null;
};

type Product = {
  contentId: string;
  title: string;
  variants: Variant[];
};

type ProductPage = {
  page: number;
  hasMore: boolean;
  items: Product[];
};

type Props = {
  productsUrl: string;
  getToken: () => string | null;
  onPreviewCreated: (jobId: string) => void | Promise<void>;
  categories: CategoryNode[];
  categoryApiUrl: string;
};

const priceFormat = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
});

function isProductPage(value: unknown): value is ProductPage {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<ProductPage>;

  return typeof result.page === "number"
    && Number.isInteger(result.page)
    && typeof result.hasMore === "boolean"
    && Array.isArray(result.items)
    && result.items.every((item) => item
      && typeof item.contentId === "string"
      && typeof item.title === "string"
      && Array.isArray(item.variants)
      && item.variants.every((variant) => variant
        && typeof variant.barcode === "string"
        && (variant.stockCode === null || typeof variant.stockCode === "string")
        && (variant.sourceStock === null || Number.isSafeInteger(variant.sourceStock))
        && (variant.sourceSalePrice === null || Number.isFinite(variant.sourceSalePrice))));
}

export default function SellerTrendyolProductList({ productsUrl, getToken, onPreviewCreated, categories, categoryApiUrl }: Props) {
  const requestRef = useRef<AbortController | null>(null);
  const [result, setResult] = useState<ProductPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  useEffect(() => () => {
    requestRef.current?.abort();
  }, []);

  async function load(page: number) {
    if (requestRef.current) return;

    const token = getToken();
    if (!token) {
      setError("Oturumunuz sona erdi. Yeniden giriş yapın.");
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${productsUrl}?page=${page}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;
      if (!response.ok) {
        const messages: Record<number, string> = {
          400: "Trendyol erişimini kontrol edin ve mağaza bağlantısını doğrulayın.",
          401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
          403: "Bu mağazanın ürünlerini görme yetkiniz yok.",
          404: "Mağaza kaydı bulunamadı.",
          503: "Trendyol şu anda isteği işleyemiyor. Bir süre sonra tekrar deneyin.",
        };
        setError(messages[response.status] ?? "Trendyol ürünleri alınamadı.");
        return;
      }

      const data: unknown = await response.json();
      if (!isProductPage(data) || data.page !== page) {
        throw new Error("Geçersiz ürün listesi");
      }

      if (!controller.signal.aborted) {
        setResult(data);
        setSelectedProductId(null);
      }
    } catch {
      if (!controller.signal.aborted) setError("Trendyol ürünleri alınamadı. Tekrar deneyin.");
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <div style={{ marginTop: 16 }}>
      <button type="button" onClick={() => void load(0)} disabled={loading}>
        Trendyol ürünlerini getir
      </button>
      {loading && <p role="status">Trendyol ürünleri yükleniyor…</p>}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          {result.items.length === 0 ? (
            <p>Bu sayfada onaylı Trendyol ürünü bulunamadı.</p>
          ) : (
            <ul style={{ paddingLeft: 20 }}>
              {result.items.map((product) => (
                <li key={product.contentId} style={{ marginBottom: 12 }}>
                  <strong>{product.title}</strong>
                  {product.variants.length > 0 && (
                    <button type="button" style={{ marginLeft: 8 }}
                      onClick={() => setSelectedProductId(product.contentId)}>
                      Nex'e aktar
                    </button>
                  )}
                  {selectedProductId === product.contentId && (
                    <SellerTrendyolPreviewForm
                      key={product.contentId}
                      previewUrl={`${productsUrl}/${encodeURIComponent(product.contentId)}/preview`}
                      getToken={getToken}
                      onPreviewCreated={onPreviewCreated}
                      categories={categories}
                      categoryApiUrl={categoryApiUrl}
                      variants={product.variants}
                    />
                  )}
                  {product.variants.length > 0 && (
                    <ul style={{ paddingLeft: 20, overflowWrap: "anywhere" }}>
                      {product.variants.map((variant) => (
                        <li key={variant.barcode}>
                          Barkod {variant.barcode}
                          {variant.stockCode && <> · Stok kodu {variant.stockCode}</>}
                          {" · Trendyol stoğu "}
                          {variant.sourceStock ?? "Belirtilmemiş"}
                          {" · Trendyol fiyatı "}
                          {variant.sourceSalePrice === null
                            ? "Belirtilmemiş"
                            : priceFormat.format(variant.sourceSalePrice)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
          {(result.page > 0 || result.hasMore) && (
            <nav aria-label="Trendyol ürün sayfaları" style={{
              display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8,
            }}>
              <button type="button" disabled={loading || result.page === 0}
                onClick={() => void load(result.page - 1)}>
                Önceki
              </button>
              <span>Sayfa {result.page + 1}</span>
              <button type="button" disabled={loading || !result.hasMore}
                onClick={() => void load(result.page + 1)}>
                Sonraki
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
