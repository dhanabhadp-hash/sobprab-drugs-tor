import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient, useQuery } from "@tanstack/react-query";
import {
  getPurchaseOrder,
  savePoItem,
  deletePoItem,
  addPoItem,
  listDocVersions,
  restoreDocVersion,
  logPrintActivity,
  type DrugItem,
} from "@/lib/po.functions";
import { DrugDocument } from "@/components/DrugDocument";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Printer,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  History,
} from "lucide-react";

const poQuery = (poNumber: string) =>
  queryOptions({
    queryKey: ["po", poNumber],
    queryFn: () => getPurchaseOrder({ data: { poNumber } }),
    staleTime: 30 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnMount: "always" as const,
    retry: 3,
    retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 5000),
  });

const versionsQuery = (poNumber: string) =>
  queryOptions({
    queryKey: ["po-versions", poNumber],
    queryFn: () => listDocVersions({ data: { poNumber } }),
    staleTime: 10 * 1000,
  });

export const Route = createFileRoute("/doc/$poNumber")({
  head: ({ params }) => ({
    meta: [
      { title: `TOR ${params.poNumber} — โรงพยาบาลสบปราบ` },
      {
        name: "description",
        content: `เอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยา เลขคำสั่งซื้อ ${params.poNumber}`,
      },
      { property: "og:title", content: `TOR ${params.poNumber} — โรงพยาบาลสบปราบ` },
      {
        property: "og:description",
        content: `เอกสารขอบเขตและคุณลักษณะเฉพาะเวชภัณฑ์ยา เลขคำสั่งซื้อ ${params.poNumber}`,
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(poQuery(params.poNumber)),
  component: DocPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md text-center space-y-3">
        <h1 className="text-xl font-semibold">โหลดเอกสารไม่สำเร็จ</h1>
        <p className="text-sm text-muted-foreground break-all">{error.message}</p>
        <Link to="/">
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าเลือกเลขคำสั่งซื้อ
          </Button>
        </Link>
      </div>
    </div>
  ),
});

function DocPage() {
  const { poNumber } = Route.useParams();
  const { data, isFetching, dataUpdatedAt, refetch } = useSuspenseQuery(poQuery(poNumber));
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 1 });
  const [editing, setEditing] = useState<DrugItem | null>(null);
  const versions = useQuery(versionsQuery(poNumber));

  useEffect(() => {
    const compute = () => {
      const el = document.querySelector<HTMLElement>(".doc-page");
      if (!el) return;
      const pageHeightPx = el.offsetHeight || 1;
      const total = Math.max(1, Math.ceil(el.scrollHeight / pageHeightPx));
      const scrollTop = window.scrollY;
      const current = Math.min(
        total,
        Math.max(1, Math.floor(scrollTop / pageHeightPx) + 1),
      );
      setPageInfo({ current, total });
    };
    compute();
    window.addEventListener("scroll", compute, { passive: true });
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute);
      window.removeEventListener("resize", compute);
    };
  }, [data]);

  const reload = async () => {
    await refetch();
    await queryClient.invalidateQueries({ queryKey: ["po-versions", poNumber] });
    router.invalidate();
  };

  const updatedLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString("th-TH")
    : "-";

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Toolbar */}
      <div className="no-print sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-[210mm] mx-auto flex flex-wrap items-center justify-between gap-2 p-3">
          <Link to="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-1" /> เปลี่ยนเลขคำสั่งซื้อ
            </Button>
          </Link>
          <div className="text-sm text-muted-foreground flex items-center gap-3">
            <span>
              เลขคำสั่งซื้อ: <span className="font-semibold">{poNumber}</span>
            </span>
            <span className="flex items-center gap-1 text-xs">
              {isFetching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span className="text-blue-600">กำลังโหลดข้อมูล…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-green-700">อัปเดตเมื่อ {updatedLabel}</span>
                </>
              )}
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={isFetching} onClick={reload}>
              <RefreshCw className={`w-4 h-4 mr-1 ${isFetching ? "animate-spin" : ""}`} />{" "}
              รีเฟรช
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await addPoItem({ data: { poNumber } });
                toast.success("เพิ่มรายการว่างแล้ว");
                await reload();
              }}
            >
              <Plus className="w-4 h-4 mr-1" /> เพิ่มรายการ
            </Button>
            <Button
              size="sm"
              onClick={() => {
                void logPrintActivity({ data: { poNumbers: [poNumber], mode: "เอกสารเดียว" } });
                window.print();
              }}
            >
              <Printer className="w-4 h-4 mr-1" /> พิมพ์ / Export PDF
            </Button>
          </div>

          {/* Previous versions */}
          <div className="w-full flex flex-wrap items-center gap-2 border-t pt-2">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <History className="w-3.5 h-3.5" /> เวอร์ชันก่อนหน้า
            </span>
            <Select
              onValueChange={async (v) => {
                if (!confirm(`เรียกคืนเอกสารเป็นเวอร์ชันที่ ${v} ?`)) return;
                try {
                  await restoreDocVersion({ data: { poNumber, version: Number(v) } });
                  toast.success(`เรียกคืนเวอร์ชันที่ ${v} แล้ว`);
                  await reload();
                } catch (e) {
                  toast.error("เรียกคืนไม่สำเร็จ", { description: (e as Error).message });
                }
              }}
            >
              <SelectTrigger className="h-8 w-[280px] text-xs">
                <SelectValue
                  placeholder={
                    versions.data && versions.data.length > 0
                      ? "เลือกเวอร์ชันที่ต้องการเรียกคืน"
                      : "ยังไม่มีเวอร์ชันที่บันทึกไว้"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {(versions.data ?? []).map((v) => (
                  <SelectItem key={v.version} value={String(v.version)}>
                    v{v.version} · {v.itemCount} รายการ ·{" "}
                    {new Date(v.createdAt).toLocaleString("th-TH")}
                    {v.note ? ` · ${v.note}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {data.fallback && (
              <span className="text-xs text-amber-700">
                กำลังแสดงข้อมูลสำรอง (เวอร์ชันที่ {data.version}) เนื่องจากไม่สามารถใช้ข้อมูลล่าสุดได้
              </span>
            )}
          </div>
        </div>
      </div>

      <DrugDocument
        poNumber={data.poNumber}
        items={data.items}
        meta={data.meta}
        onEdit={(item) => setEditing(item)}
      />

      <div className="doc-page-indicator no-print">
        หน้า {pageInfo.current} / {pageInfo.total}
      </div>

      <EditItemDialog
        item={editing}
        poNumber={poNumber}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
    </div>
  );
}

function EditItemDialog({
  item,
  poNumber,
  onClose,
  onSaved,
}: {
  item: DrugItem | null;
  poNumber: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({ name: "", form: "", strength: "", spec: "" });
  const [saveToCatalog, setSaveToCatalog] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (item)
      setForm({
        name: item.name ?? "",
        form: item.form ?? "",
        strength: item.strength ?? "",
        spec: item.spec ?? "",
      });
  }, [item]);

  const save = async () => {
    if (!item?.id) return;
    setBusy(true);
    try {
      await savePoItem({ data: { id: item.id, poNumber, ...form, saveToCatalog } });
      toast.success("บันทึกรายการยาแล้ว");
      onClose();
      await onSaved();
    } catch (e) {
      toast.error("บันทึกไม่สำเร็จ", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!item?.id || !confirm("ลบรายการนี้ออกจากเอกสาร?")) return;
    setBusy(true);
    try {
      await deletePoItem({ data: { id: item.id } });
      toast.success("ลบรายการแล้ว");
      onClose();
      await onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(item)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>แก้ไขรายละเอียดรายการยา</DialogTitle>
          <DialogDescription>
            กรอกข้อมูลที่ยังไม่มีในคลังข้อมูล แล้วบันทึกเพื่อใช้ในเอกสารนี้
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium">ชื่อเวชภัณฑ์</label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">รูปแบบ</label>
              <Input
                value={form.form}
                onChange={(e) => setForm({ ...form, form: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">ความแรง</label>
              <Input
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">คุณลักษณะเฉพาะทางเวชภัณฑ์ยา</label>
            <Textarea
              rows={6}
              value={form.spec}
              onChange={(e) => setForm({ ...form, spec: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={saveToCatalog}
              onCheckedChange={(v) => setSaveToCatalog(Boolean(v))}
            />
            บันทึกเข้าคลังข้อมูลยา เพื่อใช้จับคู่อัตโนมัติครั้งต่อไป
          </label>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="destructive" onClick={remove} disabled={busy}>
            <Trash2 className="w-4 h-4 mr-1" /> ลบรายการ
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}บันทึก
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
