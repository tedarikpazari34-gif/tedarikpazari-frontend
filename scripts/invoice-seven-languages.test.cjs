const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function getInvoiceObjects(filename) {
  const file = path.join(root, filename);
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const found = [];

  function visit(node) {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.text === "invoice" &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      found.push(node.initializer);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return found;
}

function valuesOf(object) {
  const values = new Map();

  for (const property of object.properties) {
    assert.ok(ts.isPropertyAssignment(property));
    const name = property.name.text;
    assert.ok(name);
    assert.equal(values.has(name), false, "Duplicate key: " + name);
    assert.ok(ts.isStringLiteral(property.initializer), name);
    const value = property.initializer.text;
    assert.ok(value.trim().length > 0, name);
    values.set(name, value);
  }

  return values;
}

const index = getInvoiceObjects("src/i18n/index.ts");
assert.equal(index.length, 2, "TR and EN invoice blocks required");

const reference = valuesOf(index[0]);

test("Turkish has 45 invoice keys and correct approval text", () => {
  assert.equal(reference.size, 45);
  assert.equal(reference.get("approvedMessage"), "Belge onaylandı.");
});

const usedKeys = new Set();

const components = [
  "src/components/InvoiceUploadForm.tsx",
  "src/components/InvoiceList.tsx",
  "src/components/AdminInvoiceManager.tsx",
  "src/pages/SellerOrdersPage.tsx",
  "src/components/DisputeList.tsx",
  "src/components/SellerDisputesPanel.tsx",
];

for (const filename of components) {
  const content = fs.readFileSync(path.join(root, filename), "utf8");

  for (const match of content.matchAll(/t\(["']invoice\.([A-Za-z0-9_]+)["']/g)) {
    usedKeys.add(match[1]);
  }
}

const languages = [
  ["TR", "src/i18n/index.ts", 0],
  ["EN", "src/i18n/index.ts", 1],
  ["AR", "src/i18n/locales/ar.ts", 0],
  ["DE", "src/i18n/locales/de.ts", 0],
  ["KA", "src/i18n/locales/ka.ts", 0],
  ["RU", "src/i18n/locales/ru.ts", 0],
  ["UZ", "src/i18n/locales/uz.ts", 0],
];

for (const [language, file, position] of languages) {
  test(language + " has complete invoice translations", () => {
    const objects = getInvoiceObjects(file);
    const expectedCount = file.includes("index.ts") ? 2 : 1;
    assert.equal(objects.length, expectedCount);

    const values = valuesOf(objects[position]);

    assert.deepEqual(
      [...values.keys()].sort(),
      [...reference.keys()].sort(),
    );

    for (const key of usedKeys) {
      assert.ok(values.has(key), language + ": invoice." + key);
    }
  });
}
