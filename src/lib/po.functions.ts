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
    const { updateItem, snapshotDocument } = await import("./po.server");
    await updateItem(data);
    if (data.poNumber) await snapshotDocument(data.poNumber, "แก้ไขรายการยา");
    return { ok: true };
  });


export const deletePoItem = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => ({ id: String(data.id) }))
  .handler(async ({ data }) => {
    const { deleteItem } = await import("./po.server");
    await deleteItem(data.id);
    return { ok: true };
  });

export const addPoItem = createServerFn({ method: "POST" })
  .inputValidator((data: { poNumber: string }) => ({
    poNumber: String(data.poNumber ?? ""),
  }))
  .handler(async ({ data }) => {
    const { addItem } = await import("./po.server");
    await addItem(data.poNumber);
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
    const { restoreDocumentVersion } = await import("./po.server");
    await restoreDocumentVersion(data.poNumber, data.version);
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
  return syncFromSheets();
});

export const getDocMetaFn = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchDocMeta } = await import("./po.server");
  return fetchDocMeta();
});
