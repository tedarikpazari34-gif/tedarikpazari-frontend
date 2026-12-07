import { useRef, useState, type FormEvent } from "react";

type Target = {
  productId: string;
  variantId?: string;
  label: string;
  allowStock: boolean;
};

type Product = {
  id: string;
  title: string;
  sku?: string | null;
  variants: Array<{ id: string; name: string; sku?: string | null }>;
};

type Draft = { id: number; target: string; stock: string; price: string };
const makeDraft = (id: number): Draft => ({ id, target: "", stock: "", price: "" });

export default function SellerStockPriceForm({
  apiUrl,
  getToken,
  onPreviewCreated,
}: {
  apiUrl: string;
  getToken: () => string | null;
  onPreviewCreated: (id: string) => void | Promise<void>;
}) {
  const nextId = useRef(1);
  const inFlight = useRef(false);
  const [targets, setTargets] = useState<Target[] | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([makeDraft(0)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: (token: string) => Promise<void>) {
    if (inFlight.current) return;
    setError("");
    const token = getToken();
    if (!token) {
      setError("Oturumunuz sona erdi. Yeniden giriş yapın.");
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      await action(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "İşlem tamamlanamadı.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const base = apiUrl.replace(/\/$/, "");
  const targetKey = (target: Target) => JSON.stringify([target.productId, target.variantId ?? null]);

  function loadProducts() {
    void run(async (token) => {
      const response = await fetch(`${base}/products/mine`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Ürün listeniz alınamadı.");
      const products: Product[] = await response.json();
      if (!Array.isArray(products)) throw new Error("Ürün listeniz alınamadı.");

      setTargets(products.flatMap((product) => [
        {
          productId: product.id,
          label: product.sku ? `${product.title} · ${product.sku}` : product.title,
          allowStock: product.variants.length === 0,
        },
        ...product.variants.map((variant) => ({
          productId: product.id,
          variantId: variant.id,
          label: `${product.title} / ${variant.name}${variant.sku ? ` · ${variant.sku}` : ""}`,
          allowStock: true,
        })),
      ]));
      setDrafts([makeDraft(nextId.current++)]);
    });
  }

  function changeDraft(id: number, values: Partial<Omit<Draft, "id">>) {
    setDrafts((current) =>
      current.map((draft) => draft.id === id ? { ...draft, ...values } : draft),
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    void run(async (token) => {
      const selected = new Set<string>();
      const rows = drafts.map((draft, index) => {
        const target = targets?.find((item) => targetKey(item) === draft.target);
        const stock = draft.stock.trim();
        const price = draft.price.trim().replace(",", ".");
        if (!target || (!stock && !price) || selected.has(draft.target)) {
          throw new Error(`${index + 1}. satırda benzersiz bir ürün veya varyant ve en az bir yeni değer seçin.`);
        }
        if (stock && (!target.allowStock || !/^[0-9]+$/.test(stock) || Number(stock) > 2147483647)) {
          throw new Error(`${index + 1}. satırdaki stok geçersiz.`);
        }
        if (price && !/^[0-9]{1,10}([.][0-9]{1,2})?$/.test(price)) {
          throw new Error(`${index + 1}. satırdaki fiyat en fazla iki ondalık basamak içermeli.`);
        }
        selected.add(draft.target);
        return {
          productId: target.productId,
          ...(target.variantId ? { variantId: target.variantId } : {}),
          ...(stock ? { stockQuantity: Number(stock) } : {}),
          ...(price ? { price } : {}),
        };
      });

      const response = await fetch(`${base}/products/bulk-import/stock-price/preview`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ rows }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (
        !response.ok || !result || typeof result !== "object" ||
        !("id" in result) || typeof result.id !== "string" || !result.id
      ) {
        throw new Error("Toplu stok ve fiyat önizlemesi oluşturulamadı.");
      }
      await onPreviewCreated(result.id);
    });
  }

  return (
    <section aria-label="Toplu stok ve fiyat düzenlemesi" style={{ marginBlock: 20 }}>
      <h2>Toplu stok ve fiyat düzenlemesi</h2>
      <button type="button" disabled={busy} onClick={loadProducts}>Nex ürünlerimi getir</button>

      {targets?.length === 0 && <p role="status">Düzenlenecek ürün bulunamadı.</p>}
      {targets && targets.length > 0 && (
        <form onSubmit={submit}>
          <p>Değişmesini istemediğiniz alanı boş bırakın. Değerler Nex’e aittir.</p>
          {drafts.map((draft, index) => {
            const target = targets.find((item) => targetKey(item) === draft.target);
            return (
              <fieldset key={draft.id} disabled={busy} style={{ display: "grid", gap: 8 }}>
                <legend>Satır {index + 1}</legend>
                <label>
                  Ürün veya varyant
                  <select
                    required value={draft.target}
                    onChange={(event) => changeDraft(draft.id, {
                      target: event.target.value, stock: "", price: "",
                    })}
                  >
                    <option value="">Seçin</option>
                    {targets.map((item) => (
                      <option key={targetKey(item)} value={targetKey(item)}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Yeni toplam stok
                  <input type="number" min={0} max={2147483647} step={1}
                    disabled={!target?.allowStock} value={draft.stock}
                    onChange={(event) => changeDraft(draft.id, { stock: event.target.value })} />
                </label>
                <label>
                  Yeni fiyat (TL)
                  <input inputMode="decimal" value={draft.price}
                    onChange={(event) => changeDraft(draft.id, { price: event.target.value })} />
                </label>
                {drafts.length > 1 && (
                  <button type="button" onClick={() => setDrafts((current) =>
                    current.filter((item) => item.id !== draft.id))}>Satırı kaldır</button>
                )}
              </fieldset>
            );
          })}
          <button type="button" disabled={busy || drafts.length >= 100}
            onClick={() => setDrafts((current) => [...current, makeDraft(nextId.current++)])}>
            Satır ekle
          </button>{" "}
          <button type="submit" disabled={busy}>Stok ve fiyat önizlemesi oluştur</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
