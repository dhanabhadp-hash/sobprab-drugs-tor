import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { useState, Suspense } from "react";
import { toast } from "sonner";
import { listPurchaseOrders, syncFromGoogleSheets } from "@/lib/po.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  FileSpreadsheet,
  ShoppingCart,
  RefreshCw,
  Search,
  ArrowRight,
  Plus,
  X,
  ListChecks,
  History,
} from "lucide-react";

const poListQuery = queryOptions({
  queryKey: ["po-list"],
  queryFn: () => listPurchaseOrders(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DRUGS TOR — เอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยา รพ.สบปราบ" },
      {
        name: "description",
        content:
          "ระบบสร้างเอกสารขอบเขตและรายละเอียดคุณลักษณะเฉพาะเวชภัณฑ์ยา โรงพยาบาลสบปราบ ค้นหาด้วยเลขคำสั่งซื้อ พร้อมพิมพ์และบันทึกเป็น PDF",
      },
      { property: "og:title", content: "DRUGS TOR — โรงพยาบาลสบปราบ" },
      {
        property: "og:description",
        content: "สร้างเอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยาจากเลขคำสั่งซื้อ พร้อมพิมพ์เป็น PDF",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(poListQuery),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 space-y-6">
        <header className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
              <FileText className="w-7 h-7 text-primary" />
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">DRUGS TOR</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            ระบบสร้างเอกสารขอบเขตและรายละเอียดคุณลักษณะเฉพาะเวชภัณฑ์ยา
            <br />
            โรงพยาบาลสบปราบ
          </p>
        </header>

        <Suspense fallback={<div className="h-40 rounded-2xl bg-white/60 animate-pulse" />}>
          <OpenDocumentCard />
        </Suspense>

        <MenuGrid />
      </div>
    </div>
  );
}

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border bg-white/80 backdrop-blur shadow-sm p-5 ${className}`}
    >
      {children}
    </section>
  );
}

function OpenDocumentCard() {
  const { data: poList } = useSuspenseQuery(poListQuery);
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [cart, setCart] = useState<string[]>([]);

  const add = (raw?: string) => {
    const v = (raw ?? value).trim();
    if (!v) return;
    setCart((c) => (c.includes(v) ? c : [...c, v]));
    setValue("");
  };

  const remove = (po: string) => setCart((c) => c.filter((x) => x !== po));

  const open = () => {
    const list = value.trim() && !cart.includes(value.trim()) ? [...cart, value.trim()] : cart;
    if (list.length === 0) return;
    if (list.length === 1) {
      navigate({ to: "/doc/$poNumber", params: { poNumber: list[0] } });
      return;
    }
    navigate({ to: "/docs", search: { po: list.join(",") } });
  };

  const total = cart.length + (value.trim() && !cart.includes(value.trim()) ? 1 : 0);

  return (
    <Card>
      <div className="flex items-center gap-2 mb-3">
        <Search className="w-4 h-4 text-primary" />
        <h2 className="font-semibold">เปิดเอกสารด้วยเลขคำสั่งซื้อ</h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">พิมพ์เลขคำสั่งซื้อ</label>
          <div className="flex gap-2">
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="เช่น 691091"
            />
            <Button variant="outline" size="icon" onClick={() => add()} disabled={!value.trim()}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            เลือกจากรายการ ({poList.length})
          </label>
          <div className="flex gap-2">
            <Select value="" onValueChange={(v) => add(v)}>
              <SelectTrigger>
                <SelectValue placeholder="เลือกเลขคำสั่งซื้อเพิ่มในตะกร้า" />
              </SelectTrigger>
              <SelectContent>
                {poList.map((po) => (
                  <SelectItem key={po} value={po}>
                    {po}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              onClick={() => {
                setCart(poList);
                setValue("");
              }}
              disabled={poList.length === 0}
            >
              <ListChecks className="w-4 h-4 mr-1" /> เลือกทุกเลขสั่งซื้อ
            </Button>
          </div>
        </div>
      </div>

      {cart.length > 0 && (
        <div className="mt-3 rounded-xl border bg-slate-50 p-3">
          <div className="text-xs font-medium text-muted-foreground mb-2">
            ตะกร้าเลขคำสั่งซื้อ ({cart.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {cart.map((po) => (
              <span
                key={po}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary text-xs font-medium pl-3 pr-1.5 py-1"
              >
                {po}
                <button
                  type="button"
                  onClick={() => remove(po)}
                  className="rounded-full hover:bg-primary/20 p-0.5"
                  aria-label={`ลบ ${po}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 h-7 text-xs"
            onClick={() => setCart([])}
          >
            ล้างตะกร้า
          </Button>
        </div>
      )}

      <Button className="w-full mt-4" onClick={open} disabled={total === 0}>
        {total > 1 ? `เปิด/พิมพ์ทุกคำสั่งซื้อ (${total})` : "เปิดเอกสาร"}{" "}
        <ArrowRight className="w-4 h-4 ml-1" />
      </Button>
    </Card>
  );
}

function MenuGrid() {
  const queryClient = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const runSync = async () => {
    setSyncing(true);
    const id = toast.loading("กำลังอัปเดตข้อมูลจาก Google Sheets...");
    try {
      const r = await syncFromGoogleSheets();
      await queryClient.invalidateQueries();
      toast.success("อัปเดตข้อมูลสำเร็จ", {
        id,
        description: `คำสั่งซื้อ ${r.poCount} รายการ · รายการยา ${r.total} แถว · จับคู่ได้ ${r.matched} · ไม่พบข้อมูล ${r.unmatched}`,
      });
    } catch (e) {
      toast.error("อัปเดตข้อมูลไม่สำเร็จ", {
        id,
        description: e instanceof Error ? e.message : "กรุณาลองใหม่อีกครั้ง",
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card>
      <h2 className="font-semibold mb-3">เมนูการทำงาน</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Button
          variant="outline"
          className="h-auto py-4 flex-col gap-2 whitespace-normal text-center"
          onClick={runSync}
          disabled={syncing}
        >
          <RefreshCw className={`w-5 h-5 text-primary ${syncing ? "animate-spin" : ""}`} />
          <span className="text-sm font-medium">
            {syncing ? "กำลังอัปเดต..." : "อัปเดต PO จาก Google Sheets"}
          </span>
        </Button>

        <Link to="/import" className="contents">
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 whitespace-normal text-center w-full"
          >
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium">นำเข้าไฟล์ Excel</span>
          </Button>
        </Link>

        <Link to="/report" className="contents">
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 whitespace-normal text-center w-full"
          >
            <ShoppingCart className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium">สร้างและออกรายงาน (โหมด ๒)</span>
          </Button>
        </Link>

        <Link to="/history" className="contents">
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 whitespace-normal text-center w-full"
          >
            <History className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium">ประวัติการใช้งาน</span>
          </Button>
        </Link>
      </div>
    </Card>
  );
}
