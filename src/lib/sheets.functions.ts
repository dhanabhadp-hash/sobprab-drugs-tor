import { createServerFn } from "@tanstack/react-start";
import {
  fetchPurchaseOrderDocument,
  fetchPurchaseOrderList,
  type DocMeta,
  type DrugItem,
} from "./sheets.server";

export type { DocMeta, DrugItem };

export const listPurchaseOrders = createServerFn({ method: "GET" }).handler(
  async () => fetchPurchaseOrderList(),
);

export const getPurchaseOrder = createServerFn({ method: "GET" })
  .inputValidator((data: { poNumber: string }) => ({
    poNumber: String(data.poNumber ?? "").trim(),
  }))
  .handler(async ({ data }) => fetchPurchaseOrderDocument(data.poNumber));