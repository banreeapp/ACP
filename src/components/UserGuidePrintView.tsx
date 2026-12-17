import { Printer, X } from 'lucide-react';
import { HospitalEmblem } from './HospitalEmblem';

export function UserGuidePrintView({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto py-6 px-4 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Screen Toolbar */}
      <div className="no-print max-w-[210mm] mx-auto mb-4 bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            คู่มือการใช้งานและแนวทางการนำไปใช้ในสถานบริการอื่น (A4)
          </h3>
          <p className="text-xs text-slate-500">
            กดพิมพ์แล้วเลือก Save as PDF เพื่อบันทึกเป็นไฟล์คู่มือสำหรับแจกจ่ายบุคลากรและโรงพยาบาลเครือข่าย
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ / บันทึก PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
            aria-label="ปิดหน้าต่างพิมพ์"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <article className="print-only-sheet max-w-[210mm] mx-auto bg-white shadow-lg border border-slate-200 px-10 py-8 text-slate-900 text-[12px] leading-relaxed space-y-5">
        <header className="border-b border-slate-300 pb-4 flex items-center gap-4">
          <HospitalEmblem className="w-12 h-12 shrink-0" />
          <div>
            <h1 className="text-base font-bold text-slate-900">
              คู่มือการใช้งานระบบ Advance Care Planning (ACP) Documentation
            </h1>
            <p className="text-xs text-slate-600">
              โรงพยาบาลดอนพุด จังหวัดสระบุรี และแนวทางการนำไปประยุกต์ใช้ในสถานบริการสาธารณสุขอื่น
            </p>
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-teal-900 border-b border-slate-200 pb-1">
            ส่วนที่ 1 : บทบาทผู้ใช้งานและการเข้าสู่ระบบ
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-slate-700">
            <li>
              <strong>ผู้ดูแลระบบ (Admin):</strong> อนุมัติสิทธิ์บุคลากรในเครือข่าย เพิ่ม/ลบหน่วยบริการ
              นำเข้ากู้คืนข้อมูลสำรองแบบเขียนทับรายการเดิม และกู้คืนเอกสารที่เก็บถาวร
            </li>
            <li>
              <strong>แพทย์ / พยาบาล / จนท. รพ.สต. (Staff):</strong> บันทึกและแก้ไขแบบฟอร์ม ACP ทั้ง 2 แบบ
              ลงลายมือชื่อดิจิทัลบนหน้าจอ พิมพ์ A4 / PDF ส่งออก Excel / CSV และสำรองข้อมูล JSON
            </li>
            <li>
              <strong>การเข้าใช้งานครั้งแรก:</strong> ลงชื่อเข้าใช้ด้วยบัญชี Google ระบุชื่อ-สกุล
              หน่วยบริการต้นสังกัด และวิชาชีพ แล้วแจ้งผู้ดูแลระบบเพื่ออนุมัติสิทธิ์
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-teal-900 border-b border-slate-200 pb-1">
            ส่วนที่ 2 : ขั้นตอนการบันทึกเอกสาร ACP และการลงลายมือชื่อดิจิทัล
          </h2>
          <ol className="list-decimal pl-5 space-y-1 text-slate-700">
            <li>
              <strong>เลือกแบบฟอร์มให้เหมาะกับผู้ป่วย:</strong> ใช้แบบฟอร์มสีเขียว (&ldquo;สำหรับผู้ป่วย&rdquo;)
              เมื่อผู้ป่วยมีสติสัมปชัญญะสมบูรณ์ หรือใช้แบบฟอร์มสีฟ้า (&ldquo;สำหรับผู้ตัดสินใจแทนผู้ป่วย&rdquo;)
              พร้อมประเมินเกณฑ์ความสามารถในการตัดสินใจ 4 ข้อ
            </li>
            <li>
              <strong>บันทึกข้อมูลทั่วไปและผู้เข้าร่วมสนทนา:</strong> เลือกหน่วยบริการที่ให้คำแนะนำ
              ระบุข้อมูลผู้ป่วย โรคประจำตัว สิทธิการรักษา และผู้เข้าร่วมสนทนา
            </li>
            <li>
              <strong>ระบุความประสงค์การรักษา (ข้อ 1–8):</strong> เลือกระดับความต้องการในแต่ละหัตถการ
              สถานที่ช่วงสุดท้าย (บ้าน / โรงพยาบาล / อื่นๆ) และความต้องการด้านจิตวิญญาณ
            </li>
            <li>
              <strong>ลงลายมือชื่อดิจิทัลและพิมพ์ A4:</strong> ให้ผู้ป่วยหรือผู้ตัดสินใจแทนและพยานลงนามบนหน้าจอ
              (กดขยายเต็มจอได้เมื่อใช้แท็บเล็ต) จากนั้นกด &ldquo;บันทึกและพิมพ์ A4&rdquo; เพื่อมอบสำเนาให้ครอบครัวและเก็บในเวชระเบียน
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-teal-900 border-b border-slate-200 pb-1">
            ส่วนที่ 3 : การสำรองข้อมูลและการบำรุงรักษาระบบ
          </h2>
          <p className="text-slate-700">
            ผู้รับผิดชอบควรดาวน์โหลดไฟล์สำรองข้อมูลฉบับเต็ม (.json) จากเมนู{' '}
            <strong>สำรอง/จัดการข้อมูล</strong> เป็นประจำทุกสัปดาห์ (รวมข้อมูลผู้ป่วย ลายเซ็นดิจิทัล และรายชื่อ รพ.สต.)
            และใช้แถบ <strong>ครบกำหนดทบทวน (&gt;6 เดือน)</strong> เพื่อติดตามทบทวนแผนการดูแลร่วมกับผู้ป่วยและครอบครัว
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-teal-900 border-b border-slate-200 pb-1">
            ส่วนที่ 4 : แนวทางการนำไปใช้ในสถานบริการอื่น
          </h2>
          <div className="space-y-2 text-slate-700">
            <p>
              <strong>1. เข้าร่วมเครือข่ายเดียวกัน (CUP / อำเภอเดียวกัน):</strong> เพิ่มชื่อหน่วยบริการในเมนู{' '}
              <em>หน่วยบริการ / รพ.สต.</em> ให้บุคลากรลงชื่อเข้าใช้ด้วย Google และอนุมัติสิทธิ์ในเมนู{' '}
              <em>บุคลากรและสิทธิ์</em>
            </p>
            <p>
              <strong>2. ติดตั้งแยกอิสระสำหรับโรงพยาบาลต่างพื้นที่ (Standalone Deployment):</strong>{' '}
              คัดลอกซอร์สโค้ดไปเชื่อมต่อกับโปรเจกต์ Firebase ใหม่ (เปิด Cloud Firestore และ Google Sign-In)
              จากนั้นปรับแก้ 4 จุดหลัก ได้แก่:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>ชื่อโรงพยาบาลและโลโก้: <code className="font-mono">index.html</code>, <code className="font-mono">metadata.json</code>, <code className="font-mono">AcpPrintView.tsx</code></li>
              <li>รายชื่อ รพ. และ รพ.สต. ตั้งต้น: <code className="font-mono">src/constants/facilities.ts</code></li>
              <li>อีเมลผู้ดูแลระบบตั้งต้น: <code className="font-mono">BOOTSTRAP_ADMIN_EMAIL</code> ใน <code className="font-mono">src/firebase.ts</code> และ <code className="font-mono">firestore.rules</code></li>
              <li>การเชื่อมต่อและกฎความปลอดภัย: <code className="font-mono">firebase-applet-config.json</code> และ Deploy <code className="font-mono">firestore.rules</code></li>
            </ul>
          </div>
        </section>
      </article>
    </div>
  );
}
