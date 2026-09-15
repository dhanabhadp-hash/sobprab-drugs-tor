import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getPurchaseOrders, logPrintActivity } from "@/lib/po.functions";
import { DrugDocument } from "@/components/DrugDocument";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft } from "lucide-react";

type Search = { po: string };

const docsQuery = (poList: string[]) =>
  queryOptions({
    queryKey: ["po-batch", poList.join(",")],
    queryFn: () => getPurchaseOrders({ data: { poNumbers: poList } }),
    staleTime: 30 * 1000,
  });

const parsePo = (po: string) =>
  String(po ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

export const Route = createFileRoute("/docs")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    po: String(search.po ?? ""),
  }),
  head: () => ({
    meta: [
      { title: "พิมพ์เอกสารหลายคำสั่งซื้อ — โรงพยาบาลสบปราบ" },
      {
        name: "description",
        content:
          "รวมเอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยาหลายเลขคำสั่งซื้อไว้ในชุดเดียว พร้อมสั่งพิมพ์หรือบันทึกเป็น PDF ครั้งเดียวจบ",
      },
      { property: "og:title", content: "พิมพ์เอกสารหลายคำสั่งซื้อ — โรงพยาบาลสบปราบ" },
      {
        property: "og:description",
        content: "รวมเอกสารหลายเลขคำสั่งซื้อ พร้อมพิมพ์และบันทึกเป็น PDF ครั้งเดียว",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => ({ po: search.po }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(docsQuery(parsePo(deps.po))),
  component: DocsPage,
});

function DocsPage() {
  const { po } = Route.useSearch();
  const poList = parsePo(po);
  const { data } = useSuspenseQuery(docsQuery(poList));

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="no-print sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-[210mm] mx-auto flex flex-wrap items-center justify-between gap-2 p-3">
          <Link to="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-1" /> กลับหน้าแรก
            </Button>
          </Link>
          <div className="text-sm text-muted-foreground">
            รวม <span className="font-semibold">{data.length}</span> คำสั่งซื้อ ·{" "}
            {data.reduce((s, d) => s + d.items.length, 0)} รายการยา
          </div>
          <Button
            size="sm"
            onClick={() => {
              void logPrintActivity({
                data: {
                  poNumbers: poList,
                  mode: "หลายคำสั่งซื้อ",
                  itemCount: data.reduce((s, d) => s + d.items.length, 0),
                },
              });
              window.print();
            }}
          >
            <Printer className="w-4 h-4 mr-1" /> พิมพ์ทุกคำสั่งซื้อ / Export PDF
          </Button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="p-10 text-center text-sm text-muted-foreground">
          ยังไม่ได้เลือกเลขคำสั่งซื้อ
        </div>
      ) : (
        data.map((doc) => (
          <DrugDocument
            key={doc.poNumber}
            poNumber={doc.poNumber}
            items={doc.items}
            meta={doc.meta}
          />
        ))
      )}
    </div>
  );
}
