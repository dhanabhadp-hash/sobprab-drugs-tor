import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import {
  listCatalogItems,
  getDocMetaFn,
  logPrintActivity,
  type DrugItem,
} from "@/lib/po.functions";
import { DrugDocument } from "@/components/DrugDocument";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Printer, Plus, Trash2, ShoppingCart } from "lucide-react";

const catalogQuery = queryOptions({
  queryKey: ["catalog-all"],
  queryFn: () => listCatalogItems({ data: { query: "" } }),
  staleTime: 5 * 60 * 1000,
});

const metaQuery = queryOptions({
  queryKey: ["doc-meta"],
  queryFn: () => getDocMetaFn(),
  staleTime: 5 * 60 * 1000,
});

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "สร้างและออกรายงาน (โหมด ๒) — DRUGS TOR รพ.สบปราบ" },
      {
        name: "description",
        content:
          "สร้างเอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยาโดยเลือกรายการยาจากคลังข้อมูลแบบตะกร้า ไม่ต้องอ้างอิงเลขคำสั่งซื้อ",
      },
      { property: "og:title", content: "สร้างและออกรายงาน (โหมด ๒) — DRUGS TOR" },
      {
        property: "og:description",
        content: "เลือกรายการยาหลายรายการเพื่อออกเอกสารคุณลักษณะเฉพาะ พร้อมพิมพ์เป็น PDF",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(catalogQuery),
      context.queryClient.ensureQueryData(metaQuery),
    ]),
  component: ReportPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md text-center space-y-3">
        <h1 className="text-xl font-semibold">โหลดคลังข้อมูลยาไม่สำเร็จ</h1>
        <p className="text-sm text-muted-foreground break-all">{error.message}</p>
        <Link to="/">
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าแรก
          </Button>
        </Link>
      </div>
    </div>
  ),
});

function ReportPage() {
  const { data: catalog } = useSuspenseQuery(catalogQuery);
  const { data: meta } = useSuspenseQuery(metaQuery);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<DrugItem[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? catalog.filter((c) =>
          `${c.name} ${c.form} ${c.strength}`.toLowerCase().includes(q),
        )
      : catalog;
    return list.slice(0, 300);
  }, [catalog, search]);

  const add = (c: (typeof catalog)[number]) =>
    setCart((prev) => [
      ...prev,
      {
        id: `${c.id}-${prev.length}`,
        name: c.name ?? "",
        form: c.form ?? "",
        strength: c.strength ?? "",
        spec: c.spec ?? "",
      },
    ]);

  const remove = (i: number) => setCart((prev) => prev.filter((_, x) => x !== i));

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="no-print sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-[210mm] mx-auto p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-1" /> หน้าแรก
              </Button>
            </Link>
            <div className="text-sm font-semibold flex items-center gap-1">
              <ShoppingCart className="w-4 h-4" /> สร้างและออกรายงาน (โหมด ๒) ·{" "}
              {cart.length} รายการ
            </div>
            <Button
              size="sm"
              disabled={cart.length === 0}
              onClick={() => {
                void logPrintActivity({
                  data: { mode: "รายงานโหมด ๒", itemCount: cart.length },
                });
                window.print();
              }}
            >
              <Printer className="w-4 h-4 mr-1" /> พิมพ์ / Export PDF
            </Button>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">ค้นหาและเลือกรายการยา</label>
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="พิมพ์ชื่อยา เช่น Paracetamol"
              />
              <div className="mt-2 max-h-64 overflow-auto border rounded-md divide-y bg-white">
                {filtered.length === 0 ? (
                  <div className="p-3 text-sm text-muted-foreground text-center">
                    ไม่พบรายการยาที่ค้นหา
                  </div>
                ) : (
                  filtered.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => add(c)}
                      className="w-full text-left p-2 text-sm hover:bg-slate-50 flex items-start gap-2"
                    >
                      <Plus className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                      <span>
                        <span className="font-medium">{c.name}</span>{" "}
                        <span className="text-muted-foreground">
                          {[c.form, c.strength].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">
                ตะกร้ารายการที่เลือก ({cart.length})
              </label>
              <div className="mt-1 max-h-72 overflow-auto border rounded-md divide-y bg-white">
                {cart.length === 0 ? (
                  <div className="p-3 text-sm text-muted-foreground text-center">
                    ยังไม่ได้เลือกรายการยา
                  </div>
                ) : (
                  cart.map((it, i) => (
                    <div key={it.id ?? i} className="p-2 text-sm flex items-start gap-2">
                      <span className="w-5 text-muted-foreground">{i + 1}.</span>
                      <span className="flex-1">
                        <span className="font-medium">{it.name}</span>{" "}
                        <span className="text-muted-foreground">
                          {[it.form, it.strength].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => remove(i)}
                        className="text-destructive"
                        aria-label="ลบรายการ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <DrugDocument poNumber="" items={cart} meta={meta} />
    </div>
  );
}
