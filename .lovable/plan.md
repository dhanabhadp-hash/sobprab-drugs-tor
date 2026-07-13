### DRUGS TOR — เอกสารคุณลักษณะเฉพาะเวชภัณฑ์ยา

สร้างเว็บแอปดึงข้อมูลจาก Google Sheets (PO_DRUGS_TOR) แล้วเรนเดอร์เป็นเอกสารราชการพร้อมพิมพ์/ส่งออก PDF ผ่าน `window.print()`

## 1. Google Sheets Integration

- ใช้ **Google Sheets connector ของ Lovable** ผ่าน gateway (server function)
- Spreadsheet ID: `176wjlrsGNQHq5SXArudYXVgPst79TY8noirRevfXqYA`
- สองแท็บ:
  - **PO_DRUGS_TOR** (ข้อมูลรายการยา) — คอลัมน์: A=เลขคำสั่งซื้อ (คีย์), C=ชื่อเวชภัณฑ์ยา, D=รูปแบบ, E=ความแรง, F=คุณลักษณะเฉพาะ (คอลัมน์ B ข้าม)
  - **META** (ข้อมูลคงที่) — กรรมการ 3 คน (ชื่อ/ตำแหน่ง), เบอร์โทร, วันที่ออกรายงาน, Version

## 2. Server functions (`src/lib/sheets.functions.ts`)

- `listPurchaseOrders()` → GET `/v4/spreadsheets/{id}/values/PO_DRUGS_TOR!A2:A` → คืนรายการเลข PO ไม่ซ้ำสำหรับ dropdown
- `getPurchaseOrder({ poNumber })` → GET `values:batchGet` ranges = `PO_DRUGS_TOR!A2:F` + `META!A1:B20` → กรองแถวที่ตรงกับ PO และคืน `{ poNumber, refNo, items[], meta }`
- เรียกผ่าน `standard_connectors--connect` (`google_sheets`) เพื่อ link connection → ใช้ `LOVABLE_API_KEY` + `GOOGLE_SHEETS_API_KEY` เรียก `https://connector-gateway.lovable.dev/google_sheets/v4/...`

## 3. UI Flow

- Route `/` — เปิดหน้า → แสดง **Modal** (shadcn Dialog) ทันที
  - Input: กรอกเลขคำสั่งซื้อ + ปุ่ม Enter
  - Combobox: dropdown เลือกจากรายการ PO ที่มีอยู่ (โหลดผ่าน `useSuspenseQuery`)
- เมื่อเลือก → navigate ไป `/doc/$poNumber` (deep-linkable, พิมพ์ซ้ำได้)
- Route `/doc/$poNumber` — loader ดึงข้อมูล → render เอกสาร

## 4. Layout เอกสาร (A4, TH SarabunPSK 16pt)

โครงสร้าง HTML print-first, ใช้ CSS `@page A4` + `size: A4`:

- **Header (repeat ทุกหน้าตอนพิมพ์ ผ่าน `<thead>` ในตารางหลัก)**
  - ซ้าย: โลโก้ SOP PRAP HOSPITAL
  - กลาง: "ขอบเขตและรายละเอียดคุณลักษณะเฉพาะ / จัดซื้อเวชภัณฑ์ยา จำนวน ๑ รายการ / โรงพยาบาลสบปราบ"
  - ขวา: QR code (สร้างจาก `qrcode` lib encode payload = เลข PO + URL) + เลขอ้างอิง + เลขหน้า `หน้า X/Y`
- **Sub-header** — ข้อความบังคับ 5 บรรทัด (ย่อหน้าตามต้นฉบับ) + "๑.ความต้องการ..."
- **ตารางรายการยา** — คอลัมน์: รายการ / รูปแบบ / ความแรง / คุณลักษณะเฉพาะทางเวชภัณฑ์ยา
  - หัวตารางใช้ `<thead>` เพื่อ repeat ทุกหน้า
- **Footer (หน้าสุดท้ายเท่านั้น)**
  - ข้อความบังคับ ๒–๕ (คุณสมบัติผู้เสนอราคา, ระยะเวลาส่งมอบ, เงื่อนไข ๕.๑–๕.๓)
  - "คณะกรรมการจัดทำร่างขอบเขตคุณลักษณะเฉพาะ"
  - ส่วนลงนาม 3 คอลัมน์ (ประธาน + กรรมการ 2)
  - บรรทัดล่าง: กลุ่มงาน/โทร, วันที่ออกรายงาน, Version

เทคนิคทำ footer เฉพาะหน้าสุดท้าย: วาง block footer เป็น element ปกติหลังตาราง — CSS `break-inside: avoid`; ส่วน header/table-header จะทำซ้ำอัตโนมัติผ่าน `<thead>`

## 5. Print CSS

```css
@page { size: A4; margin: 15mm; }
@media print {
  body { font-family: 'TH SarabunPSK', serif; font-size: 16pt; }
  .no-print { display: none; }
  thead { display: table-header-group; }
  .page-counter::after { content: counter(page) "/" counter(pages); }
}
```

- โหลด TH SarabunPSK จาก Google Fonts CDN (`<link>` ใน `__root.tsx` head)
- ปุ่ม "พิมพ์ / Export PDF" (คลาส `no-print`) → `window.print()`

## 6. ไฟล์ที่จะสร้าง/แก้ไข

- `src/routes/__root.tsx` — เพิ่ม `<link>` TH SarabunPSK + head metadata (title="DRUGS TOR — โรงพยาบาลสบปราบ")
- `src/routes/index.tsx` — Modal เลือก PO
- `src/routes/doc.$poNumber.tsx` — หน้าเอกสาร + head metadata
- `src/lib/sheets.functions.ts` — server functions
- `src/components/document/DocumentHeader.tsx`, `DocumentTable.tsx`, `DocumentFooter.tsx`, `SignatureBlock.tsx`
- `src/components/PoSelectorModal.tsx`
- `src/styles.css` — print styles + font
- `src/assets/logo-*.png` — โลโก้ (จากไฟล์ที่ผู้ใช้อัปโหลด)
- `bun add qrcode @types/qrcode`

## หมายเหตุ

- ต้อง link Google Sheets connector ก่อน — จะเรียก `standard_connectors--connect` เพื่อให้ผู้ใช้เลือก connection
- ชีตต้องแชร์ให้บัญชี Google ที่ใช้ connect เข้าถึงได้
- QR payload จะ encode เป็น JSON `{poNumber, refNo, url}` — ถ้าต้องการรูปแบบอื่นแจ้งได้