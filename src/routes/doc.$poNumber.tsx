import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getPurchaseOrder } from "@/lib/sheets.functions";
import { DrugDocument } from "@/components/DrugDocument";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft, RefreshCw } from "lucide-react";

const poQuery = (poNumber: string) =>
  queryOptions({
    queryKey: ["po", poNumber],
    queryFn: () => getPurchaseOrder({ data: { poNumber } }),
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

export const Route = createFileRoute("/doc/$poNumber")({
  head: ({ params }) => ({
    meta: [
      { title: `TOR ${params.poNumber} — โรงพยาบาลสบปราบ` },
      {
        name: "description",
        content: `เอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยา เลขคำสั่งซื้อ ${params.poNumber}`,
      },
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
  const { data } = useSuspenseQuery(poQuery(poNumber));
  const router = useRouter();

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Toolbar */}
      <div className="no-print sticky top-0 z-10 bg-white border-b shadow-sm">
        <div className="max-w-[210mm] mx-auto flex items-center justify-between gap-2 p-3">
          <Link to="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-1" /> เปลี่ยนเลขคำสั่งซื้อ
            </Button>
          </Link>
          <div className="text-sm text-muted-foreground">
            เลขคำสั่งซื้อ: <span className="font-semibold">{poNumber}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => router.invalidate()}>
              <RefreshCw className="w-4 h-4 mr-1" /> รีเฟรช
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4 mr-1" /> พิมพ์ / Export PDF
            </Button>
          </div>
        </div>
      </div>

      <DrugDocument
        poNumber={data.poNumber}
        items={data.items}
        meta={data.meta}
      />
    </div>
  );
}