import { useRef, useState, type FormEvent } from "react";
import MarketplacePreviewForm, { type CategoryNode } from "./SellerTrendyolPreviewForm";
import MarketplaceStockCheckSettings from "./MarketplaceStockCheckSettings";

type Props = {
  apiUrl: string;
  getToken: () => string | null;
  onPreviewCreated: (jobId: string) => void | Promise<void>;
  categories: CategoryNode[];
};

type Store = { id: string; externalStoreId: string };

type Product = {
  externalProductId: string;
  title: string;
  stockCode: string | null;
  sourceStock: number | null;
  sourceSalePrice: number | null;
  currency: string | null;
};

type ProductPage = { page: number; items: Product[]; hasMore: boolean };

export default function SellerN11ConnectionForm({
  apiUrl, getToken, onPreviewCreated, categories,
}: Props) {
  const base = `${apiUrl.replace(/\/$/, "")}/seller/marketplace-connections/n11`;
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [storeId, setStoreId] = useState("");
  const [products, setProducts] = useState<ProductPage | null>(null);
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  const storeUrl = `${base}/${encodeURIComponent(storeId)}`;

  async function request<T>(url: string, method = "GET", body?: object): Promise<T> {
    const token = getToken();
    if (!token) throw new Error("Oturumunuz sona erdi. Yeniden giriş yapın.");

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
      const messages: Record<number, string> = {
        400: "n11 mağaza numarasını ve API bilgilerini kontrol edin.",
        401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
        403: "n11 bağlantısı için yetkiniz yok.",
        404: "n11 mağaza bağlantısı bulunamadı.",
        409: "Bu n11 mağazası zaten kayıtlı.",
        503: "n11 isteği şu anda tamamlanamadı. Bir süre sonra tekrar deneyin.",
      };
      throw new Error(messages[response.status] ?? "n11 işlemi tamamlanamadı.");
    }

    return response.json() as Promise<T>;
  }

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);

    try {
      await action();
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "n11 işlemi tamamlanamadı.",
        error: true,
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function selectStore(id: string) {
    setStoreId(id);
    setProducts(null);
    setSelected("");
    setNotice(null);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const read = (name: string) => String(formData.get(name) ?? "").trim();

    void run(async () => {
      const store = await request<Store>(base, "POST", {
        externalStoreId: read("storeId"),
        apiKey: read("appKey"),
        apiSecret: read("appSecret"),
      });
      form.reset();
      setStores((current) => [store, ...current.filter((item) => item.id !== store.id)]);
      selectStore(store.id);
      setNotice({ text: "n11 mağaza bağlantısı kaydedildi.", error: false });
    });
  }

  function loadStores() {
    void run(async () => {
      const connections = await request<Store[]>(base);
      setStores(connections);

      if (!connections.some((store) => store.id === storeId)) {
        selectStore(connections[0]?.id ?? "");
      }
      if (connections.length === 0) {
        setNotice({ text: "Kayıtlı n11 mağazası bulunamadı.", error: false });
      }
    });
  }

  function verifyStore() {
    void run(async () => {
      const result = await request<{ verified: boolean; reason?: string }>(
        `${storeUrl}/verify`, "POST",
      );
      setNotice({
        text: result.verified
          ? "n11 mağaza numarası doğrulandı."
          : "n11 ürün listesi boş. Mağaza numarası henüz doğrulanamadı.",
        error: false,
      });
    });
  }

  function loadProducts(page: number) {
    void run(async () => {
      setSelected("");
      setProducts(await request<ProductPage>(`${storeUrl}/products?page=${page}`));
    });
  }

  return (
    <section aria-label="n11 ürün aktarımı" style={{ marginBlock: 20 }}>
      <h2>n11 ürün aktarımı</h2>
      <form onSubmit={save} autoComplete="off">
        <fieldset disabled={busy} style={{ display: "grid", gap: 10 }}>
          <legend>n11 mağazası ekle</legend>
          <label>Mağaza numarası <input name="storeId" autoComplete="off" required
            inputMode="numeric" pattern="[1-9][0-9]{0,19}" maxLength={20} /></label>
          <label>API anahtarı <input name="appKey" type="password" autoComplete="new-password" required maxLength={512} /></label>
          <label>Gizli anahtar <input name="appSecret" type="password" autoComplete="new-password" required maxLength={512} /></label>
          <button type="submit" style={{ justifySelf: "start" }}>Mağazayı kaydet</button>
        </fieldset>
      </form>

      <fieldset disabled={busy} style={{ display: "grid", gap: 10, marginTop: 12 }}>
        <legend>Kayıtlı n11 mağazaları</legend>
        <button type="button" onClick={loadStores}>Mağazaları getir</button>
        <label>
          Mağaza
          <select value={storeId} onChange={(event) => selectStore(event.target.value)}>
            <option value="">Mağaza seçin</option>
            {stores.map((store) => <option key={store.id} value={store.id}>{store.externalStoreId}</option>)}
          </select>
        </label>
        <button type="button" disabled={!storeId} onClick={verifyStore}>Mağazayı doğrula</button>
        <button type="button" disabled={!storeId} onClick={() => loadProducts(0)}>Ürünleri getir</button>
      </fieldset>

      {storeId && (
        <MarketplaceStockCheckSettings
          key={storeId}
          apiUrl={apiUrl}
          connectionId={storeId}
          getToken={getToken}
          onPreviewCreated={onPreviewCreated}
        />
      )}
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      {products && (
        <div>
          {products.items.length === 0 && <p>Bu sayfada ürün bulunamadı.</p>}
          <ul>
            {products.items.map((product) => (
              <li key={product.externalProductId} style={{ marginBlock: 8 }}>
                <strong>{product.title}</strong>
                {product.stockCode && <span> · {product.stockCode}</span>}
                {product.sourceStock !== null && <span> · Stok: {product.sourceStock}</span>}
                {product.sourceSalePrice !== null && (
                  <span> · n11 fiyatı: {product.sourceSalePrice} {product.currency}</span>
                )}{" "}
                <button type="button" disabled={busy}
                  onClick={() => setSelected(product.externalProductId)}>Ön izlemeye hazırla</button>
                {selected === product.externalProductId && (
                  <MarketplacePreviewForm
                    key={`${storeId}-${selected}`}
                    provider="n11"
                    variants={[]}
                    previewUrl={`${storeUrl}/products/${encodeURIComponent(selected)}/preview`}
                    categoryApiUrl={apiUrl}
                    getToken={getToken}
                    categories={categories}
                    onPreviewCreated={onPreviewCreated}
                  />
                )}
              </li>
            ))}
          </ul>
          <button type="button" disabled={busy || products.page === 0}
            onClick={() => loadProducts(products.page - 1)}>Önceki sayfa</button>{" "}
          <button type="button" disabled={busy || !products.hasMore}
            onClick={() => loadProducts(products.page + 1)}>Sonraki sayfa</button>
        </div>
      )}
    </section>
  );
}
