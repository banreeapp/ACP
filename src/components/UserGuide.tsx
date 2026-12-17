import { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Printer,
  RotateCcw,
  Share2,
  ShieldCheck,
} from 'lucide-react';

type GuideTab = 'usage' | 'adoption' | 'checklist';

interface ChecklistItem {
  id: string;
  category: 'technical' | 'clinical';
  title: string;
  detail: string;
}

const ADOPTION_CHECKLIST: ChecklistItem[] = [
  {
    id: 'fb-project',
    category: 'technical',
    title: 'สร้างโปรเจกต์ Firebase และเปิดใช้งาน Firestore + Google Sign-In',
    detail: 'ตั้งค่า Authentication (Google Provider) และสร้างฐานข้อมูล Cloud Firestore ใน region ที่เหมาะสม',
  },
  {
    id: 'fb-rules',
    category: 'technical',
    title: 'ปรับอีเมลผู้ดูแลระบบตั้งต้นและ Deploy ไฟล์ firestore.rules',
    detail: 'แก้ BOOTSTRAP_ADMIN_EMAIL ใน src/firebase.ts และอีเมลใน firestore.rules ให้ตรงกับบัญชีผู้ดูแลของโรงพยาบาล',
  },
  {
    id: 'branding',
    category: 'technical',
    title: 'อัปเดตชื่อโรงพยาบาลและเครือข่าย รพ.สต. ตั้งต้น',
    detail: 'แก้ไขชื่อหน่วยงานใน DEFAULT_FACILITIES (src/constants/facilities.ts), index.html และส่วนหัวเอกสารพิมพ์ A4',
  },
  {
    id: 'backup-policy',
    category: 'technical',
    title: 'กำหนดรอบการสำรองข้อมูล (.json) ประจำสัปดาห์',
    detail: 'มอบหมายผู้รับผิดชอบดาวน์โหลดไฟล์สำรองฉบับเต็มจากเมนู สำรอง/จัดการข้อมูล เพื่อเก็บไว้ในคลังข้อมูลโรงพยาบาล',
  },
  {
    id: 'staff-onboard',
    category: 'clinical',
    title: 'ลงทะเบียนบัญชีเจ้าหน้าที่ รพ. และ รพ.สต. ในเครือข่าย',
    detail: 'ให้แพทย์ พยาบาล และเจ้าหน้าที่ รพ.สต. เข้าสู่ระบบและเลือกหน่วยบริการ จากนั้น Admin อนุมัติสิทธิ์ทั้งหมด',
  },
  {
    id: 'pilot-forms',
    category: 'clinical',
    title: 'ทดสอบบันทึกแบบฟอร์มทั้ง 2 ประเภทและพิมพ์เอกสาร A4',
    detail: 'ทดลองกรอกแบบฟอร์มผู้ป่วยและแบบฟอร์มผู้ตัดสินใจแทน พร้อมทดสอบการลงลายมือชื่อบนแท็บเล็ตและการพิมพ์ PDF',
  },
  {
    id: 'sop-alignment',
    category: 'clinical',
    title: 'กำหนดแนวทางทบทวนแผน ACP ทุก 6 เดือนร่วมกับทีม Palliative Care',
    detail: 'ใช้แถบ ครบกำหนดทบทวน ในเมนู สำรอง/จัดการข้อมูล เพื่อติดตามผู้ป่วยที่ให้คำแนะนำเกิน 6 เดือน',
  },
  {
    id: 'pdpa-consent',
    category: 'clinical',
    title: 'ชี้แจงแนวทางคุ้มครองข้อมูลส่วนบุคคล (PDPA) แก่บุคลากร',
    detail: 'กำชับการออกจากระบบหลังใช้งานบนเครื่องส่วนกลางและควบคุมสิทธิ์ผู้เข้าถึงข้อมูลทะเบียนผู้ป่วย',
  },
];

const CHECKLIST_STORAGE_KEY = 'donphut_acp_adoption_checklist_v1';

function loadSavedChecklist(): string[] {
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function UserGuide({ onPrintGuide }: { onPrintGuide: () => void }) {
  const [activeTab, setActiveTab] = useState<GuideTab>('usage');

  // Interactive facility config generator for adopting hospitals
  const [hospitalName, setHospitalName] = useState('โรงพยาบาลตัวอย่าง');
  const [hospitalLocation, setHospitalLocation] = useState('อ.เมือง จ.สระบุรี');
  const [hospitalPhone, setHospitalPhone] = useState('036-000-000');
  const [adminEmail, setAdminEmail] = useState('admin.acp@hospital.go.th');
  const [pcuListText, setPcuListText] = useState(
    'รพ.สต.บ้านเหนือ\nรพ.สต.บ้านใต้\nรพ.สต.คลองสาม'
  );
  const [copiedBlock, setCopiedBlock] = useState<'facilities' | 'admin' | null>(null);

  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadSavedChecklist());

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setCheckedIds([]);
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const generatedFacilitiesCode = useMemo(() => {
    const pcuNames = pcuListText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const items = [
      {
        id: 'main-hospital',
        name: hospitalName.trim() || 'โรงพยาบาลหลัก',
        type: 'hospital',
        subdistrict: hospitalLocation.trim() || '-',
        phone: hospitalPhone.trim(),
        isDefault: true,
        createdByUid: 'system',
      },
      ...pcuNames.map((name, idx) => ({
        id: `pcu-${idx + 1}`,
        name,
        type: 'pcu',
        subdistrict: hospitalLocation.trim() || '-',
        phone: '',
        isDefault: true,
        createdByUid: 'system',
      })),
    ];

    return `export const DEFAULT_FACILITIES: Facility[] = ${JSON.stringify(items, null, 2)};`;
  }, [hospitalName, hospitalLocation, hospitalPhone, pcuListText]);

  const generatedAdminSnippet = useMemo(() => {
    const cleanEmail = adminEmail.trim() || 'admin@hospital.go.th';
    return `// 1) ในไฟล์ src/firebase.ts\nexport const BOOTSTRAP_ADMIN_EMAIL = '${cleanEmail}';\n\n// 2) ในไฟล์ firestore.rules\nfunction isBootstrapAdmin() {\n  return isSignedIn() && request.auth.token.email == '${cleanEmail}';\n}`;
  }, [adminEmail]);

  const handleCopy = async (text: string, which: 'facilities' | 'admin') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBlock(which);
      window.setTimeout(() => {
        setCopiedBlock((curr) => (curr === which ? null : curr));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const completedCount = checkedIds.length;
  const totalChecklistCount = ADOPTION_CHECKLIST.length;

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              คู่มือการใช้งานและแนวทางการนำไปใช้ในสถานบริการอื่น
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แนวทางปฏิบัติสำหรับบุคลากรทางการแพทย์ ผู้ดูแลระบบ และโรงพยาบาลเครือข่ายที่ต้องการนำระบบไปใช้งาน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'usage' as const, label: 'คู่มือการใช้งาน' },
              { id: 'adoption' as const, label: 'นำไปใช้ในสถานบริการอื่น' },
              {
                id: 'checklist' as const,
                label: `Checklist (${completedCount}/${totalChecklistCount})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onPrintGuide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            พิมพ์คู่มือ (A4)
          </button>
        </div>
      </div>

      {/* TAB 1: USER MANUAL */}
      {activeTab === 'usage' && (
        <div className="space-y-6">
          {/* Role Access Matrix */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                01. การเข้าสู่ระบบและบทบาทผู้ใช้งาน
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ระบบควบคุมการเข้าถึงข้อมูลผู้ป่วยด้วยบัญชี Google ร่วมกับการอนุมัติสิทธิ์โดยผู้ดูแลระบบ
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-5 space-y-2">
                <div className="text-xs font-semibold text-teal-800">
                  ผู้ดูแลระบบ (Admin)
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  อนุมัติหรือระงับสิทธิ์บุคลากรในเมนู บุคลากรและสิทธิ์ · เพิ่ม/ลบหน่วยบริการเครือข่าย ·
                  นำเข้ากู้คืนข้อมูลแบบเขียนทับรายการเดิม และกู้คืนเอกสารที่เก็บถาวร
                </p>
              </div>
              <div className="p-5 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  แพทย์ / พยาบาล / จนท. รพ.สต. (Approved Staff)
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  บันทึกและแก้ไขแบบฟอร์ม ACP ทั้ง 2 ประเภท · ลงลายมือชื่อดิจิทัลบนหน้าจอ ·
                  พิมพ์ใบแสดงเจตนา A4 / PDF · ส่งออกรายงาน Excel/CSV และสำรองข้อมูล JSON
                </p>
              </div>
              <div className="p-5 space-y-2">
                <div className="text-xs font-semibold text-amber-700">
                  บุคลากรที่เข้าใช้งานครั้งแรก (Pending)
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ลงชื่อเข้าใช้ด้วย Google ระบุชื่อ-สกุล หน่วยบริการต้นสังกัด และวิชาชีพ
                  จากนั้นแจ้งผู้ดูแลระบบโรงพยาบาลเพื่อกดอนุมัติสิทธิ์ก่อนเข้าดูข้อมูลผู้ป่วย
                </p>
              </div>
            </div>
          </section>

          {/* 5-Step Clinical Workflow */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                02. ขั้นตอนการบันทึกเอกสาร Advance Care Planning (ACP)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                สอดคล้องกับแบบฟอร์มมาตรฐานโรงพยาบาลดอนพุด (ปรับปรุงครั้งที่ 3 : 11/02/2567)
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {[
                {
                  step: '01',
                  title: 'เลือกประเภทแบบฟอร์มตามความสามารถในการตัดสินใจของผู้ป่วย',
                  detail:
                    'หากผู้ป่วยมีสติสัมปชัญญะสมบูรณ์และตัดสินใจได้เอง ให้เลือก "สำหรับผู้ป่วย (แบบฟอร์มสีเขียว)" หากแพทย์ประเมินว่าผู้ป่วยสูญเสียความสามารถในการตัดสินใจ ให้เลือก "สำหรับผู้ตัดสินใจแทนผู้ป่วย (แบบฟอร์มสีฟ้า)" และติ๊กเกณฑ์ประเมินความสามารถ 4 ข้อให้ครบถ้วน',
                },
                {
                  step: '02',
                  title: 'บันทึกข้อมูลทั่วไป หน่วยบริการ และผู้เข้าร่วมสนทนา',
                  detail:
                    'เลือกหน่วยบริการที่ให้คำแนะนำ (รพ.ดอนพุด หรือ รพ.สต. ในเครือข่าย) ระบุชื่อ-สกุล อายุ เลขบัตรประชาชน 13 หลัก โรคประจำตัว แพทย์เจ้าของไข้ สิทธิการรักษา วันที่ให้คำแนะนำ และผู้ร่วมสนทนา (ผู้ป่วย ญาติ/ผู้ดูแล แพทย์ พยาบาล)',
                },
                {
                  step: '03',
                  title: 'ระบุความประสงค์การดูแลรักษาในวาระสุดท้าย (ข้อ 1–8)',
                  detail:
                    'เลือกระดับความต้องการ ("ไม่ต้องการ" หรือ "ต้องการ") ในรายการช่วยชีวิตสำคัญ เช่น CPR, การใส่ท่อช่วยหายใจ, การส่งต่อ, ยากระตุ้นความดัน, ยาบรรเทาอาการเหนื่อยหอบ, สายยางอาหาร, เจาะคอ, ผ่าตัด, ฟอกไต พร้อมระบุสถานที่ช่วงสุดท้ายและด้านจิตวิญญาณ',
                },
                {
                  step: '04',
                  title: 'ลงลายมือชื่อดิจิทัลบนหน้าจอหรือแท็บเล็ต',
                  detail:
                    'ใช้เมาส์หรือนิ้ว/ปากกาสไตลัสเซ็นชื่อในช่อง "ผู้ป่วย/ผู้ตัดสินใจแทน" และ "พยาน" สามารถกดปุ่ม "ขยายเต็มหน้าจอ" เพื่อความถนัดขณะเยี่ยมบ้านหรือข้างเตียง มีปุ่มย้อนกลับรายเส้นและล้างลายเซ็น',
                },
                {
                  step: '05',
                  title: 'บันทึกและพิมพ์เอกสาร A4 / PDF เพื่อแนบเวชระเบียน',
                  detail:
                    'กด "บันทึกและพิมพ์ A4" เพื่อตรวจสอบความถูกต้องตามแบบฟอร์มต้นฉบับ จากนั้นสั่งพิมพ์ออกกระดาษหรือเลือก Save as PDF มอบสำเนาให้ผู้ป่วย/ครอบครัว และเก็บไว้ในแฟ้มเวชระเบียน',
                },
              ].map((item) => (
                <div key={item.step} className="px-6 py-4 flex items-start gap-4">
                  <span className="text-sm font-bold text-teal-700 font-mono-tabular shrink-0 pt-0.5">
                    {item.step}.
                  </span>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dashboard, Registry & Backup */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  03. การติดตามสถิติและทะเบียนผู้ป่วย
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                <li>
                  <strong>ภาพรวมเครือข่าย:</strong> แสดงจำนวนผู้ป่วยทั้งหมด สัดส่วนความสมบูรณ์ของเอกสาร
                  กราฟสัดส่วนสถานะเอกสาร และกราฟแท่งเปรียบเทียบราย รพ.สต. (คลิกแท่งกราฟเพื่อกรองรายชื่อได้)
                </li>
                <li>
                  <strong>ทะเบียนผู้ป่วย ACP:</strong> ค้นหาด้วยชื่อ นามสกุล เลขบัตรประชาชน หรือโรค
                  กรองตาม รพ.สต. ประเภทแบบฟอร์ม และสถานะ พร้อมส่งออกเป็นไฟล์ Excel (.xls) หรือ CSV
                </li>
                <li>
                  <strong>การทบทวนแผน (Revision):</strong> เมื่อมีการเปลี่ยนแปลงความประสงค์ของผู้ป่วย
                  ให้แก้ไขเอกสารและเปลี่ยนสถานะเป็น &ldquo;ทบทวนแล้ว&rdquo; หรือ &ldquo;เก็บถาวร&rdquo;
                </li>
              </ul>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  04. การสำรองข้อมูลและการบำรุงรักษาระบบ
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                <li>
                  <strong>สำรองฉบับเต็ม (.json):</strong> เข้าเมนู &ldquo;สำรอง/จัดการข้อมูล&rdquo;
                  เพื่อดาวน์โหลดไฟล์สำรองซึ่งรวมข้อมูลผู้ป่วย ลายเซ็นดิจิทัล และรายชื่อ รพ.สต. ทั้งหมด
                </li>
                <li>
                  <strong>กู้คืนข้อมูล:</strong> อัปโหลดไฟล์ .json เพื่อตรวจจำนวนรายการใหม่และรายการซ้ำ
                  สามารถเลือกนำเข้าเฉพาะรายการใหม่หรือเขียนทับรายการเดิม (สิทธิ์ผู้ดูแลระบบ)
                </li>
                <li>
                  <strong>การจัดการรอบอายุเอกสาร:</strong> คัดกรองผู้ป่วยที่ให้คำแนะนำเกิน 6 เดือนเพื่อทบทวน
                  และลบข้อมูลทดสอบหรือเอกสารเก็บถาวรแบบกลุ่มได้
                </li>
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ADOPTION IN OTHER FACILITIES */}
      {activeTab === 'adoption' && (
        <div className="space-y-6">
          {/* Two Deployment Models */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Share2 className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  รูปแบบที่ 1: เข้าร่วมเครือข่ายเดียวกัน (CUP / อำเภอเดียวกัน)
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                เหมาะสำหรับ รพ.สต. หรือศูนย์สุขภาพชุมชนที่ส่งต่อผู้ป่วยกับโรงพยาบาลแม่ข่ายเดียวกัน
                เพื่อดูแผน ACP ของผู้ป่วยข้ามหน่วยบริการได้ทันทีโดยไม่ต้องติดตั้งระบบใหม่
              </p>
              <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4 leading-relaxed">
                <li>
                  เข้าเมนู <strong>หน่วยบริการ / รพ.สต.</strong> แล้วกดเพิ่มชื่อหน่วยบริการใหม่
                  (เช่น รพ.สต. หรือคลินิกหมอครอบครัว)
                </li>
                <li>
                  ให้เจ้าหน้าที่ของหน่วยบริการนั้นเข้าสู่ระบบด้วยบัญชี Google และเลือกสังกัดหน่วยบริการที่เพิ่มไว้
                </li>
                <li>
                  ผู้ดูแลระบบ (Admin) กดอนุมัติสิทธิ์ในเมนู <strong>บุคลากรและสิทธิ์</strong>
                  ก็สามารถบันทึกและดูข้อมูลร่วมกันได้ทันที
                </li>
              </ol>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-sky-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  รูปแบบที่ 2: ติดตั้งแยกอิสระสำหรับโรงพยาบาลอื่น (Standalone)
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                เหมาะสำหรับโรงพยาบาลต่างอำเภอ/ต่างจังหวัดที่ต้องการแยกฐานข้อมูลผู้ป่วย
                (Cloud Firestore) และรายชื่อ รพ.สต. เครือข่ายออกจากกันอย่างสมบูรณ์ตามมาตรฐาน PDPA
              </p>
              <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4 leading-relaxed">
                <li>
                  คัดลอกซอร์สโค้ดโปรเจกต์ (Remix / Clone Repository) เพื่อสร้างชุดแอปพลิเคชันใหม่
                </li>
                <li>
                  สร้างโปรเจกต์ Firebase ใหม่ เปิดใช้งาน Cloud Firestore และ Google Sign-In
                  แล้วเชื่อมต่อค่าคอนฟิกของโปรเจกต์ใหม่
                </li>
                <li>
                  เปลี่ยนชื่อโรงพยาบาล รายชื่อ รพ.สต. ตั้งต้น และอีเมลผู้ดูแลระบบตามตารางด้านล่าง
                  แล้ว Deploy กฎความปลอดภัย <code className="font-mono">firestore.rules</code>
                </li>
              </ol>
            </section>
          </div>

          {/* Customization Reference Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                จุดปรับแต่งระบบเมื่อนำไปใช้ในโรงพยาบาลอื่น
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                รายการไฟล์และตำแหน่งที่ทีม IT หรือผู้ดูแลระบบต้องแก้ไขก่อนเปิดใช้งานจริง
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">องค์ประกอบ</th>
                    <th className="py-3 px-6">ไฟล์ที่เกี่ยวข้อง</th>
                    <th className="py-3 px-6">สิ่งที่ต้องปรับเปลี่ยน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                  <tr>
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      ชื่อโรงพยาบาลและชื่อแอป
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-600">
                      index.html, metadata.json, App.tsx
                    </td>
                    <td className="py-3 px-6">
                      เปลี่ยนคำว่า &ldquo;โรงพยาบาลดอนพุด&rdquo; / &ldquo;Donphut ACP&rdquo; เป็นชื่อโรงพยาบาลใหม่
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      หัวเอกสารพิมพ์ A4
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-600">
                      src/components/AcpPrintView.tsx, HospitalEmblem.tsx
                    </td>
                    <td className="py-3 px-6">
                      แก้ไขชื่อโรงพยาบาลภาษาอังกฤษ/ภาษาไทย และรหัสปรับปรุงเอกสารบนหัวแบบฟอร์ม A4
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      รายชื่อ รพ. และ รพ.สต. ตั้งต้น
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-600">
                      src/constants/facilities.ts
                    </td>
                    <td className="py-3 px-6">
                      กำหนดรายการใน <code className="font-mono">DEFAULT_FACILITIES</code> ให้ตรงกับเครือข่ายของอำเภอใหม่
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      ผู้ดูแลระบบตั้งต้น (Bootstrap Admin)
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-600">
                      src/firebase.ts, firestore.rules
                    </td>
                    <td className="py-3 px-6">
                      แก้ <code className="font-mono">BOOTSTRAP_ADMIN_EMAIL</code> และเงื่อนไข{' '}
                      <code className="font-mono">isBootstrapAdmin()</code> ให้ตรงกันทั้ง 2 ไฟล์
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                      ฐานข้อมูล Cloud Firestore
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-600">
                      firebase-applet-config.json, firestore.rules
                    </td>
                    <td className="py-3 px-6">
                      ใส่ API Key / Project ID / Database ID ของโรงพยาบาลใหม่ และ Deploy Security Rules
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Interactive Config Generator for External Facilities */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-sm font-semibold text-slate-900">
                เครื่องมือช่วยสร้างโค้ดตั้งค่าสำหรับโรงพยาบาลอื่น
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                กรอกข้อมูลสถานบริการใหม่เพื่อสร้างชุดคำสั่งสำหรับนำไปวางในไฟล์{' '}
                <code className="font-mono">facilities.ts</code>,{' '}
                <code className="font-mono">firebase.ts</code> และ{' '}
                <code className="font-mono">firestore.rules</code>
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ชื่อโรงพยาบาลแม่ข่าย
                  </label>
                  <input
                    type="text"
                    value={hospitalName}
                    onChange={(e) => setHospitalName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      อำเภอ / จังหวัด
                    </label>
                    <input
                      type="text"
                      value={hospitalLocation}
                      onChange={(e) => setHospitalLocation(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      โทรศัพท์โรงพยาบาล
                    </label>
                    <input
                      type="text"
                      value={hospitalPhone}
                      onChange={(e) => setHospitalPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    อีเมล Google ผู้ดูแลระบบตั้งต้น (Admin)
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    รายชื่อ รพ.สต. ในเครือข่าย (1 แห่งต่อ 1 บรรทัด)
                  </label>
                  <textarea
                    rows={4}
                    value={pcuListText}
                    onChange={(e) => setPcuListText(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-700">
                      src/constants/facilities.ts
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(generatedFacilitiesCode, 'facilities')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0"
                    >
                      {copiedBlock === 'facilities' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-teal-700" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          คัดลอกโค้ด
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-slate-800 bg-white overflow-x-auto max-h-56">
                    {generatedFacilitiesCode}
                  </pre>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-700">
                      src/firebase.ts & firestore.rules
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(generatedAdminSnippet, 'admin')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0"
                    >
                      {copiedBlock === 'admin' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-teal-700" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          คัดลอกโค้ด
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-slate-800 bg-white overflow-x-auto">
                    {generatedAdminSnippet}
                  </pre>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: GO-LIVE ADOPTION CHECKLIST */}
      {activeTab === 'checklist' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  รายการตรวจสอบความพร้อมก่อนเปิดใช้งานจริงในสถานบริการ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                  ดำเนินการแล้ว {completedCount} จาก {totalChecklistCount} ขั้นตอน
                  (บันทึกความคืบหน้าไว้บนเครื่องนี้)
                </p>
              </div>
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={resetChecklist}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ล้างสถานะทั้งหมด
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200">
            {ADOPTION_CHECKLIST.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className="px-6 py-4 flex items-start gap-3.5 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(item.id)}
                    className="mt-0.5 w-4 h-4 accent-teal-700 rounded shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          checked ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">
                        {item.category === 'technical'
                          ? 'ด้านระบบและฐานข้อมูล'
                          : 'ด้านคลินิกและบุคลากร'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                  {checked && <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />}
                </label>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
