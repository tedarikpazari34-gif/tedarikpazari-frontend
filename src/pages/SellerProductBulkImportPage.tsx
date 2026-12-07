import SellerStockPriceForm from "../components/SellerStockPriceForm";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import SellerLayout from "../components/SellerLayout";
import SellerXmlFeedManager from "../components/SellerXmlFeedManager";
import SellerImportHistory from "../components/SellerImportHistory";
import SellerTrendyolConnectionForm from "../components/SellerTrendyolConnectionForm";
import SellerN11ConnectionForm from "../components/SellerN11ConnectionForm";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://tedarik-backend.onrender.com/api";

type Category = {
  id: string;
  name: string;
  children?: Category[];
};

type CategoryAttribute = {
  id: string;
  code: string;
  name: string;
  type: string;
  isRequired: boolean;
  options: Array<{
    id: string;
    code: string;
    name: string;
  }>;
};

type ImportSource = "EXCEL" | "XML";
type ImportAction = "NEW" | "UPDATE" | "UNCHANGED" | "ERROR";
type ImportStatus =
  | "UPLOADED"
  | "VALIDATED"
  | "READY"
  | "IMPORTING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

type ImportJob = {
  id: string;
  source: "EXCEL" | "XML" | "API" | "STOCK_PRICE";
  status: ImportStatus;
  originalFileName: string | null;
  totalRows: number;
  readyRows: number;
  errorRows: number;
  newRows: number;
  updateRows: number;
  unchangedRows: number;
  processedRows: number;
  startedAt?: string | null;
  completedAt?: string | null;
  failedAt?: string | null;
  failureMessage?: string | null;
  createdAt: string;
  updatedAt?: string;
  batchProcessed?: number;
  remainingRows?: number;
};

type NormalizedRow = {
  variantName?: string | null;
  stock?: { before: number | null; after: number; reserved: number };
  price?: { before: string | null; after: string };
  sku?: string | null;
  title?: string | null;
  categoryPath?: string | null;
  unitType?: string | null;
  moq?: number | null;
  quantityStep?: number | null;
  basePrice?: number | null;
  stockQuantity?: number | null;
};

type ImportRow = {
  id: string;
  rowNumber: number;
  sku: string | null;
  action: ImportAction;
  productId: string | null;
  errors: unknown;
  normalized: NormalizedRow | null;
  processedAt: string | null;
};

type RowsResponse = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  rows: ImportRow[];
};

const actionLabels: Record<ImportAction, string> = {
  NEW: "Yeni",
  UPDATE: "Güncellenecek",
  UNCHANGED: "Değişiklik Yok",
  ERROR: "Hatalı",
};

function getToken() {
  return localStorage.getItem("token");
}

async function readApiError(response: Response) {
  try {
    const data = await response.json();
    if (Array.isArray(data?.message)) return data.message.join(", ");
    return data?.message || "İşlem tamamlanamadı.";
  } catch {
    return "İşlem tamamlanamadı.";
  }
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const XML_SAMPLE = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<products>\n  <product>\n    <sku>NEX-XML-ORNEK-001</sku>\n    <title>Örnek Islak Mendil</title>\n    <categoryPath>Temizlik ve Hijyen &gt; Hijyen Sarf Malzemeleri &gt; Islak Mendiller</categoryPath>\n    <unitType>Adet</unitType>\n    <basePrice>90</basePrice>\n    <vatRate>20</vatRate>\n    <moq>10</moq>\n    <quantityStep>10</quantityStep>\n    <stockQuantity>100</stockQuantity>\n  </product>\n</products>\n";

export default function SellerProductBulkImportPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [mainCategoryId, setMainCategoryId] = useState("");
  const [subCategoryId, setSubCategoryId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categoryAttributes, setCategoryAttributes] = useState<CategoryAttribute[]>([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  const [importSource, setImportSource] = useState<ImportSource>("EXCEL");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [rows, setRows] = useState<RowsResponse | null>(null);
  const [rowFilter, setRowFilter] = useState<ImportAction | "ALL">("ALL");
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadCategories() {
      try {
        const response = await fetch(`${API_URL}/categories/tree?lang=tr`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Kategoriler yüklenemedi.");

        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error("Kategori yanıtı geçersiz.");

        if (!controller.signal.aborted) {
          setCategories(data as Category[]);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setCategoryError(
            err instanceof Error ? err.message : "Kategoriler yüklenemedi.",
          );
        }
      }
    }

    void loadCategories();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!categoryId) {
      setCategoryAttributes([]);
      setCategoryError("");
      setCategoryLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadCategoryAttributes() {
      setCategoryLoading(true);
      setCategoryError("");
      setCategoryAttributes([]);

      try {
        const response = await fetch(
          `${API_URL}/categories/${encodeURIComponent(categoryId)}/attributes?lang=tr`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Kategori özellikleri yüklenemedi.");
        }

        const data: unknown = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Kategori özellikleri yanıtı geçersiz.");
        }

        if (!controller.signal.aborted) {
          setCategoryAttributes(data as CategoryAttribute[]);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setCategoryError(
            err instanceof Error
              ? err.message
              : "Kategori özellikleri yüklenemedi.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setCategoryLoading(false);
        }
      }
    }

    void loadCategoryAttributes();

    return () => controller.abort();
  }, [categoryId]);

  const authorizedFetch = async (
    path: string,
    options: RequestInit = {},
  ) => {
    const token = getToken();
    if (!token) throw new Error("Oturum bulunamadı. Lütfen yeniden giriş yapın.");

    return fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  };

  const downloadFile = async (path: string, fileName: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await authorizedFetch(path);
      if (!response.ok) throw new Error(await readApiError(response));
      saveBlob(await response.blob(), fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dosya indirilemedi.");
    } finally {
      setBusy(false);
    }
  };

  const loadRows = async (
    jobId: string,
    action: ImportAction | "ALL" = rowFilter,
    page = 1,
  ) => {
    const query = new URLSearchParams({
      page: String(page),
      limit: "50",
    });
    if (action !== "ALL") query.set("action", action);

    const response = await authorizedFetch(
      `/products/bulk-import/jobs/${jobId}/rows?${query.toString()}`,
    );
    if (!response.ok) throw new Error(await readApiError(response));
    const data = (await response.json()) as RowsResponse;
    setRows(data);
    return data;
  };

  const openHistoryJob = async (jobId: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await authorizedFetch(
        `/products/bulk-import/jobs/${encodeURIComponent(jobId)}`,
      );
      if (!response.ok) throw new Error(await readApiError(response));

      const savedJob = (await response.json()) as ImportJob;
      await loadRows(savedJob.id, "ALL", 1);
      setJob(savedJob);
      setRowFilter("ALL");
      setNotice("Geçmiş yükleme açıldı. Satırları ve işlem durumunu inceleyebilirsiniz.");
      requestAnimationFrame(() => {
        document.getElementById("import-job-result")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Geçmiş yükleme açılamadı.");
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = async () => {
    const isExcel = importSource === "EXCEL";
    const extension = isExcel ? ".xlsx" : ".xml";
    const sourceLabel = isExcel ? "Excel" : "XML";

    if (!selectedFile) {
      setError(`Önce bir ${sourceLabel} dosyası seçin.`);
      return;
    }
    if (!selectedFile.name.toLocaleLowerCase("tr-TR").endsWith(extension)) {
      setError(`Yalnızca ${extension} dosyaları kabul edilir.`);
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError(`${sourceLabel} dosyası en fazla 10 MB olabilir.`);
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setJob(null);
    setRows(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const endpoint = isExcel
        ? "/products/bulk-import/excel"
        : "/products/bulk-import/xml";

      const response = await authorizedFetch(endpoint, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error(await readApiError(response));

      const createdJob = (await response.json()) as ImportJob;
      setJob(createdJob);
      setRowFilter("ALL");
      await loadRows(createdJob.id, "ALL", 1);
      setNotice(
        "Ön kontrol tamamlandı. Aşağıdaki sonuçları inceleyin; onay vermeden ürünleriniz değiştirilmez.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `${sourceLabel} dosyası yüklenemedi.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const changeRowFilter = async (action: ImportAction | "ALL") => {
    if (!job) return;
    setBusy(true);
    setError("");
    setRowFilter(action);
    try {
      await loadRows(job.id, action, 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Satırlar yüklenemedi.");
    } finally {
      setBusy(false);
    }
  };

  const changePage = async (page: number) => {
    if (!job || !rows || page < 1 || page > rows.totalPages) return;
    setBusy(true);
    setError("");
    try {
      await loadRows(job.id, rowFilter, page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sayfa yüklenemedi.");
    } finally {
      setBusy(false);
    }
  };

  const confirmAndProcess = async () => {
    if (!job || (job.status !== "READY" && job.status !== "IMPORTING")) return;

    const changeCount = job.newRows + job.updateRows;
    const confirmed = window.confirm(
      `${changeCount} ürün satırı işlenecek. ` +
        `${job.errorRows} hatalı satır işleme alınmayacak. Devam etmek istiyor musunuz?`,
    );
    if (!confirmed) return;

    setProcessing(true);
    setError("");
    setNotice("");

    try {
      let currentJob = job;

      if (currentJob.status === "READY") {
        const confirmResponse = await authorizedFetch(
          `/products/bulk-import/jobs/${currentJob.id}/confirm`,
          { method: "POST" },
        );
        if (!confirmResponse.ok) {
          throw new Error(await readApiError(confirmResponse));
        }
        currentJob = (await confirmResponse.json()) as ImportJob;
        setJob(currentJob);
      }

      while (currentJob.status === "IMPORTING") {
        const response = await authorizedFetch(
          `/products/bulk-import/jobs/${currentJob.id}/process-next`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ batchSize: 100 }),
          },
        );
        if (!response.ok) throw new Error(await readApiError(response));

        currentJob = (await response.json()) as ImportJob;
        setJob(currentJob);

        if (currentJob.status === "COMPLETED") break;
        if (
          typeof currentJob.remainingRows === "number" &&
          currentJob.remainingRows <= 0
        ) {
          break;
        }
      }

      await loadRows(currentJob.id, rowFilter, 1);

      if (currentJob.status === "COMPLETED") {
        setNotice(
          currentJob.source === "STOCK_PRICE"
            ? `Toplu stok ve fiyat işlemi tamamlandı. ${currentJob.updateRows} güncellendi, ${currentJob.unchangedRows} değişmedi, ${currentJob.errorRows} hatalı.`
            : `İçe aktarma tamamlandı. ${currentJob.processedRows} satır başarıyla işlendi (değişiklik olmayanlar dahil), ${currentJob.errorRows} hatalı. Yeni ürünler ve içerik revizyonları yönetici onayına tabidir; işlem tamamlanması satışa açıldıkları anlamına gelmez.`,
        );
      } else {
        setNotice("İşlem durumu güncellendi.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Toplu ürün işlemi tamamlanamadı.",
      );
    } finally {
      setProcessing(false);
    }
  };

  const resetImport = () => {
    if (processing) return;
    setSelectedFile(null);
    setJob(null);
    setRows(null);
    setRowFilter("ALL");
    setError("");
    setNotice("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const progress =
    job?.status === "COMPLETED"
      ? 100
      : job && job.totalRows > 0
        ? Math.min(100, Math.round((job.processedRows / job.totalRows) * 100))
        : 0;

  return (
    <SellerLayout title="Toplu Ürün Yönetimi">
      <main style={pageStyle}>
        <div style={topRowStyle}>
          <div>
            <a href="/seller/products" style={backLinkStyle}>
              ← Ürünlerime Dön
            </a>
            <h1 style={titleStyle}>Toplu Ürün Yönetimi</h1>
            <p style={subtitleStyle}>
              Excel veya XML dosyanızdaki ürünleri tek akışta ön kontrolden geçirin,
              hataları görün ve yalnızca onayınızdan sonra ürünlerinizi ekleyin veya
              güncelleyin.
            </p>
          </div>
        </div>

        <section style={guideStyle}>
          <div style={stepStyle}><b>1</b><span>Excel veya XML kaynağını seç.</span></div>
          <div style={stepStyle}><b>2</b><span>Dosyanı yükle ve güvenli ön kontrolden geçir.</span></div>
          <div style={stepStyle}><b>3</b><span>Yeni, güncellenecek ve hatalı satırları incele.</span></div>
          <div style={stepStyle}><b>4</b><span>Onay ver; ürünler kontrollü gruplar halinde işlensin.</span></div>
        </section>

        <SellerTrendyolConnectionForm
          apiUrl={API_URL}
          getToken={getToken}
          onPreviewCreated={openHistoryJob}
          categories={categories}
        />
        <SellerN11ConnectionForm
          apiUrl={API_URL}
          getToken={getToken}
          onPreviewCreated={openHistoryJob}
          categories={categories}
        />
        <SellerXmlFeedManager />
        <SellerStockPriceForm apiUrl={API_URL} getToken={getToken} onPreviewCreated={openHistoryJob} />
        <SellerImportHistory
          onOpen={openHistoryJob}
          onDownloadErrors={(jobId) =>
            downloadFile(
              `/products/bulk-import/jobs/${encodeURIComponent(jobId)}/errors.xlsx`,
              `urun-import-hatalari-${jobId}.xlsx`,
            )
          }
        />

        <section style={panelStyle}>
          <h2 style={sectionTitleStyle}>Kategori Özellikleri Rehberi</h2>
          <p style={sectionTextStyle}>
            Excel veya XML dosyanızı hazırlarken geçerli özellik ve seçenek
            kodlarını kontrol edin. Buradaki seçim dosyanızı değiştirmez.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
            <select
              aria-label="Ana kategori"
              value={mainCategoryId}
              onChange={(event) => {
                setMainCategoryId(event.target.value);
                setSubCategoryId("");
                setCategoryId("");
                setCategoryAttributes([]);
                setCategoryError("");
              }}
              style={{ flex: "1 1 220px", minWidth: 0, padding: 10 }}
            >
              <option value="">Ana kategori seçin</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Alt kategori"
              value={subCategoryId}
              onChange={(event) => {
                const selectedId = event.target.value;
                setSubCategoryId(selectedId);
                setCategoryId(selectedId);
                setCategoryAttributes([]);
                setCategoryError("");
              }}
              disabled={!mainCategoryId}
              style={{ flex: "1 1 220px", minWidth: 0, padding: 10 }}
            >
              <option value="">Alt kategori seçin</option>
              {(categories.find((item) => item.id === mainCategoryId)?.children || []).map(
                (category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ),
              )}
            </select>

            <select
              aria-label="Üçüncü seviye kategori"
              value={
                categoryId !== subCategoryId ? categoryId : ""
              }
              onChange={(event) => {
                setCategoryId(event.target.value || subCategoryId);
                  setCategoryAttributes([]);
                  setCategoryError("");
              }}
              disabled={
                !subCategoryId ||
                !(categories
                  .find((item) => item.id === mainCategoryId)
                  ?.children?.find((item) => item.id === subCategoryId)
                  ?.children?.length)
              }
              style={{ flex: "1 1 220px", minWidth: 0, padding: 10 }}
            >
              <option value="">Üçüncü seviye (varsa)</option>
              {(categories
                .find((item) => item.id === mainCategoryId)
                ?.children?.find((item) => item.id === subCategoryId)
                ?.children || []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
          </div>

          {categoryLoading && <p>Özellikler yükleniyor...</p>}
          {categoryError && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {categoryError}
            </p>
          )}

          {categoryId && !categoryLoading && !categoryError && (
            categoryAttributes.length === 0 ? (
              <p>Bu kategori için aktif özellik bulunmuyor.</p>
            ) : (
              <div style={{ overflowX: "auto", marginTop: 16 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                  <thead>
                    <tr>
                      {["Özellik", "Dosya Özellik Kodu", "Tür", "Zorunlu", "Seçenek Kodları"].map(
                        (heading) => (
                          <th key={heading} style={{ padding: 10, borderBottom: "1px solid #cbd5e1" }}>
                            {heading}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {categoryAttributes.map((attribute) => (
                      <tr key={attribute.id}>
                        <td style={{ padding: 10 }}>{attribute.name}</td>
                        <td style={{ padding: 10 }}><code>{attribute.code}</code></td>
                        <td style={{ padding: 10 }}>{attribute.type}</td>
                        <td style={{ padding: 10 }}>{attribute.isRequired ? "Evet" : "Hayır"}</td>
                        <td style={{ padding: 10 }}>
                          {attribute.options?.length
                            ? attribute.options.map((option) => (
                                <div key={option.id}>
                                  {option.name}: <code>{option.code}</code>
                                </div>
                              ))
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>

        <section style={panelStyle}>
          <div style={sourceTabsStyle}>
            {(["EXCEL", "XML"] as const).map((source) => (
              <button
                key={source}
                type="button"
                disabled={busy || processing}
                onClick={() => {
                  if (source === importSource) return;
                  setImportSource(source);
                  setSelectedFile(null);
                  setJob(null);
                  setRows(null);
                  setRowFilter("ALL");
                  setError("");
                  setNotice("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                style={{
                  ...sourceTabStyle,
                  ...(importSource === source ? activeSourceTabStyle : {}),
                }}
              >
                {source === "EXCEL" ? "Excel (.xlsx)" : "XML (.xml)"}
              </button>
            ))}
          </div>

          <div style={panelHeaderStyle}>
            <div>
              <h2 style={sectionTitleStyle}>
                {importSource === "EXCEL" ? "Excel Dosyası" : "XML Dosyası"}
              </h2>
              <p style={sectionTextStyle}>
                {importSource === "EXCEL"
                  ? "Şablonu kullanabilir veya mevcut ürünlerinizi Excel'e aktarabilirsiniz. Ürün ID alanını değiştirmeyin."
                  : "XML dosyanız güvenli ön kontrolden geçirilir. products > product yapısı kullanılır. Varyantlar variants > variant, kategori özellikleri attributes > attribute altında gönderilebilir; ürünler onayınız olmadan kaydedilmez."}
                {" "}Görsel adresleri HTTPS olmalı; birden fazla görseli | işaretiyle ayırabilirsiniz.
              </p>
              {importSource === "XML" && (
                <button
                  type="button"
                  disabled={busy || processing}
                  onClick={() =>
                    saveBlob(
                      new Blob([XML_SAMPLE], {
                        type: "application/xml;charset=utf-8",
                      }),
                      "nex-ornek-urunler.xml"
                    )
                  }
                  style={{
                    marginTop: 12,
                    padding: "11px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: "#0d9488",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Örnek XML İndir
                </button>
              )}
            </div>

            {importSource === "EXCEL" && (
              <div style={buttonGroupStyle}>
                <button
                  type="button"
                  disabled={busy || processing}
                  onClick={() =>
                    downloadFile(
                      "/products/bulk-import/template",
                      "nex-tedarik-pazari-urun-sablonu.xlsx",
                    )
                  }
                  style={secondaryButtonStyle}
                >
                  Boş Şablonu İndir
                </button>
                <button
                  type="button"
                  disabled={busy || processing}
                  onClick={() =>
                    downloadFile(
                      "/products/bulk-import/export",
                      "nex-tedarik-pazari-urunler.xlsx",
                    )
                  }
                  style={secondaryButtonStyle}
                >
                  Mevcut Ürünleri Excel'e Aktar
                </button>
              </div>
            )}
          </div>

          {importSource === "XML" && (
            <details
              style={{
                marginBottom: 18,
                border: "1px solid #cbd5e1",
                borderRadius: 12,
                padding: 16,
                background: "#f8fafc",
              }}
            >
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                XML formatı ve varyant/özellik örneğini göster
              </summary>

              <p style={{ ...sectionTextStyle, marginTop: 14 }}>
                Her ürün <code>product</code> düğümünde yer alır. Ürün SKU alanı
                zorunludur. Varyant kullanıyorsanız her varyanta benzersiz SKU
                vermeniz önerilir. Kategori özelliklerinde aşağıdaki rehberde
                gösterilen özellik kodlarını kullanın.
              </p>

              <pre
                style={{
                  overflowX: "auto",
                  marginTop: 14,
                  padding: 14,
                  borderRadius: 10,
                  background: "#0f172a",
                  color: "#e2e8f0",
                  fontSize: 12,
                  lineHeight: 1.55,
                  whiteSpace: "pre",
                }}
              >{`<products>
  <product>
    <sku>URUN-001</sku>
    <title>Örnek Ürün</title>
    <categoryPath>Temizlik ve Hijyen > Hijyen Sarf Malzemeleri > Islak Mendiller</categoryPath>
    <unitType>Adet</unitType>
    <basePrice>90</basePrice>
    <vatRate>20</vatRate>
    <moq>10</moq>
    <quantityStep>10</quantityStep>
    <stockQuantity>100</stockQuantity>
    <imageUrls>https://ornek.com/urun.jpg</imageUrls>

    <variants>
      <variant>
        <name>80 Yaprak</name>
        <sku>URUN-001-80</sku>
        <manufacturerCode>MODEL-80</manufacturerCode>
        <price>95</price>
        <stockQuantity>25</stockQuantity>
        <isActive>true</isActive>
        <sortOrder>0</sortOrder>
      </variant>
    </variants>

    <attributes>
      <attribute>
        <attributeCode>OZELLIK_KODU</attributeCode>
        <value>DEGER</value>
      </attribute>
    </attributes>
  </product>
</products>`}</pre>

              <p style={{ ...sectionTextStyle, marginTop: 12 }}>
                Çok seçimli özelliklerde birden fazla seçenek kodunu{" "}
                <code>|</code> ile ayırabilirsiniz. Görsel adresleri yalnızca
                HTTPS olmalıdır. Tek dosyada en fazla 10.000 ürün işlenir.
              </p>
            </details>
          )}

          <div style={uploadBoxStyle}>
            <input
              ref={fileInputRef}
              type="file"
              accept={
                importSource === "EXCEL"
                  ? ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  : ".xml,application/xml,text/xml"
              }
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                setSelectedFile(file);
                setError("");
                setNotice("");
              }}
              disabled={busy || processing}
              style={fileInputStyle}
            />

            <div style={fileMetaStyle}>
              {selectedFile ? (
                <>
                  <strong>{selectedFile.name}</strong>
                  <span>{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
                </>
              ) : (
                <span>
                  En fazla 10 MB, yalnızca{" "}
                  {importSource === "EXCEL" ? ".xlsx" : ".xml"}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={uploadFile}
              disabled={!selectedFile || busy || processing}
              style={primaryButtonStyle}
            >
              {busy && !job
                ? "Ön Kontrol Yapılıyor..."
                : `${importSource === "EXCEL" ? "Excel" : "XML"}'i Ön Kontrole Gönder`}
            </button>
          </div>
        </section>

        {error && <div style={errorStyle}>{error}</div>}
        {notice && <div style={successStyle}>{notice}</div>}

        {job && (
          <>
            <div
              role="note"
              style={{
                padding: 16,
                marginBottom: 18,
                border: "1px solid #99f6e4",
                borderRadius: 12,
                background: "#f0fdfa",
                color: "#115e59",
                lineHeight: 1.6,
              }}
            >
              <strong>Ürün yayınlama ve onay bilgisi</strong>
              <div>
                Yeni ürünler yönetici onayından sonra satışa açılır.
                Onaylı ürünlerde açıklama, başlık ve diğer içerik
                değişiklikleri yönetici incelemesine gönderilir.
                Yalnızca fiyat ve stok güncellemeleri doğrudan uygulanabilir.
                Dosyanın başarıyla işlenmesi, bütün ürünlerin yayınlandığı
                anlamına gelmez.
              </div>
            </div>
            <section id="import-job-result" style={panelStyle}>
              <div style={panelHeaderStyle}>
                <div>
                  <h2 style={sectionTitleStyle}>Ön Kontrol Sonucu</h2>
                  <p style={sectionTextStyle}>
                    {job.originalFileName || `${job.source} dosyası`} · Kaynak:{" "}<strong>{job.source === "STOCK_PRICE" ? "Toplu stok ve fiyat" : job.source}</strong> · Durum:{" "}
                    <strong>{job.status}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetImport}
                  disabled={processing}
                  style={ghostButtonStyle}
                >
                  Yeni Dosya Seç
                </button>
              </div>

              <div style={statsGridStyle}>
                <Stat label="Toplam Satır" value={job.totalRows} />
                <Stat label="Yeni Ürün" value={job.newRows} />
                <Stat label="Güncellenecek" value={job.updateRows} />
                <Stat label="Değişiklik Yok" value={job.unchangedRows} />
                <Stat label="Hatalı" value={job.errorRows} />
                <Stat label="Başarıyla İşlenen (Değişmeyenler Dahil)" value={job.processedRows} />
              </div>

              {(job.status === "IMPORTING" || job.status === "COMPLETED") && (
                <div style={progressWrapStyle}>
                  <div style={progressLabelStyle}>
                    <span>İşlem ilerlemesi</span>
                    <strong>%{progress}</strong>
                  </div>
                  <div style={progressTrackStyle}>
                    <div style={{ ...progressBarStyle, width: `${progress}%` }} />
                  </div>
                </div>
              )}

              <div style={decisionRowStyle}>
                <div style={decisionTextStyle}>
                  {job.errorRows > 0 ? (
                    <span>
                      {job.errorRows} hatalı satır ürünlere uygulanmayacak. Hata
                      dosyasını indirip düzelterek daha sonra tekrar yükleyebilirsiniz.
                    </span>
                  ) : (
                    <span>Tüm satırlar ön kontrolden geçti.</span>
                  )}
                </div>
                <div style={buttonGroupStyle}>
                  {job.errorRows > 0 && (
                    <button
                      type="button"
                      disabled={busy || processing}
                      onClick={() =>
                        downloadFile(
                          `/products/bulk-import/jobs/${job.id}/errors.xlsx`,
                          `urun-import-hatalari-${job.id}.xlsx`,
                        )
                      }
                      style={dangerOutlineButtonStyle}
                    >
                      Hatalı Satırları İndir
                    </button>
                  )}
                  {(job.status === "READY" || job.status === "IMPORTING") && (
                    <button
                      type="button"
                      onClick={confirmAndProcess}
                      disabled={busy || processing}
                      style={primaryButtonStyle}
                    >
                      {processing
                        ? "Ürünler İşleniyor..."
                        : "Onayla ve Ürünleri İşle"}
                    </button>
                  )}
                </div>
              </div>
            </section>

            <section style={panelStyle}>
              <div style={panelHeaderStyle}>
                <div>
                  <h2 style={sectionTitleStyle}>Satır Önizleme</h2>
                  <p style={sectionTextStyle}>
                    Aktarım satırlarını işlem türüne göre inceleyin.
                  </p>
                </div>
              </div>

              <div style={filtersStyle}>
                {(["ALL", "NEW", "UPDATE", "UNCHANGED", "ERROR"] as const).map(
                  (action) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() => changeRowFilter(action)}
                      disabled={busy || processing}
                      style={{
                        ...filterButtonStyle,
                        ...(rowFilter === action ? activeFilterButtonStyle : {}),
                      }}
                    >
                      {action === "ALL" ? "Tümü" : actionLabels[action]}
                    </button>
                  ),
                )}
              </div>

              {rows && rows.rows.length > 0 ? (
                <>
                  <div style={tableWrapStyle}>
                    <table style={tableStyle}>
                      <thead>
                        <tr>
                          <th style={thStyle}>Satır</th>
                          <th style={thStyle}>SKU</th>
                          <th style={thStyle}>Ürün</th>
                          {job?.source === "STOCK_PRICE" ? (
                            <>
                              <th style={thStyle}>Toplam stok (önce → sonra)</th>
                              <th style={thStyle}>Siparişlere ayrılan</th>
                              <th style={thStyle}>Fiyat (önce → sonra)</th>
                            </>
                          ) : (
                            <>
                              <th style={thStyle}>Kategori</th>
                              <th style={thStyle}>Fiyat</th>
                              <th style={thStyle}>MOQ / Artış</th>
                            </>
                          )}
                          <th style={thStyle}>Durum</th>
                          <th style={thStyle}>Hata</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.rows.map((row) => {
                          const normalized = row.normalized || {};
                          const errorText = Array.isArray(row.errors)
                            ? row.errors.map(String).join(" · ") || "—"
                            : row.errors
                              ? String(row.errors)
                              : "—";
                          return (
                            <tr key={row.id}>
                              <td style={tdStyle}>{row.rowNumber}</td>
                              <td style={tdStyle}>{row.sku || normalized.sku || "—"}</td>
                              <td style={tdStyle}>
                                {normalized.title || "—"}
                                {job?.source === "STOCK_PRICE" && normalized.variantName
                                  ? ` / ${normalized.variantName}` : ""}
                              </td>
                              {job?.source === "STOCK_PRICE" ? (
                                <>
                                  <td style={tdStyle}>
                                    {normalized.stock
                                      ? `${normalized.stock.before ?? "Belirtilmemiş"} → ${normalized.stock.after}`
                                      : "Değişmeyecek"}
                                  </td>
                                  <td style={tdStyle}>{normalized.stock?.reserved ?? "—"}</td>
                                  <td style={tdStyle}>
                                    {normalized.price
                                      ? `${normalized.price.before ?? "Belirtilmemiş"} → ${normalized.price.after} TL`
                                      : "Değişmeyecek"}
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td style={tdStyle}>{normalized.categoryPath || "—"}</td>
                                  <td style={tdStyle}>{normalized.basePrice ?? "—"}</td>
                                  <td style={tdStyle}>
                                    {normalized.moq ?? "—"} /{" "}
                                    {normalized.quantityStep ?? "—"}
                                  </td>
                                </>
                              )}
                              <td style={tdStyle}>
                                <span style={actionBadgeStyle(row.action)}>
                                  {actionLabels[row.action]}
                                </span>
                              </td>
                              <td style={tdStyle}>{errorText}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div style={paginationStyle}>
                    <button
                      type="button"
                      disabled={busy || rows.page <= 1}
                      onClick={() => changePage(rows.page - 1)}
                      style={ghostButtonStyle}
                    >
                      Önceki
                    </button>
                    <span>
                      Sayfa {rows.page} / {Math.max(rows.totalPages, 1)} · {rows.total} satır
                    </span>
                    <button
                      type="button"
                      disabled={busy || rows.page >= rows.totalPages}
                      onClick={() => changePage(rows.page + 1)}
                      style={ghostButtonStyle}
                    >
                      Sonraki
                    </button>
                  </div>
                </>
              ) : (
                <div style={emptyStyle}>Bu filtrede gösterilecek satır yok.</div>
              )}
            </section>
          </>
        )}
      </main>
    </SellerLayout>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={statStyle}>
      <span style={statLabelStyle}>{label}</span>
      <strong style={statValueStyle}>{value.toLocaleString("tr-TR")}</strong>
    </div>
  );
}

function actionBadgeStyle(action: ImportAction): CSSProperties {
  const variants: Record<ImportAction, CSSProperties> = {
    NEW: { background: "#dcfce7", color: "#166534" },
    UPDATE: { background: "#dbeafe", color: "#1e40af" },
    UNCHANGED: { background: "#f1f5f9", color: "#475569" },
    ERROR: { background: "#fee2e2", color: "#991b1b" },
  };
  return {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: "nowrap",
    ...variants[action],
  };
}

const pageStyle: CSSProperties = { maxWidth: 1380, margin: "0 auto", padding: "24px" };
const topRowStyle: CSSProperties = { marginBottom: 20 };
const backLinkStyle: CSSProperties = { color: "#0f766e", fontWeight: 800, textDecoration: "none", fontSize: 14 };
const titleStyle: CSSProperties = { margin: "12px 0 8px", color: "#0f172a", fontSize: 30, lineHeight: 1.15 };
const subtitleStyle: CSSProperties = { margin: 0, color: "#64748b", maxWidth: 850, lineHeight: 1.6 };
const guideStyle: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 18 };
const stepStyle: CSSProperties = { display: "flex", gap: 10, alignItems: "flex-start", padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, color: "#334155", lineHeight: 1.45 };
const panelStyle: CSSProperties = { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 20, marginBottom: 18, boxShadow: "0 8px 28px rgba(15,23,42,.05)" };
const panelHeaderStyle: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" };
const sourceTabsStyle: CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18, paddingBottom: 18, borderBottom: "1px solid #e2e8f0" };
const sourceTabStyle: CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 10, padding: "10px 16px", background: "#fff", color: "#475569", fontWeight: 800, cursor: "pointer" };
const activeSourceTabStyle: CSSProperties = { background: "#0f172a", borderColor: "#0f172a", color: "#fff" };
const sectionTitleStyle: CSSProperties = { margin: "0 0 6px", color: "#0f172a", fontSize: 20 };
const sectionTextStyle: CSSProperties = { margin: 0, color: "#64748b", lineHeight: 1.55, maxWidth: 760 };
const buttonGroupStyle: CSSProperties = { display: "flex", gap: 10, flexWrap: "wrap" };
const primaryButtonStyle: CSSProperties = { border: 0, borderRadius: 10, padding: "11px 16px", background: "#0f766e", color: "#fff", fontWeight: 800, cursor: "pointer" };
const secondaryButtonStyle: CSSProperties = { border: "1px solid #0f766e", borderRadius: 10, padding: "10px 14px", background: "#fff", color: "#0f766e", fontWeight: 800, cursor: "pointer" };
const ghostButtonStyle: CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 10, padding: "9px 13px", background: "#fff", color: "#334155", fontWeight: 750, cursor: "pointer" };
const dangerOutlineButtonStyle: CSSProperties = { border: "1px solid #dc2626", borderRadius: 10, padding: "10px 14px", background: "#fff", color: "#b91c1c", fontWeight: 800, cursor: "pointer" };
const uploadBoxStyle: CSSProperties = { marginTop: 18, padding: 18, border: "1px dashed #94a3b8", borderRadius: 14, background: "#f8fafc", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" };
const fileInputStyle: CSSProperties = { maxWidth: "100%" };
const fileMetaStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: 3, color: "#475569", flex: "1 1 220px", fontSize: 13 };
const errorStyle: CSSProperties = { marginBottom: 18, padding: 14, borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontWeight: 700 };
const successStyle: CSSProperties = { marginBottom: 18, padding: 14, borderRadius: 12, background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#065f46", fontWeight: 700 };
const statsGridStyle: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 12, marginTop: 18 };
const statStyle: CSSProperties = { padding: 14, borderRadius: 12, background: "#f8fafc", border: "1px solid #e2e8f0" };
const statLabelStyle: CSSProperties = { display: "block", color: "#64748b", fontSize: 12, fontWeight: 700, marginBottom: 6 };
const statValueStyle: CSSProperties = { color: "#0f172a", fontSize: 24 };
const progressWrapStyle: CSSProperties = { marginTop: 18 };
const progressLabelStyle: CSSProperties = { display: "flex", justifyContent: "space-between", color: "#334155", fontSize: 13, marginBottom: 7 };
const progressTrackStyle: CSSProperties = { height: 9, borderRadius: 999, background: "#e2e8f0", overflow: "hidden" };
const progressBarStyle: CSSProperties = { height: "100%", background: "#0f766e", borderRadius: 999, transition: "width .2s ease" };
const decisionRowStyle: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginTop: 18, paddingTop: 18, borderTop: "1px solid #e2e8f0" };
const decisionTextStyle: CSSProperties = { color: "#475569", flex: "1 1 360px", lineHeight: 1.5 };
const filtersStyle: CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap", margin: "18px 0 14px" };
const filterButtonStyle: CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 999, padding: "8px 12px", background: "#fff", color: "#475569", fontWeight: 750, cursor: "pointer" };
const activeFilterButtonStyle: CSSProperties = { background: "#0f172a", borderColor: "#0f172a", color: "#fff" };
const tableWrapStyle: CSSProperties = { overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 };
const tableStyle: CSSProperties = { width: "100%", borderCollapse: "collapse", minWidth: 920 };
const thStyle: CSSProperties = { padding: "11px 12px", textAlign: "left", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#475569", fontSize: 12, whiteSpace: "nowrap" };
const tdStyle: CSSProperties = { padding: "11px 12px", borderBottom: "1px solid #f1f5f9", color: "#334155", fontSize: 13, verticalAlign: "top" };
const paginationStyle: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 14, color: "#64748b", fontSize: 13 };
const emptyStyle: CSSProperties = { padding: 24, textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: 12 };
