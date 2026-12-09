import { recordProductEngagement } from "../productEngagement";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { unitLabel } from "../lib/unitLabel";
import { useTranslation } from "react-i18next";
import { TURKEY_CITIES } from "../constants/turkeyCities";

const API = "https://tedarik-backend.onrender.com/api";
const BASE_URL = "https://tedarik-backend.onrender.com";

type ProductImageObject = {
  url?: string;
  imageUrl?: string;
};

type Product = {
  id: string;
  title?: string;
  name?: string;
  price?: number | string;
  basePrice?: number | string;
  imageUrl?: string;
  thumbnail?: string;
  images?: Array<string | ProductImageObject>;
  categoryName?: string;
  category?: string | { id?: string; name?: string } | null;
  moq?: number;
  quantityStep?: number;
  leadTimeDays?: number | null;
  stockType?: string | null;
  unitType?: string;
  createdAt?: string;
  seller?: {
    id?: string;
    name?: string;
    verified?: boolean;
    city?: string | null;
    rating?: number;
    reviewCount?: number;
    responseTime?: number;
  };
};

function isNewProduct(createdAt?: string) {
  if (!createdAt) return false;

  const created = new Date(createdAt).getTime();

  if (Number.isNaN(created)) return false;

  const sevenDays = 7 * 24 * 60 * 60 * 1000;

  return Date.now() - created <= sevenDays;
}

function getProductTitle(product: Product, fallback: string) {
  return product.title || product.name || fallback;
}

function getCategory(product: Product, fallback: string) {
  if (product.categoryName) return product.categoryName;

  if (typeof product.category === "string") return product.category;

  if (product.category && typeof product.category === "object") {
    return product.category.name || fallback;
  }

  return fallback;
}

function getImage(product: Product) {
  if (Array.isArray(product.images) && product.images.length > 0) {
    const first = product.images[0];

    if (typeof first === "string") {
      return first.startsWith("http") ? first : `${BASE_URL}${first}`;
    }

    if (first?.url) {
      return first.url.startsWith("http") ? first.url : `${BASE_URL}${first.url}`;
    }

    if (first?.imageUrl) {
      return first.imageUrl.startsWith("http")
        ? first.imageUrl
        : `${BASE_URL}${first.imageUrl}`;
    }
  }

  if (product.imageUrl) {
    return product.imageUrl.startsWith("http")
      ? product.imageUrl
      : `${BASE_URL}${product.imageUrl}`;
  }

  if (product.thumbnail) {
    return product.thumbnail.startsWith("http")
      ? product.thumbnail
      : `${BASE_URL}${product.thumbnail}`;
  }

  return "";
}

function getPrice(
  product: Product,
  priceFallback: string,
  locale: string
) {
  const value = product.price ?? product.basePrice;

  if (value === undefined || value === null || value === "") {
    return priceFallback;
  }

  const numeric = Number(value);

  if (Number.isNaN(numeric)) {
    return String(value);
  }

  return `${numeric.toLocaleString(locale === "en" ? "en-US" : "tr-TR")} ₺`;
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const q = params.get("q") || "";

  const [search, setSearch] = useState(q);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minMoq, setMinMoq] = useState("");
  const [maxMoq, setMaxMoq] = useState("");
  const [city, setCity] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState("newest");  
  
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [favoriteLoadingId, setFavoriteLoadingId] = useState("");
  const [addedCartIds, setAddedCartIds] = useState<Set<string>>(new Set());
  const [compareIds, setCompareIds] = useState<string[]>([]);
useEffect(() => {
    setSearch(q);
  }, [q]);

  useEffect(() => {
    const loadCompareIds = () => {
      try {
        const raw = localStorage.getItem("compareProductIds");
        const parsed = raw ? JSON.parse(raw) : [];

        setCompareIds(
          Array.isArray(parsed)
            ? parsed.filter((value): value is string =>
                typeof value === "string"
              )
            : []
        );
      } catch {
        setCompareIds([]);
      }
    };

    loadCompareIds();

    window.addEventListener("compare-products-changed", loadCompareIds);

    return () => {
      window.removeEventListener(
        "compare-products-changed",
        loadCompareIds
      );
    };
  }, []);

  useEffect(() => {
    async function loadFavoriteIds() {
      const token = localStorage.getItem("token");
      const role = localStorage.getItem("role");

      if (!token || role !== "BUYER") {
        setFavoriteIds(new Set());
        return;
      }

      try {
        const res = await fetch(`${API}/favorites/ids`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json().catch(() => []);

        if (res.ok && Array.isArray(data)) {
          setFavoriteIds(new Set(data));
        }
      } catch (err) {
        console.error("FAVORITE IDS ERROR:", err);
      }
    }

    loadFavoriteIds();
  }, []);

  useEffect(() => {
    async function loadProducts() {
      try {
        setLoading(true);

        const query = new URLSearchParams();

if (q) query.set("q", q);
if (minPrice) query.set("minPrice", minPrice);
if (maxPrice) query.set("maxPrice", maxPrice);
if (minMoq) query.set("minMoq", minMoq);
if (maxMoq) query.set("maxMoq", maxMoq);
if (city) query.set("city", city);
if (verifiedOnly) query.set("verified", "true");
query.set("lang", i18n.language);

const res = await fetch(`${API}/products?${query.toString()}`);
        const data = await res.json();

        setProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("PRODUCTS LOAD ERROR:", err);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }

    loadProducts();
  }, [q, minPrice, maxPrice, minMoq, maxMoq, city, verifiedOnly, i18n.language]);

  const filteredProducts = useMemo(() => {
    const result = [...products];

    if (sort === "price-asc") {
      result.sort(
        (a, b) =>
          Number(a.price ?? a.basePrice ?? 0) -
          Number(b.price ?? b.basePrice ?? 0)
      );
    }

    if (sort === "price-desc") {
      result.sort(
        (a, b) =>
          Number(b.price ?? b.basePrice ?? 0) -
          Number(a.price ?? a.basePrice ?? 0)
      );
    }

    if (sort === "newest") {
      result.sort((a, b) => {
        const first = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const second = b.createdAt ? new Date(b.createdAt).getTime() : 0;

        return second - first;
      });
    }

    return result;
  }, [products, sort]);

  const clearFilters = () => {
    setSearch("");
    setMinPrice("");
    setMaxPrice("");
    setMinMoq("");
    setMaxMoq("");
    setCity("");
    setVerifiedOnly(false);
    setSort("newest");
    navigate("/products");
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((current) => {
      const exists = current.includes(productId);

      if (!exists && current.length >= 4) {
        alert(t("productsPage.maxCompareAlert"));
        return current;
      }

      const next = exists
        ? current.filter((id) => id !== productId)
        : [...current, productId];

      localStorage.setItem("compareProductIds", JSON.stringify(next));
      window.dispatchEvent(new Event("compare-products-changed"));

      return next;
    });
  };

  const clearCompare = () => {
    localStorage.removeItem("compareProductIds");
    setCompareIds([]);
    window.dispatchEvent(new Event("compare-products-changed"));
  };

  const toggleFavorite = async (productId: string) => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token) {
      navigate("/login");
      return;
    }

    if (role !== "BUYER") {
      alert(t("productsPage.buyerFavoritesOnly"));
      return;
    }

    const isFavorite = favoriteIds.has(productId);

    try {
      setFavoriteLoadingId(productId);

      const res = await fetch(`${API}/favorites/${productId}`, {
        method: isFavorite ? "DELETE" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.message || t("productsPage.favoriteFailed"));
        return;
      }

      setFavoriteIds((current) => {
        const next = new Set(current);

        if (isFavorite) {
          next.delete(productId);
        } else {
          next.add(productId);
        }

        return next;
      });
    } catch (err) {
      console.error("FAVORITE TOGGLE ERROR:", err);
      alert(t("productsPage.favoriteError"));
    } finally {
      setFavoriteLoadingId("");
    }
  };

  const addToCart = async (product: Product) => {
    try {
      const response = await fetch(
        `${API}/products/${encodeURIComponent(product.id)}?lang=${encodeURIComponent(i18n.language)}`
      );

      if (!response.ok) {
        throw new Error("Ürün bilgileri alınamadı");
      }

      const detail: unknown = await response.json();

      if (
        !detail ||
        typeof detail !== "object" ||
        Array.isArray(detail) ||
        !Array.isArray((detail as { variants?: unknown }).variants)
      ) {
        throw new Error("Ürün varyant bilgileri doğrulanamadı");
      }

      const fresh = detail as {
        id?: string;
        title?: string;
        hasVariants?: boolean;
        variants: unknown[];
        moq?: number;
        quantityStep?: number;
        basePrice?: number | string;
        unitType?: string;
        availableStock?: number | null;
        imageUrl?: string | null;
      };

      if (fresh.id !== product.id || typeof fresh.hasVariants !== "boolean") {
        throw new Error("Güncel ürün bilgileri doğrulanamadı.");
      }

      if (fresh.hasVariants || fresh.variants.length > 0) {
        navigate(`/product/${encodeURIComponent(product.id)}`);
        return;
      }

      const minimum = Number(fresh.moq);
      const step = minimum;
      const unitPrice = Number(fresh.basePrice);
      const availableStock = fresh.availableStock;

      if (
        !Number.isSafeInteger(minimum) || minimum < 1 ||
        !Number.isSafeInteger(step) || step < 1 ||
        !Number.isFinite(unitPrice) || unitPrice <= 0 ||
        availableStock === undefined ||
        (availableStock !== null &&
          (!Number.isSafeInteger(availableStock) || availableStock < 0))
      ) {
        throw new Error("Güncel fiyat veya stok bilgileri doğrulanamadı.");
      }

      const raw = localStorage.getItem("tedarikCart");
      const current = raw ? JSON.parse(raw) : [];
      const cart = Array.isArray(current) ? current : [];

      const existingIndex = cart.findIndex(
        (item: any) =>
          item?.productId === product.id && !item.variantId
      );

      let quantity = minimum;

      if (existingIndex >= 0) {
        const previous = Number(cart[existingIndex]?.quantity);
        if (
          Number.isSafeInteger(previous) &&
          previous >= minimum &&
          (previous - minimum) % step === 0
        ) {
          quantity = previous;
        }
      }

      if (availableStock !== null && quantity > availableStock) {
        throw new Error("Bu ürün için yeterli satılabilir stok bulunmuyor.");
      }

      const item = {
        productId: product.id,
        variantId: null,
        title: fresh.title || getProductTitle(product, t("productsPage.productFallback")),
        quantity,
        moq: minimum,
        quantityStep: step,
        unitType: fresh.unitType || product.unitType,
        unitPrice,
        sellerId: product.seller?.id || null,
        imageUrl: fresh.imageUrl || getImage(product) || null,
      };

      if (existingIndex >= 0) {
        cart[existingIndex] = { ...cart[existingIndex], ...item };
      } else {
        cart.push(item);
      }

      localStorage.setItem("tedarikCart", JSON.stringify(cart));
      recordProductEngagement(API, product.id, "ADD_TO_CART");
      window.dispatchEvent(new Event("tedarik-cart-changed"));

      setAddedCartIds((current) => {
        const next = new Set(current);
        next.add(product.id);
        return next;
      });
    } catch (err) {
      console.error("ADD TO CART ERROR:", err);
      alert("Ürün bilgileri doğrulanamadı. Lütfen tekrar deneyin.");
    }
  };

  const handleSearch = () => {
    const keyword = search.trim();

    if (!keyword) {
      navigate("/products");
      return;
    }

    navigate(`/products?q=${encodeURIComponent(keyword)}`);
  };

  return (
    <main style={page}>
      <section style={hero}>
        <div>
          <div style={eyebrow}>{t("common.brandName")}</div>
          <h1 style={title}>{t("productsPage.discover")}</h1>
          <p style={desc}>
            {t("productsPage.description")}
          </p>
        </div>

        <div style={searchBox}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearch();
            }}
            placeholder={t("productsPage.searchPlaceholder")}
            style={searchInput}
          />

          <button onClick={handleSearch} style={searchButton}>
            {t("productsPage.search")}
          </button>
        </div>
      </section>
        <div style={catalogLayoutStyle}>
          <aside style={filterSidebarStyle}>
      <section style={filterPanel}>
          <div style={filterHeaderStyle}>
            <span style={filterEyebrowStyle}>ÜRÜNLERİ DARALT</span>
            <strong style={filterTitleStyle}>Filtreler</strong>
          </div>
  <input
    type="number"
    min="0"
    value={minPrice}
    onChange={(e) => setMinPrice(e.target.value)}
    placeholder={t("productsPage.minPrice")}
    style={filterInput}
  />

  <input
    type="number"
    min="0"
    value={maxPrice}
    onChange={(e) => setMaxPrice(e.target.value)}
    placeholder={t("productsPage.maxPrice")}
    style={filterInput}
  />

  <input
    type="number"
    min="0"
    value={minMoq}
    onChange={(e) => setMinMoq(e.target.value)}
    placeholder={t("productsPage.minMoq")}
    style={filterInput}
  />

  <input
    type="number"
    min="0"
    value={maxMoq}
    onChange={(e) => setMaxMoq(e.target.value)}
    placeholder={t("productsPage.maxMoq")}
    style={filterInput}
  />

  <select
    value={city}
    onChange={(e) => setCity(e.target.value)}
    style={filterInput}
  >
    <option value="">{t("productsPage.allCities")}</option>

    {TURKEY_CITIES.map((cityName) => (
      <option key={cityName} value={cityName}>
        {cityName}
      </option>
    ))}
  </select>

  <select
    value={sort}
    onChange={(e) => setSort(e.target.value)}
    style={filterInput}
  >
    <option value="newest">{t("productsPage.newest")}</option>
    <option value="price-asc">{t("productsPage.priceAsc")}</option>
    <option value="price-desc">{t("productsPage.priceDesc")}</option>
  </select>

  <label style={checkLabel}>
    <input
      type="checkbox"
      checked={verifiedOnly}
      onChange={(e) => setVerifiedOnly(e.target.checked)}
    />
    {t("productsPage.verifiedSupplier")}
  </label>

  <button
    type="button"
    onClick={clearFilters}
    style={clearButton}
  >
    {t("productsPage.clearFilters")}
  </button>
</section>
          </aside>

          <div style={catalogContentStyle}>
      <section style={toolbar}>
        <div>
          <strong>
            {q
              ? t("productsPage.resultsFor", { query: q })
              : t("productsPage.allProducts")}
          </strong>
          <span style={countText}>
            {" "}
            {t("productsPage.productCount", {
              count: filteredProducts.length,
            })}
          </span>
        </div>

      </section>

      {loading ? (
        <div style={empty}>{t("productsPage.loading")}</div>
      ) : filteredProducts.length === 0 ? (
        <div style={emptyCard}>
          <h2 style={{ marginTop: 0 }}>{t("productsPage.notFound")}</h2>
          <p style={{ color: "#64748b" }}>
            {t("productsPage.notFoundDescription")}
          </p>
        </div>
      ) : (
        <div style={grid}>
          {filteredProducts.map((product) => {
            const image = getImage(product);

            return (
              <div key={product.id} style={card}>
                {isNewProduct(product.createdAt) && (
                  <span style={newBadge}>{t("productsPage.new")}</span>
                )}

                <button
                  type="button"
                  onClick={() => toggleFavorite(product.id)}
                  disabled={favoriteLoadingId === product.id}
                  aria-label={
                    favoriteIds.has(product.id)
                      ? t("productsPage.removeFavorite")
                      : t("productsPage.addFavorite")
                  }
                  style={{
                    ...favoriteButton,
                    color: favoriteIds.has(product.id)
                      ? "#e11d48"
                      : "#475569",
                    opacity:
                      favoriteLoadingId === product.id ? 0.6 : 1,
                  }}
                >
                  {favoriteIds.has(product.id) ? "♥️" : "♡"}
                </button>

                <Link to={`/product/${product.id}`} style={imageLink}>
                  {image ? (
                    <img
                      src={image}
                      style={img}
                      alt={getProductTitle(
                        product,
                        t("productsPage.productFallback")
                      )}
                      loading="lazy"
                    />
                  ) : (
                    <div style={placeholder}>
                      <span style={{ fontSize: 42 }}>📦</span>
                      <span>{t("productsPage.noImage")}</span>
                    </div>
                  )}
                </Link>

                <div style={{ padding: 16 }}>
                  <div style={category}>
                    {getCategory(product, t("productsPage.categoryFallback"))}
                  </div>

                  <h3 style={productTitle}>
                    {getProductTitle(
                      product,
                      t("productsPage.productFallback")
                    )}
                  </h3>

<div style={professionalPriceBlock}>
                    <div style={professionalPriceLine}>
                      <strong style={professionalPriceText}>
                        {getPrice(
                          product,
                          t("productsPage.priceInfo"),
                          i18n.language
                        )}
                      </strong>
                      <span style={professionalUnit}>
                        / {product.unitType ? unitLabel(product.unitType, t) : t("productsPage.piece")}
                      </span>
                    </div>
                    <span style={vatIncludedText}>KDV dahil</span>
                  </div>

                  <div style={professionalDetails}>
                    <div style={professionalDetailRow}>
                      <span>Minimum sipariş</span>
                      <strong>
                        {product.moq || 1} {product.unitType ? unitLabel(product.unitType, t) : t("productsPage.piece")}
                      </strong>
                    </div>

                    <div style={professionalDetailRow}>
                      <span>Stok durumu</span>
                      <strong>
                        {product.stockType === "STOCK"
                          ? "Stoktan"
                          : product.stockType || t("productsPage.wholesale")}
                      </strong>
                    </div>

                    <div style={professionalShipping}>
                      🚚 {product.leadTimeDays
                        ? `En geç ${product.leadTimeDays} iş günü içinde kargoya verilir`
                        : "Kargoya hazırlama süresi için bilgi alın"}
                    </div>
                  </div>


                  <div style={actions}>
                    <button
                      type="button"
                      onClick={() => addToCart(product)}
                      style={{
                        ...addToCartButton,
                        background: addedCartIds.has(product.id)
                          ? "#047857"
                          : "#C76B43",
                      }}
                    >
                      {addedCartIds.has(product.id)
                        ? "✓ Sepete Eklendi"
                        : "Sepete Ekle"}
                    </button>

                    {addedCartIds.has(product.id) && (
                      <button
                        type="button"
                        onClick={() => navigate("/cart")}
                        style={{
                          width: "100%",
                          marginTop: 8,
                          minHeight: 42,
                          border: "1px solid #cbd5e1",
                          borderRadius: 10,
                          background: "#ffffff",
                          color: "#0f172a",
                          fontSize: 13,
                          fontWeight: 750,
                          cursor: "pointer",
                        }}
                      >
                        Sepeti Gör →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

          </div>
        </div>

      {compareIds.length > 0 && (
        <div style={compareBarStyle}>
          <div>
            <strong>
              {t("productsPage.selectedProducts", {
                count: compareIds.length,
              })}
            </strong>
            <div style={compareHintStyle}>
              {t("productsPage.compareHint")}
            </div>
          </div>

          <div style={compareBarActionsStyle}>
            <button
              type="button"
              onClick={clearCompare}
              style={compareClearButtonStyle}
            >
              {t("productsPage.clear")}
            </button>

            <Link to="/compare" style={compareGoButtonStyle}>
              {t("productsPage.compare")} →
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}

const page: CSSProperties = {
  minHeight: "100vh",
  background: "#FFFFFF",
  padding: window.innerWidth < 700 ? "18px 12px 40px" : "28px 24px 56px",
};

const hero: CSSProperties = {
  maxWidth: 1360,
  margin: "0 auto 22px",
  background: "#15283F",
  color: "#ffffff",
  borderRadius: 18,
  padding: window.innerWidth < 700 ? 22 : 30,
  boxShadow: "0 12px 30px rgba(21,40,63,0.14)",
};

const eyebrow: CSSProperties = {
  color: "#F4BEA7",
  fontSize: 13,
  fontWeight: 900,
  marginBottom: 8,
};

const title: CSSProperties = {
  fontSize: 42,
  fontWeight: 900,
  margin: "0 0 8px",
};

const desc: CSSProperties = {
  color: "#cbd5e1",
  maxWidth: 720,
  lineHeight: 1.7,
  marginBottom: 22,
};

const searchBox: CSSProperties = {
  display: "flex",
  gap: 10,
  background: "white",
  padding: 8,
  borderRadius: 18,
  maxWidth: 760,
};

const searchInput: CSSProperties = {
  flex: 1,
  border: "none",
  outline: "none",
  padding: "0 14px",
  fontSize: 16,
};

const searchButton: CSSProperties = {
  border: "none",
  background: "#C76B43",
  color: "#ffffff",
  padding: "13px 28px",
  borderRadius: 12,
  fontWeight: 900,
  cursor: "pointer",
  boxShadow: "0 6px 14px rgba(199,107,67,0.18)",
};

const catalogLayoutStyle: CSSProperties = {
  maxWidth: 1360,
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: window.innerWidth < 980 ? "1fr" : "230px minmax(0, 1fr)",
  gap: 20,
  alignItems: "start",
};

const filterSidebarStyle: CSSProperties = {
  minWidth: 0,
};

const catalogContentStyle: CSSProperties = {
  minWidth: 0,
};

const filterHeaderStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  paddingBottom: 14,
  marginBottom: 4,
  borderBottom: "1px solid #eef2f6",
  gridColumn: window.innerWidth < 980 ? "1 / -1" : undefined,
};

const filterEyebrowStyle: CSSProperties = {
  color: "#C76B43",
  fontSize: 10,
  fontWeight: 900,
  letterSpacing: 0.8,
};

const filterTitleStyle: CSSProperties = {
  color: "#15283F",
  fontSize: 18,
  fontWeight: 900,
};

const toolbar: CSSProperties = {
  width: "100%",
  margin: "0 0 18px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 16,
  flexWrap: "wrap",
};

const countText: CSSProperties = {
  color: "#64748b",
  fontWeight: 600,
};

const grid: CSSProperties = {
  width: "100%",
  margin: 0,
  display: "grid",
  gridTemplateColumns:
    window.innerWidth < 700
      ? "1fr"
      : window.innerWidth < 980
        ? "repeat(auto-fill, minmax(220px, 1fr))"
        : "repeat(auto-fill, minmax(210px, 1fr))",
  gap: 16,
};

const card: CSSProperties = {
  position: "relative",
  background: "#ffffff",
  borderRadius: 14,
  overflow: "hidden",
  boxShadow: "0 6px 18px rgba(11,61,110,0.06)",
  border: "1px solid #dfe7ee",
};

const imageLink: CSSProperties = {
  display: "block",
  height: 210,
  padding: 10,
  boxSizing: "border-box",
  background: "#ffffff",
  borderBottom: "1px solid #eef2f6",
};

const img: CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "contain",
};

const placeholder: CSSProperties = {
  height: "100%",
  display: "grid",
  placeItems: "center",
  color: "#64748b",
  fontWeight: 800,
};

const category: CSSProperties = {
  color: "#C76B43",
  fontSize: 13,
  fontWeight: 900,
  marginBottom: 8,
};

const productTitle: CSSProperties = {
  minHeight: 44,
  margin: "0 0 10px",
  fontSize: 17,
  lineHeight: 1.35,
  fontWeight: 800,
  color: "#15283F",
};

const supplierBadge: CSSProperties = {
  display: "inline-block",
  background: "#dcfce7",
  color: "#166534",
  padding: "6px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 900,
  marginBottom: 12,
};

const priceRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
};

const priceText: CSSProperties = {
  fontSize: 20,
  color: "#15283F",
};

const moqText: CSSProperties = {
  color: "#64748b",
  fontSize: 13,
};

const actions: CSSProperties = {
  display: "flex",
  gap: 10,
  marginTop: 12,
};

const detailBtn: CSSProperties = {
  flex: 1,
  textAlign: "center",
  textDecoration: "none",
  background: "#F9EDE6",
  color: "#15283F",
  padding: "10px 14px",
  borderRadius: 10,
  fontWeight: 900,
};



const empty: CSSProperties = {
  maxWidth: 1180,
  margin: "0 auto",
  color: "#64748b",
};

const emptyCard: CSSProperties = {
  maxWidth: 720,
  margin: "0 auto",
  background: "white",
  borderRadius: 24,
  padding: 32,
  boxShadow: "0 14px 34px rgba(15,23,42,0.10)",
};
const filterPanel: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  margin: 0,
  background: "#ffffff",
  border: "1px solid #dfe7ee",
  borderRadius: 14,
  padding: 16,
  display: "grid",
  gridTemplateColumns:
    window.innerWidth < 980
      ? "repeat(auto-fit, minmax(160px, 1fr))"
      : "1fr",
  gap: 12,
  boxShadow: "0 6px 18px rgba(11,61,110,0.05)",
  position: window.innerWidth < 980 ? "static" : "sticky",
  top: window.innerWidth < 980 ? undefined : 90,
};

const filterInput: CSSProperties = {
  width: "100%",
  height: 44,
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  padding: "0 12px",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 14,
  outline: "none",
};

const checkLabel: CSSProperties = {
  minHeight: 44,
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "0 2px",
  fontSize: 13,
  fontWeight: 800,
  color: "#334155",
};
const standardSupplierBadge: CSSProperties = {
  display: "inline-block",
  background: "#f1f5f9",
  color: "#475569",
  padding: "6px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 800,
  marginBottom: 12,
};

const clearButton: CSSProperties = {
  width: "100%",
  minHeight: 44,
  border: "1px solid #dbe4ec",
  borderRadius: 10,
  padding: "0 14px",
  background: "#f8fafc",
  color: "#15283F",
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
};

const favoriteButton: CSSProperties = {
  position: "absolute",
  zIndex: 2,
  top: 12,
  right: 12,
  width: 42,
  height: 42,
  display: "grid",
  placeItems: "center",
  border: "1px solid rgba(226,232,240,0.9)",
  borderRadius: 999,
  background: "rgba(255,255,255,0.94)",
  boxShadow: "0 8px 20px rgba(15,23,42,0.12)",
  fontSize: 25,
  cursor: "pointer",
};

const compareCardButton: CSSProperties = {
  width: "100%",
  marginTop: 14,
  padding: "10px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  fontSize: 13,
  fontWeight: 900,
  cursor: "pointer",
};

const compareBarStyle: CSSProperties = {
  position: "fixed",
  zIndex: 30,
  left: "50%",
  bottom: 20,
  width: "min(760px, calc(100% - 32px))",
  transform: "translateX(-50%)",
  padding: "15px 18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 14,
  borderRadius: 18,
  color: "#ffffff",
  background: "#0f172a",
  boxShadow: "0 20px 50px rgba(15,23,42,0.30)",
};

const compareHintStyle: CSSProperties = {
  marginTop: 4,
  color: "#cbd5e1",
  fontSize: 12,
};

const compareBarActionsStyle: CSSProperties = {
  display: "flex",
  gap: 9,
};

const compareClearButtonStyle: CSSProperties = {
  padding: "10px 14px",
  border: "1px solid #475569",
  borderRadius: 10,
  color: "#e2e8f0",
  background: "transparent",
  fontWeight: 800,
  cursor: "pointer",
};

const compareGoButtonStyle: CSSProperties = {
  padding: "10px 15px",
  borderRadius: 10,
  color: "#ffffff",
  background: "#C76B43",
  textDecoration: "none",
  fontWeight: 900,
};

const newBadge: CSSProperties = {
  position: "absolute",
  zIndex: 3,
  top: 14,
  left: 14,
  padding: "7px 11px",
  borderRadius: 999,
  color: "#ffffff",
  background: "#C76B43",
  fontSize: 12,
  fontWeight: 900,
  boxShadow: "0 6px 14px rgba(199,107,67,0.22)",
};

const sellerRow: CSSProperties = {
  minHeight: 54,
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 10,
  marginBottom: 14,
};

const sellerNameLink: CSSProperties = {
  display: "inline-block",
  maxWidth: 170,
  overflow: "hidden",
  color: "#0f172a",
  textDecoration: "none",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontSize: 14,
  fontWeight: 900,
};

const sellerNameText: CSSProperties = {
  color: "#0f172a",
  fontSize: 14,
  fontWeight: 900,
};

const sellerMeta: CSSProperties = {
  marginTop: 5,
  color: "#64748b",
  fontSize: 11,
  lineHeight: 1.45,
};

const featureGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 9,
  marginBottom: 16,
};

const featureItem: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 5,
  padding: 10,
  borderRadius: 12,
  color: "#64748b",
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  fontSize: 11,
};

const priceLabel: CSSProperties = {
  display: "block",
  marginBottom: 4,
  color: "#94a3b8",
  fontSize: 11,
};

const stockBadge: CSSProperties = {
  maxWidth: 110,
  padding: "6px 9px",
  overflow: "hidden",
  borderRadius: 999,
  color: "#475569",
  background: "#f1f5f9",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontSize: 11,
  fontWeight: 800,
};

const professionalSupplier: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  marginBottom: 14,
  color: "#475569",
  fontSize: 12,
  fontWeight: 700,
};

const verifiedDot: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 18,
  height: 18,
  borderRadius: "50%",
  background: "#ecfdf5",
  color: "#059669",
  fontSize: 11,
  fontWeight: 900,
};

const professionalPriceBlock: CSSProperties = {
  paddingBottom: 10,
  marginBottom: 10,
  borderBottom: "1px solid #eef2f7",
};

const professionalPriceLine: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  gap: 5,
};

const professionalPriceText: CSSProperties = {
  color: "#15283F",
  fontSize: 24,
  lineHeight: 1.15,
  fontWeight: 800,
  letterSpacing: "-0.4px",
};

const professionalUnit: CSSProperties = {
  color: "#64748b",
  fontSize: 13,
  fontWeight: 600,
};

const vatIncludedText: CSSProperties = {
  display: "block",
  marginTop: 4,
  color: "#64748b",
  fontSize: 11,
  fontWeight: 600,
};

const professionalDetails: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
};

const professionalDetailRow: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  color: "#64748b",
  fontSize: 12,
};

const professionalShipping: CSSProperties = {
  marginTop: 2,
  padding: "7px 9px",
  borderRadius: 9,
  background: "#f8fafc",
  color: "#475569",
  fontSize: 12,
  fontWeight: 650,
  lineHeight: 1.4,
};

const addToCartButton: CSSProperties = {
  width: "100%",
  minHeight: 46,
  border: "none",
  borderRadius: 10,
  background: "#0f172a",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
  boxShadow: "0 4px 12px rgba(15,23,42,0.12)",
};
