const SPREADSHEET_ID = "176wjlrsGNQHq5SXArudYXVgPst79TY8noirRevfXqYA";
const GATEWAY = "https://connector-gateway.lovable.dev/google_sheets/v4";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** How long a snapshot is considered current (served without hitting Sheets). */
const FRESH_CACHE_MS = 30 * 1000;
/** How long a snapshot may still be served while a refresh runs / fails. */
const STALE_CACHE_MS = 60 * 60 * 1000;
const MAX_SHEET_ROWS = 500;
const MAX_RETRIES = 3;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export interface DrugItem {
  name: string;
  form: string;
  strength: string;
  spec: string;
}

export interface DocMeta {
  hospitalName: string;
  hospitalSub: string;
  contactLine: string;
  reportDate: string;
  version: string;
  chair: { name: string; role: string };
  committee: Array<{ name: string; role: string }>;
}

export interface PurchaseOrderDocument {
  poNumber: string;
  items: DrugItem[];
  meta: DocMeta;
}

interface Workbook {
  poRows: string[][];
  metaRows: string[][] | undefined;
}

class SheetsError extends Error {
  status: number;

  constructor(status: number, body: string) {
    super(`Sheets API ${status}: ${body}`);
    this.name = "SheetsError";
    this.status = status;
  }
}

/* ---------------- Sheets HTTP ---------------- */

async function sheetsFetch(path: string): Promise<any> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!lovableKey || !connKey) {
    throw new Error("Google Sheets connector is not configured.");
  }

  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(`${GATEWAY}${path}`, {
        headers: {
          Authorization: `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": connKey,
        },
      });

      if (res.ok) return res.json();

      const body = await res.text();
      const err = new SheetsError(res.status, body);
      if (res.status === 429 || res.status >= 500) {
        lastErr = err;
        const retryAfter = Number(res.headers.get("retry-after"));
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : Math.min(800 * Math.pow(2, attempt), 6000);
        if (attempt < MAX_RETRIES) {
          await sleep(delay);
          continue;
        }
      }
      throw err;
    } catch (e) {
      if (e instanceof SheetsError) throw e;
      lastErr = e;
      if (attempt < MAX_RETRIES) {
        await sleep(Math.min(800 * Math.pow(2, attempt), 6000));
        continue;
      }
      throw e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Sheets fetch failed");
}

/* -------- One shared workbook snapshot for the whole app -------- */

let workbookCache: { value: Workbook; updatedAt: number } | null = null;
let workbookInFlight: Promise<Workbook> | null = null;

async function readWorkbook(): Promise<Workbook> {
  const poRange = `PO!A2:F${MAX_SHEET_ROWS + 1}`;
  const params = new URLSearchParams();
  params.append("ranges", poRange);
  params.append("ranges", "META!A1:B50");

  let res: any;
  try {
    res = await sheetsFetch(`/spreadsheets/${SPREADSHEET_ID}/values:batchGet?${params.toString()}`);
  } catch (error) {
    if (error instanceof SheetsError && error.status === 400) {
      res = await sheetsFetch(
        `/spreadsheets/${SPREADSHEET_ID}/values:batchGet?ranges=${encodeURIComponent(poRange)}`,
      );
    } else {
      throw error;
    }
  }

  const ranges = res?.valueRanges ?? [];
  const workbook: Workbook = {
    poRows: ranges[0]?.values ?? [],
    metaRows: ranges[1]?.values,
  };
  workbookCache = { value: workbook, updatedAt: Date.now() };
  return workbook;
}

/**
 * Returns the workbook, refreshing from Google Sheets whenever the snapshot is
 * older than FRESH_CACHE_MS. Concurrent callers share a single API request, so
 * the PO list and every document view cost at most one read per window.
 */
async function getWorkbook(force = false): Promise<Workbook | null> {
  const now = Date.now();
  const cached = workbookCache;
  if (!force && cached && now - cached.updatedAt < FRESH_CACHE_MS) return cached.value;

  if (!workbookInFlight) {
    workbookInFlight = readWorkbook().finally(() => {
      workbookInFlight = null;
    });
  }

  try {
    return await workbookInFlight;
  } catch (e) {
    console.error("readWorkbook failed", e);
    if (cached && now - cached.updatedAt < STALE_CACHE_MS) return cached.value;
    return null;
  }
}

function normalizePo(value: unknown): string {
  return String(value ?? "")
    .replace(/[\s\u00a0\u200b]/g, "")
    .trim();
}

/* ---------------- Public API ---------------- */

export async function fetchPurchaseOrderList(): Promise<string[]> {
  const workbook = await getWorkbook();
  if (!workbook) return readCachedPoNumbers();

  const seen = new Set<string>();
  const list: string[] = [];
  for (const row of workbook.poRows) {
    const raw = String(row?.[0] ?? "").trim();
    if (!raw) continue;
    const key = normalizePo(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(raw);
  }
  if (list.length === 0) return readCachedPoNumbers();
  return list;
}

export async function fetchPurchaseOrderDocument(
  poNumber: string,
  options: { force?: boolean } = {},
): Promise<PurchaseOrderDocument> {
  const cleanPo = String(poNumber ?? "").trim();
  const workbook = await getWorkbook(options.force);

  if (workbook) {
    const document = buildPurchaseOrderDocument(cleanPo, workbook.poRows, workbook.metaRows);
    if (document.items.length > 0) {
      void saveCachedDocument(document);
      return withFreshReportDate(document);
    }
    // No rows matched: the PO may have been removed from the sheet, but prefer
    // the last known good copy over showing an empty document.
    const persisted = await readCachedDocument(cleanPo);
    if (persisted && persisted.items.length > 0) return withFreshReportDate(persisted);
    return withFreshReportDate(document);
  }

  // Sheets unreachable: fall back to the saved copy in the database.
  const persisted = await readCachedDocument(cleanPo);
  if (persisted) return withFreshReportDate(persisted);
  return withFreshReportDate({ poNumber: cleanPo, items: [], meta: DEFAULT_META });
}

/* ---------- Persistent cache (Lovable Cloud) ---------- */

async function readCachedPoNumbers(): Promise<string[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("po_document_cache")
      .select("po_number")
      .order("last_accessed_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data ?? []).map((r: { po_number: string }) => r.po_number);
  } catch (e) {
    console.error("readCachedPoNumbers failed", e);
    return [];
  }
}

async function readCachedDocument(poNumber: string): Promise<PurchaseOrderDocument | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from("po_document_cache")
      .select("po_number, items, meta")
      .eq("po_number", poNumber)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      poNumber: data.po_number as string,
      items: (data.items as unknown as DrugItem[]) ?? [],
      meta: { ...DEFAULT_META, ...((data.meta as unknown as Partial<DocMeta>) ?? {}) },
    };
  } catch (e) {
    console.error("readCachedDocument failed", e);
    return null;
  }
}

async function saveCachedDocument(doc: PurchaseOrderDocument): Promise<void> {
  if (!doc.poNumber || doc.items.length === 0) return;
  try {
    const { data } = await supabaseAdmin
      .from("po_document_cache")
      .select("access_count")
      .eq("po_number", doc.poNumber)
      .maybeSingle();
    const nextCount = ((data?.access_count as number | undefined) ?? 0) + 1;
    const nowIso = new Date().toISOString();
    await supabaseAdmin.from("po_document_cache").upsert(
      {
        po_number: doc.poNumber,
        items: doc.items as unknown as never,
        meta: doc.meta as unknown as never,
        item_count: doc.items.length,
        access_count: nextCount,
        last_accessed_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "po_number" },
    );
  } catch (e) {
    console.error("saveCachedDocument failed", e);
  }
}

function withFreshReportDate(doc: PurchaseOrderDocument): PurchaseOrderDocument {
  return {
    ...doc,
    meta: { ...doc.meta, reportDate: thaiNow() },
  };
}

function buildPurchaseOrderDocument(
  poNumber: string,
  poRows: string[][],
  metaRows: string[][] | undefined,
): PurchaseOrderDocument {
  const target = normalizePo(poNumber);
  const items: DrugItem[] = [];
  for (const row of poRows) {
    if (!row || !row[0]) continue;
    if (normalizePo(row[0]) !== target) continue;
    const item: DrugItem = {
      name: String(row[2] ?? "").trim(),
      form: String(row[3] ?? "").trim(),
      strength: String(row[4] ?? "").trim(),
      spec: String(row[5] ?? "").trim(),
    };
    if (!item.name && !item.form && !item.strength && !item.spec) continue;
    items.push(item);
  }

  return {
    poNumber,
    items,
    meta: parseMetaRows(metaRows),
  };
}

function toThai(n: number): string {
  const d = "๐๑๒๓๔๕๖๗๘๙";
  return String(n).replace(/\d/g, (x) => d[Number(x)]);
}

function thaiNow(baseDate?: Date): string {
  const d = baseDate ?? new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("day");
  const month = get("month");
  const yearBE = String(Number(get("year")) + 543);
  const hour = get("hour");
  const minute = get("minute");
  return `วันที่ออกรายงาน ${toThai(Number(day))}-${toThai(Number(month))}-${toThai(Number(yearBE))} เวลา ${toThai(Number(hour))}:${minute.replace(/\d/g, (x) => "๐๑๒๓๔๕๖๗๘๙"[Number(x)])} น.`;
}

function parseMetaDate(input: string): string {
  const s = input.trim();
  if (!s) return thaiNow();
  const d = new Date(s);
  if (!isNaN(d.getTime())) return thaiNow(d);
  return thaiNow();
}

const DEFAULT_META: DocMeta = {
  hospitalName: "โรงพยาบาลสบปราบ",
  hospitalSub: "โรงพยาบาลสบปราบ จังหวัดลำปาง",
  contactLine:
    "กลุ่มงานเภสัชกรรมและคุ้มครองผู้บริโภค โรงพยาบาลสบปราบ จังหวัดลำปาง  โทร ๐๕๔ ๒๙๖๐๘๕  งานจัดซื้อ ต่อ ๑๑๒   งานคลังเวชภัณฑ์ยา ต่อ ๑๔๔",
  reportDate: thaiNow(),
  version: "Version :๒.๐.๖ Update",
  chair: { name: "(นางสาวณัฏฐณิชา  ลาดปาละ)", role: "ประธานกรรมการ" },
  committee: [
    { name: "(นางปริยากร  หล้าภู่)", role: "กรรมการ" },
    { name: "(นางรุ่งนภา  ถึงทุ่ง)", role: "กรรมการ" },
  ],
};

function parseMetaRows(rows: string[][] | undefined): DocMeta {
  if (!rows || rows.length === 0) return DEFAULT_META;

  const multi = new Map<string, string[]>();
  for (const r of rows) {
    if (!r || !r[0]) continue;
    const k = String(r[0]).trim();
    const v = String(r[1] ?? "").trim();
    if (!k || k.toLowerCase() === "key") continue;
    const list = multi.get(k) ?? [];
    list.push(v);
    multi.set(k, list);
  }

  const first = (k: string, d: string) => {
    const list = multi.get(k);
    const v = list && list[0];
    return v && v !== "-" ? v : d;
  };
  const wrapName = (n: string) => (n.startsWith("(") ? n : `(${n})`);

  const chairName = multi.get("ประธานกรรมการ")?.[0]?.trim();
  const committeeNames = (multi.get("กรรมการ") ?? []).filter(Boolean);
  const committee =
    committeeNames.length > 0
      ? committeeNames.map((n) => ({ name: wrapName(n), role: "กรรมการ" }))
      : DEFAULT_META.committee;

  const metaDateRaw = multi.get("วันที่ออกรายงาน")?.[0]?.trim();
  return {
    hospitalName: first("hospitalName", DEFAULT_META.hospitalName),
    hospitalSub: first("hospitalSub", DEFAULT_META.hospitalSub),
    contactLine: first("contactLine", DEFAULT_META.contactLine),
    reportDate: metaDateRaw && metaDateRaw !== "-" ? parseMetaDate(metaDateRaw) : thaiNow(),
    version: first("version", DEFAULT_META.version),
    chair: {
      name: chairName ? wrapName(chairName) : DEFAULT_META.chair.name,
      role: "ประธานกรรมการ",
    },
    committee,
  };
}
