import { createServerFn } from "@tanstack/react-start";

const SPREADSHEET_ID = "176wjlrsGNQHq5SXArudYXVgPst79TY8noirRevfXqYA";
const GATEWAY = "https://connector-gateway.lovable.dev/google_sheets/v4";

async function sheetsFetch(path: string): Promise<any> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!lovableKey || !connKey) {
    throw new Error("Google Sheets connector is not configured.");
  }
  const res = await fetch(`${GATEWAY}${path}`, {
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connKey,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Sheets API ${res.status}: ${body}`);
  }
  return res.json();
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

function toThai(n: number): string {
  const d = "๐๑๒๓๔๕๖๗๘๙";
  return String(n).replace(/\d/g, (x) => d[Number(x)]);
}

function thaiToday(): string {
  const months = [
    "มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน",
    "กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม",
  ];
  const now = new Date();
  const day = toThai(now.getDate());
  const month = months[now.getMonth()];
  const year = toThai(now.getFullYear() + 543);
  return `วันที่ออกรายงาน ${day} ${month} ${year}`;
}

const DEFAULT_META: DocMeta = {
  hospitalName: "โรงพยาบาลสบปราบ",
  hospitalSub: "โรงพยาบาลสบปราบ จังหวัดลำปาง",
  contactLine:
    "กลุ่มงานเภสัชกรรมและคุ้มครองผู้บริโภค โรงพยาบาลสบปราบ จังหวัดลำปาง  โทร ๐๕๔ ๒๙๖๐๘๕  งานจัดซื้อ ต่อ ๑๑๒   งานคลังเวชภัณฑ์ยา ต่อ ๑๔๔",
  reportDate: thaiToday(),
  version: "Version :๒.๐.๖ Update",
  chair: { name: "(นางสาวณัฏฐณิชา  ลาดปาละ)", role: "ประธานกรรมการ" },
  committee: [
    { name: "(นางปริยากร  หล้าภู่)", role: "กรรมการ" },
    { name: "(นางรุ่งนภา  ถึงทุ่ง)", role: "กรรมการ" },
  ],
};

function parseMetaRows(rows: string[][] | undefined): DocMeta {
  if (!rows || rows.length === 0) return DEFAULT_META;
  // Build a multi-map: key -> list of values (rows may share the same key,
  // e.g. multiple "กรรมการ" rows). Trim keys/values and ignore blanks and
 // an optional header row like ["key","value"].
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
  const wrapName = (n: string) =>
    n.startsWith("(") ? n : `(${n})`;

  const chairName = multi.get("ประธานกรรมการ")?.[0]?.trim();
  const committeeNames = (multi.get("กรรมการ") ?? []).filter(Boolean);

  const committee =
    committeeNames.length > 0
      ? committeeNames.map((n) => ({ name: wrapName(n), role: "กรรมการ" }))
      : DEFAULT_META.committee;

  return {
    hospitalName: first("hospitalName", DEFAULT_META.hospitalName),
    hospitalSub: first("hospitalSub", DEFAULT_META.hospitalSub),
    contactLine: first("contactLine", DEFAULT_META.contactLine),
    reportDate: first("วันที่ออกรายงาน", DEFAULT_META.reportDate),
    version: first("version", DEFAULT_META.version),
    chair: {
      name: chairName ? wrapName(chairName) : DEFAULT_META.chair.name,
      role: "ประธานกรรมการ",
    },
    committee,
  };
}

export const listPurchaseOrders = createServerFn({ method: "GET" }).handler(
  async () => {
    const data = await sheetsFetch(
      `/spreadsheets/${SPREADSHEET_ID}/values/PO!A2:A?majorDimension=COLUMNS`,
    );
    const col: string[] = data?.values?.[0] ?? [];
    const uniq = Array.from(
      new Set(col.map((v) => String(v ?? "").trim()).filter(Boolean)),
    );
    return uniq;
  },
);

export const getPurchaseOrder = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumber: string }) => ({
    poNumber: String(data.poNumber ?? "").trim(),
  }))
  .handler(async ({ data }) => {
    const params = new URLSearchParams();
    params.append("ranges", "PO!A2:F");
    params.append("ranges", "META!A1:B50");
    const res = await sheetsFetch(
      `/spreadsheets/${SPREADSHEET_ID}/values:batchGet?${params.toString()}`,
    ).catch(async () => {
      // META tab may not exist — fall back to just PO
      return sheetsFetch(
        `/spreadsheets/${SPREADSHEET_ID}/values:batchGet?ranges=${encodeURIComponent("PO!A2:F")}`,
      );
    });
    const ranges = res?.valueRanges ?? [];
    const poRows: string[][] = ranges[0]?.values ?? [];
    const metaRows: string[][] = ranges[1]?.values;

    const items: DrugItem[] = [];
    for (const row of poRows) {
      if (!row || !row[0]) continue;
      if (String(row[0]).trim() !== data.poNumber) continue;
      items.push({
        name: String(row[2] ?? "").trim(),
        form: String(row[3] ?? "").trim(),
        strength: String(row[4] ?? "").trim(),
        spec: String(row[5] ?? "").trim(),
      });
    }

    return {
      poNumber: data.poNumber,
      items,
      meta: parseMetaRows(metaRows),
    };
  });