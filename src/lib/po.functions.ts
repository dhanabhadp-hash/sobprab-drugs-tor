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
    const { fetchPurchaseOrderDocument } = await import("./po.server");
    return fetchPurchaseOrderDocument(data.poNumber);
  });

export const importPurchaseOrders = createServerFn({ method: "POST" })
  .inputValidator((data: { rows: ImportRow[] }) => ({
    rows: Array.isArray(data.rows) ? data.rows.slice(0, 5000) : [],
  }))
  .handler(async ({ data }) => {
    const { importRows } = await import("./po.server");
    return importRows(data.rows);
  });

export const savePoItem = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id: string;
      name: string;
      form: string;
      strength: string;
      spec: string;
      saveToCatalog?: boolean;
    }) => ({
      id: String(data.id),
      name: String(data.name ?? ""),
      form: String(data.form ?? ""),
      strength: String(data.strength ?? ""),
      spec: String(data.spec ?? ""),
      saveToCatalog: Boolean(data.saveToCatalog),
    }),
  )
  .handler(async ({ data }) => {
    const { updateItem } = await import("./po.server");
    await updateItem(data);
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
