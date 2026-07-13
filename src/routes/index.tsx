import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useState, Suspense } from "react";
import { listPurchaseOrders } from "@/lib/sheets.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Loader2 } from "lucide-react";

const poListQuery = queryOptions({
  queryKey: ["po-list"],
  queryFn: () => listPurchaseOrders(),
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(poListQuery),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-lg w-full text-center space-y-4">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <FileText className="w-8 h-8 text-primary" />
          </div>
        </div>
        <h1 className="text-2xl font-bold">DRUGS TOR</h1>
        <p className="text-muted-foreground">
          ระบบสร้างเอกสารขอบเขตและรายละเอียดคุณลักษณะเฉพาะเวชภัณฑ์ยา<br />
          โรงพยาบาลสบปราบ
        </p>
      </div>
      <Suspense fallback={null}>
        <PoSelectorModal />
      </Suspense>
    </div>
  );
}

function PoSelectorModal() {
  const { data: poList } = useSuspenseQuery(poListQuery);
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState("");

  const submit = () => {
    const v = value.trim();
    if (!v) return;
    setOpen(false);
    navigate({ to: "/doc/$poNumber", params: { poNumber: v } });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>เลือกเลขคำสั่งซื้อ</DialogTitle>
          <DialogDescription>
            กรอกเลขคำสั่งซื้อหรือเลือกจากรายการที่มีอยู่ใน Google Sheets
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium">เลขคำสั่งซื้อ</label>
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="เช่น 691091"
            />
          </div>

          <div className="text-center text-xs text-muted-foreground">— หรือ —</div>

          <div>
            <label className="text-sm font-medium">เลือกจากรายการ ({poList.length})</label>
            <Select value={value} onValueChange={setValue}>
              <SelectTrigger>
                <SelectValue placeholder="เลือกเลขคำสั่งซื้อ" />
              </SelectTrigger>
              <SelectContent>
                {poList.map((po) => (
                  <SelectItem key={po} value={po}>
                    {po}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button className="w-full" onClick={submit} disabled={!value.trim()}>
            เปิดเอกสาร
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
