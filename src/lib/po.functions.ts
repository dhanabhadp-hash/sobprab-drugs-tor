import { createServerFn } from "@tanstack/react-start";
import type { DocMeta, DrugItem, ImportRow } from "./po.server";

export type { DocMeta, DrugItem, ImportRow };

export const listPurchaseOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchPurchaseOrderList } = await import("./po.server");
  return fetchPurchaseOrderList();
});

export const getPurchaseOrder = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumber: string }) => ({
    poNumber: String(data.poNumber ?? "").trim(),
  }))
  .handler(async ({ data }) => {
    const { fetchDocumentWithFallback, logActivity } = await import("./po.server");
    const doc = await fetchDocumentWithFallback(data.poNumber);
    await logActivity({
      action: "เปิดเอกสาร",
      poNumber: data.poNumber,
      detail: doc.fallback ? "เรียกจากเวอร์ชันสำรอง" : "",
      itemCount: doc.items.length,
    });
    return doc;
  });

export const getPurchaseOrders = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumbers: string[] }) => ({
    poNumbers: (Array.isArray(data.poNumbers) ? data.poNumbers : [])
      .map((p) => String(p ?? "").trim())
      .filter(Boolean)
      .slice(0, 500),
  }))
  .handler(async ({ data }) => {
    const { fetchDocumentWithFallback, logActivity } = await import("./po.server");
    const docs = [];
    for (const po of data.poNumbers) docs.push(await fetchDocumentWithFallback(po));
    await logActivity({
      action: "เปิดเอกสารหลายคำสั่งซื้อ",
      detail: data.poNumbers.join(", ").slice(0, 500),
      itemCount: docs.reduce((n, d) => n + d.items.length, 0),
    });
    return docs;
  });

export const importPurchaseOrders = createServerFn({ method: "POST" })
  .inputValidator((data: { rows: ImportRow[] }) => ({
    rows: Array.isArray(data.rows) ? data.rows.slice(0, 5000) : [],
  }))
  .handler(async ({ data }) => {
    const { importRows, snapshotDocument, logActivity } = await import("./po.server");
    const result = await importRows(data.rows);
    for (const po of result.poNumbers) await snapshotDocument(po, "นำเข้าไฟล์ Excel");
    await logActivity({
      action: "นำเข้าไฟล์ Excel",
      detail: `คำสั่งซื้อ ${result.poNumbers.length} รายการ · จับคู่ได้ ${result.matched} · ไม่พบข้อมูล ${result.unmatched}`,
      itemCount: result.total,
    });
    return result;
  });

export const savePoItem = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id: string;
      poNumber?: string;
      name: string;
      form: string;
      strength: string;
      spec: string;
      saveToCatalog?: boolean;
    }) => ({
      id: String(data.id),
      poNumber: String(data.poNumber ?? ""),
      name: String(data.name ?? ""),
      form: String(data.form ?? ""),
      strength: String(data.strength ?? ""),
      spec: String(data.spec ?? ""),
      saveToCatalog: Boolean(data.saveToCatalog),
    }),
  )
  .handler(async ({ data }) => {
    const { updateItem, snapshotDocument, logActivity } = await import("./po.server");
    await updateItem(data);
    if (data.poNumber) await snapshotDocument(data.poNumber, "แก้ไขรายการยา");
    await logActivity({
      action: "แก้ไขรายการยา",
      poNumber: data.poNumber,
      detail: `${data.name} ${data.strength}`.trim() + (data.saveToCatalog ? " · บันทึกลงคลังข้อมูลยา" : ""),
      itemCount: 1,
    });
    return { ok: true };
  });


export const deletePoItem = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => ({ id: String(data.id) }))
  .handler(async ({ data }) => {
    const { deleteItem, logActivity } = await import("./po.server");
    await deleteItem(data.id);
    await logActivity({ action: "ลบรายการยา", itemCount: 1 });
    return { ok: true };
  });

export const addPoItem = createServerFn({ method: "POST" })
  .inputValidator((data: { poNumber: string }) => ({
    poNumber: String(data.poNumber ?? ""),
  }))
  .handler(async ({ data }) => {
    const { addItem, logActivity } = await import("./po.server");
    await addItem(data.poNumber);
    await logActivity({ action: "เพิ่มรายการยา", poNumber: data.poNumber, itemCount: 1 });
    return { ok: true };
  });

export const getCatalogStats = createServerFn({ method: "GET" }).handler(async () => {
  const { countCatalog } = await import("./po.server");
  return { count: await countCatalog() };
});

export const listDocVersions = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumber: string }) => ({ poNumber: String(data.poNumber ?? "") }))
  .handler(async ({ data }) => {
    const { listDocumentVersions } = await import("./po.server");
    return listDocumentVersions(data.poNumber);
  });

export const getDocVersion = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumber: string; version: number }) => ({
    poNumber: String(data.poNumber ?? ""),
    version: Number(data.version ?? 0),
  }))
  .handler(async ({ data }) => {
    const { fetchDocumentVersion } = await import("./po.server");
    return fetchDocumentVersion(data.poNumber, data.version);
  });

export const restoreDocVersion = createServerFn({ method: "POST" })
  .inputValidator((data: { poNumber: string; version: number }) => ({
    poNumber: String(data.poNumber ?? ""),
    version: Number(data.version ?? 0),
  }))
  .handler(async ({ data }) => {
    const { restoreDocumentVersion, logActivity } = await import("./po.server");
    await restoreDocumentVersion(data.poNumber, data.version);
    await logActivity({
      action: "เรียกคืนเวอร์ชันเอกสาร",
      poNumber: data.poNumber,
      detail: `เวอร์ชัน ${data.version}`,
    });
    return { ok: true };
  });

export const listCatalogItems = createServerFn({ method: "GET" })
  .inputValidator((data?: { query?: string }) => ({
    query: String(data?.query ?? ""),
  }))
  .handler(async ({ data }) => {
    const { searchCatalog } = await import("./po.server");
    return searchCatalog(data.query, 2000);
  });

export const syncFromGoogleSheets = createServerFn({ method: "POST" }).handler(async () => {
  const { syncFromSheets } = await import("./sheets-sync.server");
  const { logActivity } = await import("./po.server");
  const r = await syncFromSheets();
  await logActivity({
    action: "อัปเดตจาก Google Sheets",
    detail: `คำสั่งซื้อ ${r.poCount} รายการ · จับคู่ได้ ${r.matched} · ไม่พบข้อมูล ${r.unmatched}`,
    itemCount: r.total,
  });
  return r;
});

export const logPrintActivity = createServerFn({ method: "POST" })
  .inputValidator((data: { poNumbers?: string[]; mode?: string; itemCount?: number }) => ({
    poNumbers: (Array.isArray(data.poNumbers) ? data.poNumbers : [])
      .map((p) => String(p ?? "").trim())
      .filter(Boolean)
      .slice(0, 200),
    mode: String(data.mode ?? ""),
    itemCount: Number(data.itemCount ?? 0),
  }))
  .handler(async ({ data }) => {
    const { logActivity } = await import("./po.server");
    await logActivity({
      action: "พิมพ์เอกสาร",
      poNumber: data.poNumbers.length === 1 ? data.poNumbers[0] : "",
      detail: data.poNumbers.length > 1 ? data.poNumbers.join(", ").slice(0, 500) : data.mode,
      itemCount: data.itemCount,
    });
    return { ok: true };
  });

export const listActivityLog = createServerFn({ method: "GET" }).handler(async () => {
  const { listActivity } = await import("./po.server");
  return listActivity(200);
});

export const getDocMetaFn = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchDocMeta } = await import("./po.server");
  return fetchDocMeta();
});
