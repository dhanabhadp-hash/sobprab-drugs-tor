import { useEffect, useState } from "react";
import QRCode from "qrcode";
import logoHospital from "@/assets/logo-hospital.png";
import type { DrugItem, DocMeta } from "@/lib/po.functions";

interface Props {
  poNumber: string;
  items: DrugItem[];
  meta: DocMeta;
  onEdit?: (item: DrugItem) => void;
}

export function DrugDocument({ poNumber, items, meta, onEdit }: Props) {
  const [qr, setQr] = useState<string>("");
  const hasPo = Boolean(String(poNumber ?? "").trim());
  useEffect(() => {
    if (!hasPo) {
      setQr("");
      return;
    }
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/doc/${poNumber}`
        : `/doc/${poNumber}`;
    QRCode.toDataURL(url, { margin: 0, width: 80 }).then(setQr).catch(() => {});
  }, [poNumber, hasPo]);

  const count = items.length || 1;

  return (
    <div className="thai-doc doc-page">
      {/* HEADER */}
      <header className="mb-2">
        <div className="grid grid-cols-[110px_1fr_70px] items-center gap-2">
          <img
            src={logoHospital}
            alt="โรงพยาบาลสบปราบ"
            className="w-[110px] max-h-[52px] h-auto object-contain object-left"
          />
          <div className="text-center leading-tight">
            <div className="doc-title font-semibold whitespace-nowrap">
              ขอบเขตและรายละเอียดคุณลักษณะเฉพาะ
            </div>
            <div>
              จัดซื้อเวชภัณฑ์ยา จำนวน {toThaiNumeral(count)} รายการ
            </div>
            <div>{meta.hospitalName}</div>
          </div>
          <div className="flex flex-col items-end">
            {hasPo ? (
              <>
                {qr ? (
                  <img src={qr} alt="QR" className="w-[60px] h-[60px]" />
                ) : (
                  <div className="w-[60px] h-[60px] border border-black" />
                )}
                <div className="border border-black rounded-full px-2 py-0.5 mt-1 text-[10pt]">
                  {toThaiNumeral(poNumber)}
                </div>
              </>
            ) : (
              <div className="w-[60px] h-[86px]" />
            )}
          </div>
        </div>
        <hr className="border-t border-black mt-2" />
      </header>

      {/* SUB-HEADER: mandatory paragraph */}
      <section className="mt-1">
        <p className="doc-indent">
          ตามระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ.๒๕๖๐ ข้อ ๒๑ ในการซื้อการจ้าง ที่มิใช่ก่อสร้างให้หัวหน้าหน่วยงานภาครัฐแต่งตั้งคณะกรรมการขึ้นมาคณะหนึ่ง หรือให้เจ้าหน้าที่หรือบุคคลใดบุคคลหนึ่งรับผิดชอบในการจัดทำร่างขอบเขตของงานหรือรายละเอียดคุณลักษณะของพัสดุที่จะซื้อหรือจ้างรวมทั้งกำหนดหลักเกณฑ์พิจารณาคัดเลือกข้อเสนอด้วย และได้แต่งตั้งให้ ข้าพเจ้าผู้มีรายชื่อแนบท้ายนี้เป็นคณะกรรมการกำหนดคุณลักษณะเฉพาะของพัสดุนั้น
        </p>
        <p className="doc-indent mt-1">
          จึงขอกำหนดขอบเขตและรายละเอียดคุณลักษณะเฉพาะ ดังต่อไปนี้
        </p>
        <p className="mt-1">
          <span className="font-semibold">๑.ความต้องการ :</span>{" "}
          เพื่อใช้ให้บริการรองรับผู้ป่วยที่มารับบริการและการใช้งานได้อย่างมีประสิทธิภาพ
        </p>
      </section>

      {/* MAIN TABLE */}
      <table className="doc-table mt-2">
        <thead>
          <tr>
            <th style={{ width: "6%" }}>ลำดับ</th>
            <th style={{ width: "20%" }}>ชื่อเวชภัณฑ์</th>
            <th style={{ width: "10%" }}>รูปแบบ</th>
            <th style={{ width: "12%" }}>ความแรง</th>
            <th>คุณลักษณะเฉพาะทางเวชภัณฑ์ยา</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-center italic">
                ไม่พบข้อมูลรายการยาสำหรับเลขคำสั่งซื้อนี้
              </td>
            </tr>
          ) : (
            items.map((it, i) => (
              <tr key={it.id ?? i}>
                <td className="text-center">
                  {toThaiNumeral(i + 1)}
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(it)}
                      className="no-print block mx-auto mt-0.5 text-[9pt] underline text-blue-700"
                    >
                      แก้ไข
                    </button>
                  )}
                </td>
                <td className="text-center">{it.name}</td>
                <td className="text-center">{it.form}</td>
                <td className="text-center">{it.strength}</td>
                <td>
                  <div style={{ whiteSpace: "pre-wrap" }}>
                    {it.spec || (
                      <span className="italic text-[9pt]">(ยังไม่มีข้อมูลคุณลักษณะเฉพาะ)</span>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* FOOTER: mandatory clauses + signatures + version */}
      <section className="doc-footer mt-3">
        <p>
          <span className="font-semibold">๒. คุณสมบัติผู้เสนอราคา :</span>{" "}
          เป็นบุคคลธรรมดา หรือนิติบุคคลที่มีอาชีพขาย พัสดุที่ต้องการจัดซื้อจัดจ้างในครั้งนี้
        </p>
        <p>
          <span className="font-semibold">๓.ระยะเวลาส่งมอบพัสดุ :</span>{" "}
          ส่งมอบพัสดุภายใน ๙๐ วันทำการนับแต่วันที่ลงนามสัญญาหรือข้อตกลงเป็นหนังสือ
        </p>
        <p>
          <span className="font-semibold">๔.หลักเกณฑ์การพิจารณาคัดเลือกข้อเสนอ :</span>{" "}
          เกณฑ์ราคา
        </p>
        <p className="font-semibold">๕.เงื่อนไขและคุณสมบัติเพิ่มเติม :</p>
        <p className="doc-indent-2">
          ๕.๑ พัสดุตามความต้องการข้อที่ ๑ ต้องส่งมอบพัสดุที่ผลิตภายในประเทศ ให้หัวหน้าหน่วยงานก่อนเป็นอันดับแรกโดยบรรจุภัณฑ์หรือหีบห่อระบุว่า ผลิตโดยบุคคลธรรมดาหรือนิติบุคคลภายในประเทศในกรณีพัสดุไม่มีบรรจุภัณฑ์หรือหีบห่อ ให้แสดงหลักฐานการรองรับว่ามีการผลิตในประเทศไทย
        </p>
        <p className="doc-indent-2">
          ๕.๒ ในกรณีร้านค้า / ห้าง / บริษัท ไม่สามารถจัดหาพัสดุที่ผลิตภายในประเทศให้กับหน่วยงานได้ตามข้อ ๕.๑ เนื่องจาก ร้านค้า / ห้าง / บริษัท ไม่ได้จำหน่ายสินค้ายี่ห้อที่ไม่ได้ผลิตในประเทศหรือพัสดุดังกล่าวไม่เพียงพอต่อความต้องการและร้านค้าไม่สามารถจัดหาให้หน่วยงานได้หรือพัสดุไม่สามารถหาหลักฐานเพื่อแสดงการรับรองว่ามีการผลิตภายในประเทศ ร้านค้า / ห้าง / บริษัท สามารถจัดหาพัสดุที่ไม่ได้ผลิตภายในประเทศส่งมอบแก่หน่วยงานตามรายละเอียดคุณลักษณะเฉพาะของพัสดุ ข้อ ๑ ได้ โดยให้ ร้านค้า / ห้าง / บริษัท จัดทำเสนอราคาพร้อมระบุยี่ห้อของพัสดุมาให้หัวหน้าหน่วยงานของรัฐพิจารณาให้ความเห็นชอบตามหนังสือกรมบัญชีกลาง ด่วนที่สุด    กค. (กวจ) ๐๔๐๕.๒/ว.๗๘ ลงวันที่ ๓๑ มกราคม ๒๕๖๕
        </p>
        <p className="doc-indent-2">
          ๕.๓ ในกรณีส่งเสริมสินค้าผู้ประกอบการ SMEs ให้แนบใบขึ้นทะเบียนผู้ประกอบการวิสาหกิจขนาดกลางและขนาดย่อม (SMEs)
        </p>

        <p className="text-center italic mt-4">
          คณะกรรมการจัดทำร่างขอบเขตคุณลักษณะเฉพาะ
        </p>

        <div className="flex flex-row justify-around items-start gap-4 mt-10">
          <SignatureBlock name={meta.chair.name} role={meta.chair.role} />
          {meta.committee.map((c, i) => (
            <SignatureBlock key={i} name={c.name} role={c.role} />
          ))}
        </div>

        <div className="doc-bottom mt-8">
          <div>{meta.contactLine}</div>
          <div className="flex justify-between">
            <div>{meta.reportDate}</div>
            <div className="whitespace-nowrap">{meta.version}</div>
          </div>
        </div>
      </section>
    </div>
  );
}

function SignatureBlock({ name, role }: { name: string; role: string }) {
  return (
    <div className="text-center flex-1">
      <div className="mt-1">ลงชื่อ ....................................</div>
      <div className="mt-1">{name}</div>
      <div>{role}</div>
    </div>
  );
}

function toThaiNumeral(input: string | number): string {
  const digits = "๐๑๒๓๔๕๖๗๘๙";
  return String(input).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}