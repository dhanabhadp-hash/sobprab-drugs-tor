import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { getPurchaseOrder } from "@/lib/sheets.functions";
import { DrugDocument } from "@/components/DrugDocument";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft, RefreshCw, CheckCircle2, Loader2 } from "lucide-react";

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
  const { data, isFetching, dataUpdatedAt } = useSuspenseQuery(poQuery(poNumber));
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 1 });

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

  const updatedLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString("th-TH")
    : "-";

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
            <Button
              variant="outline"
              size="sm"
              disabled={isFetching}
              onClick={async () => {
                const fresh = await getPurchaseOrder({
                  data: { poNumber, force: true },
                });
                queryClient.setQueryData(["po", poNumber], fresh);
                router.invalidate();
              }}
            >
              <RefreshCw className={`w-4 h-4 mr-1 ${isFetching ? "animate-spin" : ""}`} /> รีเฟรช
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

      <div className="doc-page-indicator no-print">
        หน้า {pageInfo.current} / {pageInfo.total}
      </div>
    </div>
  );
}