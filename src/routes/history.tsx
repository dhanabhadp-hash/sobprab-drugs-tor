import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { listActivityLog } from "@/lib/po.functions";
import { Button } from "@/components/ui/button";
import { ArrowLeft, History } from "lucide-react";

const activityQuery = queryOptions({
  queryKey: ["activity-log"],
  queryFn: () => listActivityLog(),
});

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "ประวัติการใช้งาน — DRUGS TOR รพ.สบปราบ" },
      {
        name: "description",
        content:
          "ประวัติการใช้งานระบบเอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยา การเปิดและพิมพ์เอกสาร การอัปเดตข้อมูล และการแก้ไขรายการยา",
      },
      { property: "og:title", content: "ประวัติการใช้งาน — DRUGS TOR" },
      {
        property: "og:description",
        content: "ดูประวัติการเปิด/พิมพ์เอกสาร อัปเดตข้อมูล และแก้ไขรายการยา",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(activityQuery),
  component: HistoryPage,
  errorComponent: () => (
    <div className="p-8 text-center text-sm text-muted-foreground">
      ไม่สามารถโหลดประวัติการใช้งานได้ กรุณาลองใหม่อีกครั้ง
    </div>
  ),
  notFoundComponent: () => <div className="p-8 text-center">ไม่พบหน้านี้</div>,
});

function thaiDateTime(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("th-TH-u-nu-thai", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
  return parts;
}

function HistoryPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 space-y-5">
        <div className="flex items-center gap-3">
          <Link to="/">
            <Button variant="outline" size="icon">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">ประวัติการใช้งาน</h1>
          </div>
        </div>

        <Suspense fallback={<div className="h-64 rounded-2xl bg-white/60 animate-pulse" />}>
          <ActivityList />
        </Suspense>
      </div>
    </div>
  );
}

function ActivityList() {
  const { data } = useSuspenseQuery(activityQuery);

  if (data.length === 0) {
    return (
      <section className="rounded-2xl border bg-white/80 backdrop-blur shadow-sm p-8 text-center text-sm text-muted-foreground">
        ยังไม่มีประวัติการใช้งาน
      </section>
    );
  }

  return (
    <section className="rounded-2xl border bg-white/80 backdrop-blur shadow-sm overflow-hidden">
      <ul className="divide-y">
        {data.map((e) => (
          <li key={e.id} className="p-4 flex items-start gap-3">
            <div className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-sm">{e.action}</span>
                {e.poNumber && (
                  <span className="rounded-full bg-primary/10 text-primary text-xs px-2 py-0.5">
                    {e.poNumber}
                  </span>
                )}
                {e.itemCount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {e.itemCount} รายการ
                  </span>
                )}
              </div>
              {e.detail && (
                <p className="text-xs text-muted-foreground mt-1 break-words">{e.detail}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">{thaiDateTime(e.createdAt)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
