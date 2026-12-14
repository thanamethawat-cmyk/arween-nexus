import { describe, expect, it } from "vitest";
import { extractJsonObject } from "../lib/extract/json";
import { invoiceNumberKey, parseStrictInvoice } from "../lib/extract/strict";

const invoice = {
  supplier_legal_name: "Harbor Supplies Co., Ltd.",
  supplier_tax_id: "0105560000001",
  supplier_country_code: "TH",
  invoice_number: "INV-1044",
  issue_date: "2026-10-01",
  due_date: "2026-10-15",
  currency: "THB",
  vat_rate_bps: 700,
  subtotal_minor: "3500000",
  vat_minor: "245000",
  total_minor: "3745000",
  extraction_confidence_bps: 9600,
  lines: [
    { line_no: 1, description: "Cartons", quantity_millis: "100000", unit_price_minor: "25000", line_total_minor: "2500000" },
  ],
};

describe("model JSON extraction", () => {
  it("strips think tags and markdown fences and keeps the invoice object", () => {
    const wrapped = `<think>{"total_minor":"1"}</think>\n\`\`\`json\n${JSON.stringify(invoice)}\n\`\`\``;
    const parsed = parseStrictInvoice(JSON.stringify(extractJsonObject(wrapped)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.invoice.totalMinor).toBe(3745000n);
  });

  it("reads JSON after an unclosed think tag without using the thought's amount", () => {
    const text = `<think>The total might be 999\n${JSON.stringify(invoice)}`;
    const parsed = parseStrictInvoice(JSON.stringify(extractJsonObject(text)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.invoice.invoiceNumber).toBe("INV-1044");
  });

  it("treats JSON-number and prefix-stripped invoice numbers as the same Harbor bill", () => {
    const numeric = { ...invoice, invoice_number: 1044 };
    const stripped = { ...invoice, invoice_number: "1044" };
    const parsedNumeric = parseStrictInvoice(JSON.stringify(numeric));
    const parsedStripped = parseStrictInvoice(JSON.stringify(stripped));
    expect(parsedNumeric.ok).toBe(true);
    expect(parsedStripped.ok).toBe(true);
    if (parsedNumeric.ok) expect(parsedNumeric.invoice.invoiceNumber).toBe("1044");
    if (parsedStripped.ok) expect(parsedStripped.invoice.invoiceNumber).toBe("1044");
    expect(invoiceNumberKey("INV-1044")).toBe("1044");
    expect(invoiceNumberKey("1044")).toBe("1044");
    expect(invoiceNumberKey(String(1044))).toBe("1044");
    expect(invoiceNumberKey("inv-1044")).toBe("1044");
    expect(invoiceNumberKey("INV-1045")).not.toBe(invoiceNumberKey("INV-1044"));
  });

  it("does not invent an amount when the object is missing money fields", () => {
    const thin = extractJsonObject('{"invoice_number":"INV-1","supplier_legal_name":"A"}');
    const parsed = parseStrictInvoice(JSON.stringify(thin));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toBe("missing_fields");
  });
});
