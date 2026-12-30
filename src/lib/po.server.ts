import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface DrugItem {
  id?: string;
  name: string;
  form: string;
  strength: string;
  spec: string;
  matched?: boolean;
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

export interface ImportRow {
  po: string;
  key?: string;
  name?: string;
  form?: string;
  strength?: string;
  spec?: string;
}

export function normalizeKey(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .replace(/[\u00a0\u200b]/g, "")
    .toLowerCase();
}

export function normalizePo(value: unknown): string {
  return String(value ?? "")
    .replace(/[\s\u00a0\u200b]/g, "")
    .trim();
}

/* ---------------- Reads ---------------- */

export async function fetchPurchaseOrderList(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("purchase_orders")
    .select("po_number")
    .order("updated_at", { ascending: false })
      .order("po_number", { ascending: false })
      .limit(1000);
  if (error) throw error;
  return (data ?? []).map((r: { po_number: string }) => r.po_number);
}

export async function fetchPurchaseOrderDocument(
  poNumber: string,
): Promise<PurchaseOrderDocument> {
  const po = normalizePo(poNumber);
  const [{ data: rows, error }, meta] = await Promise.all([
    supabaseAdmin
      .from("po_items")
      .select("id, name, form, strength, spec, matched, seq")
      .eq("po_number", po)
      .order("seq", { ascending: true }),
    fetchDocMeta(),
  ]);
  if (error) throw error;

  const items: DrugItem[] = (rows ?? []).map((r) => ({
    id: r.id as string,
    name: (r.name as string) ?? "",
    form: (r.form as string) ?? "",
    strength: (r.strength as string) ?? "",
    spec: (r.spec as string) ?? "",
    matched: Boolean(r.matched),
  }));

  return { poNumber: po, items, meta };
}

export async function fetchDocMeta(): Promise<DocMeta> {
  let rows: Array<{ setting_key: string; setting_value: string; sort_order: number }> = [];
  try {
    const { data, error } = await supabaseAdmin
      .from("doc_settings")
      .select("setting_key, setting_value, sort_order")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    rows = (data ?? []) as typeof rows;
  } catch (e) {
    console.error("fetchDocMeta failed", e);
  }

  const multi = new Map<string, string[]>();
  for (const r of rows) {
    const k = String(r.setting_key ?? "").trim();
    const v = String(r.setting_value ?? "").trim();
    if (!k) continue;
    const list = multi.get(k) ?? [];
    list.push(v);
    multi.set(k, list);
  }

  const first = (k: string, d: string) => {
    const v = multi.get(k)?.[0];
    return v && v !== "-" ? v : d;
  };
  const wrapName = (n: string) => (n.startsWith("(") ? n : `(${n})`);

  const chairName = multi.get("ประธานกรรมการ")?.[0]?.trim();
  const committeeNames = (multi.get("กรรมการ") ?? []).filter(Boolean);

  return {
    hospitalName: first("hospitalName", DEFAULT_META.hospitalName),
    hospitalSub: first("hospitalSub", DEFAULT_META.hospitalSub),
    contactLine: first("contactLine", DEFAULT_META.contactLine),
    reportDate: thaiNow(),
    version: first("version", first("version ", DEFAULT_META.version)),
    chair: {
      name: chairName ? wrapName(chairName) : DEFAULT_META.chair.name,
      role: "ประธานกรรมการ",
    },
    committee:
      committeeNames.length > 0
        ? committeeNames.map((n) => ({ name: wrapName(n), role: "กรรมการ" }))
        : DEFAULT_META.committee,
  };
}

export async function searchCatalog(query: string, limit = 20) {
  const q = String(query ?? "").trim();
  let req = supabaseAdmin
    .from("drug_catalog")
    .select("id, match_key, name, form, strength, spec")
    .order("name", { ascending: true })
    .limit(limit);
  if (q) req = req.or(`name.ilike.%${q}%,match_key.ilike.%${q}%`);
  const { data, error } = await req;
  if (error) throw error;
  return data ?? [];
}

export async function countCatalog(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("drug_catalog")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

/* ---------------- Activity log ---------------- */

export interface ActivityEntry {
  id: string;
  action: string;
  poNumber: string;
  detail: string;
  itemCount: number;
  createdAt: string;
}

export async function logActivity(input: {
  action: string;
  poNumber?: string;
  detail?: string;
  itemCount?: number;
}): Promise<void> {
  try {
    await supabaseAdmin.from("activity_log").insert({
      action: input.action,
      po_number: normalizePo(input.poNumber ?? ""),
      detail: String(input.detail ?? ""),
      item_count: Number(input.itemCount ?? 0),
    });
  } catch (e) {
    console.error("logActivity failed", e);
  }
}

export async function listActivity(limit = 200): Promise<ActivityEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("activity_log")
    .select("id, action, po_number, detail, item_count, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    action: (r.action as string) ?? "",
    poNumber: (r.po_number as string) ?? "",
    detail: (r.detail as string) ?? "",
    itemCount: (r.item_count as number) ?? 0,
    createdAt: r.created_at as string,
  }));
}

/* ---------------- Writes ---------------- */

export interface ImportResult {
  poNumbers: string[];
  total: number;
  matched: number;
  unmatched: number;
}

export async function importRows(rows: ImportRow[]): Promise<ImportResult> {
  const grouped = new Map<string, ImportRow[]>();
  for (const raw of rows) {
    const po = normalizePo(raw.po);
    if (!po) continue;
    const list = grouped.get(po) ?? [];
    list.push(raw);
    grouped.set(po, list);
  }
  if (grouped.size === 0) throw new Error("ไม่พบเลขคำสั่งซื้อในไฟล์ที่นำเข้า");

  // Load the catalog once and match in memory.
  const { data: catalog, error: catErr } = await supabaseAdmin
    .from("drug_catalog")
    .select("match_key, name, form, strength, spec")
    .limit(5000);
  if (catErr) throw catErr;
  const byKey = new Map<string, (typeof catalog)[number]>();
  for (const c of catalog ?? []) byKey.set(normalizeKey(c.match_key), c);

  let matched = 0;
  let total = 0;

  for (const [po, list] of grouped) {
    const { error: poErr } = await supabaseAdmin
      .from("purchase_orders")
      .upsert({ po_number: po, item_count: list.length }, { onConflict: "po_number" });
    if (poErr) throw poErr;

    await supabaseAdmin.from("po_items").delete().eq("po_number", po);

    const items = list.map((raw, i) => {
      const key =
        normalizeKey(raw.key) ||
        normalizeKey(`${raw.name ?? ""}${raw.strength ?? ""}${raw.form ?? ""}`);
      const hit = key ? byKey.get(key) : undefined;
      const isMatched = Boolean(hit);
      if (isMatched) matched++;
      total++;
      return {
        po_number: po,
        seq: i + 1,
        match_key: key,
        name: (raw.name ?? "").trim() || hit?.name || "",
        form: (raw.form ?? "").trim() || hit?.form || "",
        strength: (raw.strength ?? "").trim() || hit?.strength || "",
        spec: (raw.spec ?? "").trim() || hit?.spec || "",
        matched: isMatched,
      };
    });

    const { error: itemErr } = await supabaseAdmin.from("po_items").insert(items);
    if (itemErr) throw itemErr;
  }

  return {
    poNumbers: [...grouped.keys()],
    total,
    matched,
    unmatched: total - matched,
  };
}

export async function updateItem(input: {
  id: string;
  name: string;
  form: string;
  strength: string;
  spec: string;
  saveToCatalog?: boolean;
}): Promise<void> {
  const patch = {
    name: input.name.trim(),
    form: input.form.trim(),
    strength: input.strength.trim(),
    spec: input.spec.trim(),
    matched: Boolean(input.spec.trim()),
  };
  const { data, error } = await supabaseAdmin
    .from("po_items")
    .update(patch)
    .eq("id", input.id)
    .select("match_key")
    .maybeSingle();
  if (error) throw error;

  if (input.saveToCatalog) {
    const key =
      normalizeKey(data?.match_key) ||
      normalizeKey(`${patch.name}${patch.strength}${patch.form}`);
    if (key) {
      const { matched: _matched, ...catalogPatch } = patch;
      const { error: upErr } = await supabaseAdmin.from("drug_catalog").upsert(
        { match_key: key, ...catalogPatch, source: "manual" },
        { onConflict: "match_key" },
      );
      if (upErr) throw upErr;
      await supabaseAdmin.from("po_items").update({ match_key: key }).eq("id", input.id);
    }
  }
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from("po_items").delete().eq("id", id);
  if (error) throw error;
}

export async function addItem(poNumber: string): Promise<void> {
  const po = normalizePo(poNumber);
  const { data } = await supabaseAdmin
    .from("po_items")
    .select("seq")
    .eq("po_number", po)
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextSeq = ((data?.seq as number | undefined) ?? 0) + 1;
  const { error } = await supabaseAdmin
    .from("po_items")
    .insert({ po_number: po, seq: nextSeq });
  if (error) throw error;
}

/* ---------------- Thai date helpers ---------------- */

function toThai(n: number): string {
  const d = "๐๑๒๓๔๕๖๗๘๙";
  return String(n).replace(/\d/g, (x) => d[Number(x)]!);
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
  const yearBE = String(Number(get("year")) + 543);
  const minute = get("minute").replace(/\d/g, (x) => "๐๑๒๓๔๕๖๗๘๙"[Number(x)]!);
  return `วันที่ออกรายงาน ${toThai(Number(get("day")))}-${toThai(Number(get("month")))}-${toThai(Number(yearBE))} เวลา ${toThai(Number(get("hour")))}:${minute} น.`;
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

/* ---------------- Document versions (fallback) ---------------- */

export interface VersionSummary {
  version: number;
  itemCount: number;
  note: string;
  createdAt: string;
}

/** Store a snapshot of the current document so it can be restored later. */
export async function snapshotDocument(poNumber: string, note: string): Promise<void> {
  const po = normalizePo(poNumber);
  if (!po) return;
  try {
    const doc = await fetchPurchaseOrderDocument(po);
    const { data: last } = await supabaseAdmin
      .from("po_document_versions")
      .select("version")
      .eq("po_number", po)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextVersion = ((last?.version as number | undefined) ?? 0) + 1;
    await supabaseAdmin.from("po_document_versions").insert({
      po_number: po,
      version: nextVersion,
      items: JSON.parse(JSON.stringify(doc.items)),
      meta: JSON.parse(JSON.stringify(doc.meta)),
      item_count: doc.items.length,
      note,
    });
  } catch (e) {
    console.error("snapshotDocument failed", e);
  }
}

export async function listDocumentVersions(poNumber: string): Promise<VersionSummary[]> {
  const po = normalizePo(poNumber);
  const { data, error } = await supabaseAdmin
    .from("po_document_versions")
    .select("version, item_count, note, created_at")
    .eq("po_number", po)
    .order("version", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    version: r.version as number,
    itemCount: (r.item_count as number) ?? 0,
    note: (r.note as string) ?? "",
    createdAt: r.created_at as string,
  }));
}

/** Read a stored version. Pass version = 0/undefined for the most recent one. */
export async function fetchDocumentVersion(
  poNumber: string,
  version?: number,
): Promise<(PurchaseOrderDocument & { version: number; createdAt: string }) | null> {
  const po = normalizePo(poNumber);
  let req = supabaseAdmin
    .from("po_document_versions")
    .select("version, items, meta, created_at")
    .eq("po_number", po);
  req = version && version > 0 ? req.eq("version", version) : req.order("version", { ascending: false });
  const { data, error } = await req.limit(1).maybeSingle();
  if (error || !data) return null;
  return {
    poNumber: po,
    items: (data.items as unknown as DrugItem[]) ?? [],
    meta: {
      ...((data.meta as unknown as DocMeta) ?? DEFAULT_META),
      reportDate: thaiNow(),
    },
    version: data.version as number,
    createdAt: data.created_at as string,
  };
}

/** Live read with automatic fallback to the newest stored version. */
export async function fetchDocumentWithFallback(poNumber: string): Promise<
  PurchaseOrderDocument & { fallback: boolean; version: number | null; versionDate: string | null }
> {
  try {
    const doc = await fetchPurchaseOrderDocument(poNumber);
    if (doc.items.length > 0) {
      return { ...doc, fallback: false, version: null, versionDate: null };
    }
    const prev = await fetchDocumentVersion(poNumber);
    if (prev && prev.items.length > 0) {
      return { ...prev, fallback: true, versionDate: prev.createdAt };
    }
    return { ...doc, fallback: false, version: null, versionDate: null };
  } catch (e) {
    console.error("fetchDocumentWithFallback: live read failed", e);
    const prev = await fetchDocumentVersion(poNumber);
    if (prev) return { ...prev, fallback: true, versionDate: prev.createdAt };
    throw e;
  }
}

export async function restoreDocumentVersion(
  poNumber: string,
  version: number,
): Promise<void> {
  const po = normalizePo(poNumber);
  const snap = await fetchDocumentVersion(po, version);
  if (!snap) throw new Error("ไม่พบเวอร์ชันที่ต้องการเรียกคืน");
  await snapshotDocument(po, "สำรองก่อนเรียกคืนเวอร์ชัน");
  await supabaseAdmin
    .from("purchase_orders")
    .upsert({ po_number: po, item_count: snap.items.length }, { onConflict: "po_number" });
  await supabaseAdmin.from("po_items").delete().eq("po_number", po);
  const rows = snap.items.map((it, i) => ({
    po_number: po,
    seq: i + 1,
    match_key: normalizeKey(`${it.name}${it.strength}${it.form}`),
    name: it.name ?? "",
    form: it.form ?? "",
    strength: it.strength ?? "",
    spec: it.spec ?? "",
    matched: Boolean(it.spec),
  }));
  if (rows.length > 0) {
    const { error } = await supabaseAdmin.from("po_items").insert(rows);
    if (error) throw error;
  }
}
