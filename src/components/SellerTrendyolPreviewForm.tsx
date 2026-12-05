import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

export type CategoryNode = {
  id: string;
  name: string;
  children?: CategoryNode[];
};

type CategoryOption = { id: string; path: string };
type CategoryAttribute = {
  id: string;
  code: string;
  name: string;
  type: "TEXT" | "NUMBER" | "BOOLEAN" | "SELECT" | "MULTI_SELECT";
  isRequired: boolean;
  options: Array<{ id: string; code: string; name: string }>;
};

function categoryOptions(nodes: CategoryNode[], parent: string[] = []): CategoryOption[] {
  return nodes.flatMap((node) => {
    const path = [...parent, node.name];
    return [
      { id: node.id, path: path.join(" > ") },
      ...(path.length < 3 ? categoryOptions(node.children ?? [], path) : []),
    ];
  });
}


type Props = {
  previewUrl: string;
  getToken: () => string | null;
  onPreviewCreated: (jobId: string) => void | Promise<void>;
  categories: CategoryNode[];
  categoryApiUrl: string;
  provider?: "trendyol" | "n11";
  variants: Array<{ barcode: string; stockCode: string | null }>;
};

export default function SellerTrendyolPreviewForm({ previewUrl, getToken, variants, onPreviewCreated, categories, categoryApiUrl, provider = "trendyol" }: Props) {
  const requiresVariants = provider === "trendyol";
  const submitting = useRef(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  const [categoryId, setCategoryId] = useState("");
  const [attributeState, setAttributeState] = useState<{
    categoryId: string;
    status: "ready" | "error";
    attributes: CategoryAttribute[];
  } | null>(null);
  const paths = useMemo(() => categoryOptions(categories), [categories]);
  const category = paths.find((option) => option.id === categoryId);
  const currentAttributes = attributeState?.categoryId === categoryId ? attributeState : null;

  useEffect(() => {
    if (!categoryId) return;

    const controller = new AbortController();
    async function loadAttributes() {
      try {
        const base = categoryApiUrl.replace(/\/$/, "");
        const response = await fetch(
          `${base}/categories/${encodeURIComponent(categoryId)}/attributes?lang=tr`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Kategori özellikleri yüklenemedi");
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error("Geçersiz kategori özellikleri");
        if (!controller.signal.aborted) {
          setAttributeState({ categoryId, status: "ready", attributes: data as CategoryAttribute[] });
        }
      } catch {
        if (!controller.signal.aborted) {
          setAttributeState({ categoryId, status: "error", attributes: [] });
        }
      }
    }

    void loadAttributes();
    return () => controller.abort();
  }, [categoryApiUrl, categoryId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const token = getToken();
    if (!token) {
      setNotice({ text: "Oturumunuz sona erdi. Yeniden giriş yapın.", error: true });
      return;
    }

    if (requiresVariants && (selected.length < 1 || selected.length > 100)) {
      setNotice({ text: "Aktarmak için 1 ile 100 arasında varyant seçin.", error: true });
      return;
    }

    if (!category || currentAttributes?.status !== "ready") {
      setNotice({ text: "Nex kategorisini seçin ve özelliklerin yüklenmesini bekleyin.", error: true });
      return;
    }

    const values = new FormData(event.currentTarget);
    const attributes = currentAttributes.attributes.map((attribute) => ({
      attributeCode: attribute.code,
      value: values.getAll(`attribute-${attribute.id}`)
        .map((value) => String(value).trim()).filter(Boolean).join("|"),
      required: attribute.isRequired,
    }));
    if (attributes.some((attribute) => attribute.required && !attribute.value)) {
      setNotice({ text: "Zorunlu kategori özelliklerini doldurun.", error: true });
      return;
    }
    const text = (name: string) => String(values.get(name) ?? "").trim();
    const body = {
      sku: text("sku"),
      categoryPath: category.path,
      attributes: attributes.filter((attribute) => attribute.value)
        .map(({ attributeCode, value }) => ({ attributeCode, value })),
      unitType: text("unitType"),
      moq: Number(text("moq")),
      basePrice: Number(text("basePrice")),
      stockQuantity: Number(text("stockQuantity")),
    };
    const selectedVariants = variants.flatMap((variant, index) => selected.includes(variant.barcode)
        ? [{
          barcode: variant.barcode,
          sku: text(`variantSku-${index}`),
          price: Number(text(`variantPrice-${index}`)),
          stockQuantity: Number(text(`variantStock-${index}`)),
        }]
        : []);
    if (!body.sku || !body.categoryPath || !body.unitType || selectedVariants.some((item) => !item.sku)) {
      setNotice({ text: "Nex SKU, kategori, birim ve varyant SKU alanlarını doldurun.", error: true });
      return;
    }

    submitting.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch(previewUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requiresVariants ? { ...body, variants: selectedVariants } : body),
      });

      if (response.ok) {
        const created: unknown = await response.json().catch(() => null);
        if (!created || typeof created !== "object" || !("id" in created)
          || typeof created.id !== "string" || !created.id) {
          setNotice({
            text: "Ön izleme oluşturuldu, ancak sonuç açılamadı. Aktarım geçmişini kontrol edin.",
            error: true,
          });
          return;
        }

        await onPreviewCreated(created.id);
        setNotice({ text: "Ön izleme oluşturuldu. Aktarım sonucunu inceleyebilirsiniz.", error: false });
      } else {
        const errors: Record<number, string> = {
          400: "Nex ürün ve varyant bilgilerini kontrol edin.",
          401: "Oturumunuz sona erdi. Yeniden giriş yapın.",
          403: "Bu mağaza için ön izleme oluşturma yetkiniz yok.",
          404: "Seçilen ürün veya mağaza bulunamadı.",
        };
        setNotice({
          text: errors[response.status] ?? "Ön izleme oluşturulamadı. Tekrar deneyin.",
          error: true,
        });
      }
    } catch {
      setNotice({ text: "Ön izleme oluşturulamadı. Tekrar deneyin.", error: true });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const fields = [
    { name: "sku", label: "Nex SKU", maxLength: 100 },
    { name: "unitType", label: "Satış birimi", maxLength: 30, placeholder: "Adet" },
    { name: "moq", label: "Minimum sipariş miktarı", type: "number", min: 1, step: 1 },
    { name: "basePrice", label: "Nex toptan fiyatı (TL)", type: "number", min: 0, step: 0.01 },
    { name: "stockQuantity", label: "Nex ürün stoğu", type: "number", min: 0, step: 1 },
  ];

  return (
    <form onSubmit={submit} style={{ marginBlock: 12 }}>
      <fieldset disabled={busy} style={{ display: "grid", gap: 10, minWidth: 0 }}>
        <legend>Nex satış bilgileri</legend>
        <label style={{ display: "grid", gap: 4 }}>
          Nex kategorisi
          <select name="categoryId" value={categoryId} required disabled={paths.length === 0}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setAttributeState(null);
              setNotice(null);
            }}>
            <option value="" disabled>
              {paths.length ? "Kategori seçin" : "Kategori listesi henüz hazır değil"}
            </option>
            {paths.map((option) => <option key={option.id} value={option.id}>{option.path}</option>)}
          </select>
        </label>
        {categoryId && !currentAttributes && <p role="status">Kategori özellikleri yükleniyor…</p>}
        {currentAttributes?.status === "error" && (
          <p role="alert">Kategori özellikleri yüklenemedi. Kategoriyi yeniden seçin.</p>
        )}
        {currentAttributes?.status === "ready" && currentAttributes.attributes.map((attribute) => {
          const name = `attribute-${attribute.id}`;
          const select = attribute.type === "SELECT" || attribute.type === "MULTI_SELECT";
          const multiple = attribute.type === "MULTI_SELECT";

          return (
            <label key={`${categoryId}-${attribute.id}`} style={{ display: "grid", gap: 4 }}>
              {attribute.name}{attribute.isRequired ? " (zorunlu)" : ""}
              {attribute.type === "BOOLEAN" ? (
                <select name={name} defaultValue="" required={attribute.isRequired}>
                  <option value="">Seçin</option>
                  <option value="true">Evet</option>
                  <option value="false">Hayır</option>
                </select>
              ) : select ? (
                <select name={name} multiple={multiple} defaultValue={multiple ? [] : ""}
                  required={attribute.isRequired}>
                  {!multiple && <option value="">Seçin</option>}
                  {attribute.options.map((option) => (
                    <option key={option.id} value={option.code}>{option.name}</option>
                  ))}
                </select>
              ) : (
                <input name={name} required={attribute.isRequired}
                  type={attribute.type === "NUMBER" ? "number" : "text"}
                  step={attribute.type === "NUMBER" ? "any" : undefined}
                  maxLength={attribute.type === "TEXT" ? 1000 : undefined} />
              )}
            </label>
          );
        })}
        {fields.map(({ label, ...field }) => (
          <label key={field.name} style={{ display: "grid", gap: 4 }}>
            {label}
            <input {...field} required />
          </label>
        ))}
        {variants.map((variant, index) => {
          const checked = selected.includes(variant.barcode);
          return (
            <fieldset key={variant.barcode} style={{ minWidth: 0 }}>
              <legend>Varyant {variant.barcode}</legend>
              <label>
                <input type="checkbox" checked={checked} onChange={(event) => {
                  const include = event.target.checked;
                  setSelected((current) => include
                    ? [...current, variant.barcode]
                    : current.filter((barcode) => barcode !== variant.barcode));
                }} />
                Bu varyantı aktar
              </label>
              {checked && (
                <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                  <label>Nex varyant SKU
                    <input name={`variantSku-${index}`}
                      defaultValue={variant.stockCode ?? ""} maxLength={100} required />
                  </label>
                  <label>Nex varyant fiyatı (TL)
                    <input name={`variantPrice-${index}`} type="number" min={0} step="0.01" required />
                  </label>
                  <label>Nex varyant stoğu
                    <input name={`variantStock-${index}`} type="number" min={0} step={1} required />
                  </label>
                </div>
              )}
            </fieldset>
          );
        })}
        <button type="submit" disabled={(requiresVariants && selected.length === 0) || currentAttributes?.status !== "ready"} style={{ justifySelf: "start" }}>
          {busy ? "Ön izleme hazırlanıyor…" : "Ön izleme oluştur"}
        </button>
      </fieldset>
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    </form>
  );
}
