import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { importRows, type ImportRow } from "./po.server";

const SPREADSHEET_ID = "176wjlrsGNQHq5SXArudYXVgPst79TY8noirRevfXqYA";
const GATEWAY = "https://connector-gateway.lovable.dev/google_sheets/v4";
const MAX_SHEET_ROWS = 2000;
const MAX_RETRIES = 3;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function sheetsFetch(path: string): Promise<any> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connKey = process.env["GOOGLE_SHEETS_API_KEY"];
  if (!lovableKey || !connKey) {
    throw new Error("ยังไม่ได้เชื่อมต่อ Google Sheets");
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
      const err = new Error(`Sheets API ${res.status}: ${body}`);
      if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
        lastErr = err;
        await sleep(Math.min(800 * Math.pow(2, attempt), 6000));
        continue;
      }
      throw err;
    } catch (e) {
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

export interface SyncResult {
  poCount: number;
  total: number;
  matched: number;
  unmatched: number;
  metaUpdated: number;
}

/** Pull the PO + META sheets from Google Sheets into Lovable Cloud. */
export async function syncFromSheets(): Promise<SyncResult> {
  const params = new URLSearchParams();
  params.append("ranges", `PO!A2:F${MAX_SHEET_ROWS + 1}`);
  params.append("ranges", "META!A1:B50");

  const res = await sheetsFetch(
    `/spreadsheets/${SPREADSHEET_ID}/values:batchGet?${params.toString()}`,
  );
  const ranges = res?.valueRanges ?? [];
  const poRows: string[][] = ranges[0]?.values ?? [];
  const metaRows: string[][] = ranges[1]?.values ?? [];

  const rows: ImportRow[] = [];
  for (const row of poRows) {
    const po = String(row?.[0] ?? "").trim();
    if (!po) continue;
    const name = String(row?.[2] ?? "").trim();
    const form = String(row?.[3] ?? "").trim();
    const strength = String(row?.[4] ?? "").trim();
    const spec = String(row?.[5] ?? "").trim();
    if (!name && !form && !strength && !spec) continue;
    rows.push({ po, key: String(row?.[1] ?? "").trim(), name, form, strength, spec });
  }

  if (rows.length === 0) throw new Error("ไม่พบข้อมูลรายการยาในชีท PO");

  const result = await importRows(rows);
  const metaUpdated = await syncMeta(metaRows);

  return {
    poCount: result.poNumbers.length,
    total: result.total,
    matched: result.matched,
    unmatched: result.unmatched,
    metaUpdated,
  };
}

async function syncMeta(metaRows: string[][]): Promise<number> {
  const entries = metaRows
    .map((r, i) => ({
      setting_key: String(r?.[0] ?? "").trim(),
      setting_value: String(r?.[1] ?? "").trim(),
      sort_order: i,
    }))
    .filter((r) => r.setting_key && r.setting_key.toLowerCase() !== "key");

  if (entries.length === 0) return 0;

  try {
    await supabaseAdmin.from("doc_settings").delete().neq("setting_key", "__never__");
    const { error } = await supabaseAdmin.from("doc_settings").insert(entries);
    if (error) throw error;
    return entries.length;
  } catch (e) {
    console.error("syncMeta failed", e);
    return 0;
  }
}
