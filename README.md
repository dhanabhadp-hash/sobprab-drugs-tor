# Drug TOR

สร้างเว็บแอปพลิเคชันเพื่อสร้างเอกสารราชการ คุณลักษณะเฉพาะเวชภัณฑ์ยา "DRUGS TOR."



โดยใช้ Google Sheets เป็นฐานข้อมูล และใช้เฟรมเวิร์ก Lovabl สำหรับการแสดงผล



เงื่อนไขการทำงาน:

1. ใช้เลขคำสั่งซื้อเป็นคีย์หลักในการดึงข้อมูลจาก Google Sheets (PO_DRUGS_TOR)

https://docs.google.com/spreadsheets/d/176wjlrsGNQHq5SXArudYXVgPst79TY8noirRevfXqYA/edit?usp=drivesdk

2. เมื่อผู้ใช้เปิดหน้าเว็บ ให้แสดง Pop-up หรือ Modal:

   - ช่องกรอกเลขคำสั่งซื้อ

   - หรือ Dropdown เลือกเลขคำสั่งซื้อที่มีอยู่ในฐานข้อมูล

3. เมื่อผู้ใช้กด Enter หรือเลือกเลขคำสั่งซื้อ:

   - ระบบเรียก Google Sheets API → ดึงข้อมูลรายการยาและรายละเอียดทั้งหมด

   - แสดงผลข้อมูลในหน้าเว็บทันที

4. ข้อมูลที่แสดงต้องจัดรูปแบบเป็นเอกสารราชการ: (ตามรูปภาพที่แนบ)

   - Header: โลโก้, หัวเรื่อง, เลขหน้า/หน้าทั้งหมด, QR code (generatorจากข้อมูลในเอกสาร), เลขที่อ้างอิง

   - Sub-header: ข้อความบังคับ 



   - รายละเอียดเนื้อหา: ตาราง ลำดับ/ชื่อเวชภัณฑ์/ความแรง/รูปแบบ/คุณลักษณะเฉพาะ



   - Footer: ข้อความบังคับ , ส่วนลงนามคณะกรรมการ, วันที่ทำรายการ, ประวัติเวอร์ชัน, ประวัติการสั่งพิมพ์



5. เงื่อนไขการพิมพ์:

   - ขนาดกระดาษ A4

   - ฟอนต์ TH SarabunPSK ขนาด 16

   - ถ้ามีหลายหน้า → Header ทำซ้ำเฉพาะหัวตาราง, Footer อยู่เฉพาะหน้าสุดท้าย

6. ระบบต้องรองรับการ Export เป็น PDF และพร้อมสำหรับการพิมพ์บนหน้าเว็พแอพทันที

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://sobprab-drugs-tor.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7e177d5c-d505-4804-a616-bdc2f8cd4732).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
