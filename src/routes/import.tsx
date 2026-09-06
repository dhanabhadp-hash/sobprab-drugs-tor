import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as XLSX from "xlsx";
import { importPurchaseOrders, type ImportRow } from "@/lib/po.functions";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/import")({
  head: () => ({
    meta: [
      { title: "นำเข้าไฟล์ Excel — DRUGS TOR โรงพยาบาลสบปราบ" },
      {
        name: "description",
        content:
          "นำเข้าไฟล์ Excel เลขคำสั่งซื้อและรายการยา เพื่อจับคู่กับคลังข้อมูลคุณลักษณะเฉพาะเวชภัณฑ์ยา",
      },
      { property: "og:title", content: "นำเข้าไฟล์ Excel — DRUGS TOR" },
      {
        property: "og:description",
        content: "นำเข้าเลขคำสั่งซื้อจาก Excel แล้วจับคู่กับคลังข้อมูลยาอัตโนมัติ",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ImportPage,
});

const HEADERS: Record<keyof ImportRow, string[]> = {
  po: ["po", "po_number", "ponumber", "เลขคำสั่งซื้อ", "เลขที่คำสั่งซื้อ", "เลขที่", "เลขpo"],
  key: ["key", "matchkey", "match_key", "รหัส", "รหัสยา", "คีย์"],
  name: ["name", "drug", "ชื่อยา", "ชื่อเวชภัณฑ์", "รายการ"],
  form: ["form", "รูปแบบ"],
  strength: ["strength", "ความแรง", "ขนาด"],
  spec: ["spec", "คุณลักษณะ", "คุณลักษณะเฉพาะ", "รายละเอียด"],
};

function norm(s: unknown) {
  return String(s ?? "").replace(/\s+/g, "").toLowerCase();
}

function parseSheet(rows: unknown[][]): ImportRow[] {
  const nonEmpty = rows.filter((r) => r && r.some((c) => String(c ?? "").trim() !== ""));
  if (nonEmpty.length === 0) return [];

  const header = nonEmpty[0]!.map(norm);
  const map: Partial<Record<keyof ImportRow, number>> = {};
  let recognised = 0;
  header.forEach((h, i) => {
    for (const field of Object.keys(HEADERS) as Array<keyof ImportRow>) {
      if (map[field] !== undefined) continue;
      if (HEADERS[field].some((alias) => h === norm(alias) || h.includes(norm(alias)))) {
        map[field] = i;
        recognised++;
        break;
      }
    }
  });

  const hasHeader = recognised >= 2 && map.po !== undefined;
  const body = hasHeader ? nonEmpty.slice(1) : nonEmpty;
  const idx = hasHeader
    ? map
    : ({ po: 0, key: 1, name: 2, form: 3, strength: 4, spec: 5 } as typeof map);

  const get = (row: unknown[], field: keyof ImportRow) => {
    const i = idx[field];
    return i === undefined ? "" : String(row[i] ?? "").trim();
  };

  const out: ImportRow[] = [];
  for (const row of body) {
    const po = get(row, "po");
    if (!po) continue;
    out.push({
      po,
      key: get(row, "key"),
      name: get(row, "name"),
      form: get(row, "form"),
      strength: get(row, "strength"),
      spec: get(row, "spec"),
    });
  }
  return out;
}

function ImportPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]!];
      const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet!, { header: 1, defval: "" });
      const parsed = parseSheet(grid);
      setRows(parsed);
      setFileName(file.name);
      if (parsed.length === 0) toast.error("ไม่พบเลขคำสั่งซื้อในไฟล์นี้");
    } catch (e) {
      toast.error("อ่านไฟล์ไม่สำเร็จ", { description: String(e) });
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const res = await importPurchaseOrders({ data: { rows } });
      toast.success(
        `นำเข้าสำเร็จ ${res.total} รายการ (จับคู่ได้ ${res.matched} / ไม่พบข้อมูล ${res.unmatched})`,
      );
      const first = res.poNumbers[0];
      if (first) navigate({ to: "/doc/$poNumber", params: { poNumber: first } });
    } catch (e) {
      toast.error("นำเข้าไม่สำเร็จ", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const poCount = new Set(rows.map((r) => r.po)).size;

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าหลัก
          </Button>
        </Link>

        <div className="bg-white rounded-lg border p-6 space-y-4">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" /> นำเข้าไฟล์ Excel
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              คอลัมน์ที่รองรับ: เลขคำสั่งซื้อ, รหัส/คีย์ยา, ชื่อยา, รูปแบบ, ความแรง, คุณลักษณะเฉพาะ
              (หากไม่มีหัวตาราง จะอ่านตามลำดับคอลัมน์ A–F) ระบบจะนำรหัส/ชื่อยาไปจับคู่กับคลังข้อมูลยาให้อัตโนมัติ
            </p>
          </div>

          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg p-8 cursor-pointer hover:bg-slate-50">
            <Upload className="w-6 h-6 text-muted-foreground" />
            <span className="text-sm">{fileName || "เลือกไฟล์ .xlsx / .xls / .csv"}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
          </label>

          {rows.length > 0 && (
            <>
              <div className="text-sm">
                พบ <b>{rows.length}</b> รายการ จาก <b>{poCount}</b> เลขคำสั่งซื้อ
              </div>
              <div className="max-h-72 overflow-auto border rounded">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="p-2 text-left">เลขคำสั่งซื้อ</th>
                      <th className="p-2 text-left">รหัส/คีย์</th>
                      <th className="p-2 text-left">ชื่อยา</th>
                      <th className="p-2 text-left">รูปแบบ</th>
                      <th className="p-2 text-left">ความแรง</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 200).map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">{r.po}</td>
                        <td className="p-2">{r.key}</td>
                        <td className="p-2">{r.name}</td>
                        <td className="p-2">{r.form}</td>
                        <td className="p-2">{r.strength}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button onClick={submit} disabled={busy} className="w-full">
                {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                นำเข้าและเปิดเอกสาร
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
