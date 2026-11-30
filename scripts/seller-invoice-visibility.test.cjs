const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(
  path.join(__dirname, "../src/pages/SellerOrdersPage.tsx"),
  "utf8",
);

test("fatura yazma kilidi merkezi API iznini kullanir", () => {
  assert.match(
    source,
    /!hasActiveSale && invoiceApi\.canWrite\?\.\(\) === true/,
  );
});

test("kapali durumda bos siparis basligi olusturulmaz", () => {
  assert.match(
    source,
    /if \(!canUploadSale && !showRejectedReason\) return null;/,
  );
});

test("reddedilmis fatura gerekceleri okunabilir kalir", () => {
  assert.match(source, /Boolean\(rejectedSale\?\.reviewNote\)/);
  assert.match(source, /\{showRejectedReason && \(/);
});

test("yukleme formu yalnizca izin verildiginde gorunur", () => {
  assert.match(source, /\{canUploadSale && \(/);
  assert.match(source, /<InvoiceUploadForm/);
});

test("fatura gecmisi korunur", () => {
  assert.match(source, /<InvoiceList role="SELLER"/);
});
