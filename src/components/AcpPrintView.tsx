import { BedDouble, Pencil, Printer, X } from 'lucide-react';
import { CAPACITY_CRITERIA_ITEMS, TREATMENT_PREFERENCE_ITEMS } from '../constants/facilities';
import type { AcpRecord, PreferenceChoice } from '../types/acp';
import { formatNationalId, formatThaiDate } from '../utils/formatters';
import { HospitalEmblem } from './HospitalEmblem';

interface AcpPrintViewProps {
  record: AcpRecord;
  canEdit?: boolean;
  onClose: () => void;
  onEdit: (record: AcpRecord) => void;
  onOpenSummaryCard?: (record: AcpRecord) => void;
}

function PrintCheckbox({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 mr-3">
      <span className="inline-flex items-center justify-center w-3 h-3 border border-slate-800 text-[9px] leading-none font-bold">
        {checked ? '✓' : ''}
      </span>
      <span>{label}</span>
    </span>
  );
}

function ChoiceCells({ value }: { value: PreferenceChoice }) {
  return (
    <div className="flex items-center gap-5 shrink-0">
      <PrintCheckbox checked={value === 'decline'} label="ไม่ต้องการ" />
      <PrintCheckbox checked={value === 'accept'} label="ต้องการ" />
    </div>
  );
}

export function AcpPrintView({
  record,
  canEdit = true,
  onClose,
  onEdit,
  onOpenSummaryCard,
}: AcpPrintViewProps) {
  const isPatient = record.formType === 'patient';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto py-6 px-4 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Screen Toolbar */}
      <div className="no-print max-w-[210mm] mx-auto mb-4 bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            ตัวอย่างเอกสาร A4 · {record.patientFirstName} {record.patientLastName}
          </h3>
          <p className="text-xs text-slate-500">
            {isPatient ? 'แบบสำหรับผู้ป่วย' : 'แบบสำหรับผู้ตัดสินใจแทนผู้ป่วย'} · กดพิมพ์แล้วเลือก Save as PDF เพื่อบันทึกเป็นไฟล์ PDF
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenSummaryCard && (
            <button
              type="button"
              onClick={() => onOpenSummaryCard(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
              title="สลับไปพิมพ์ใบสรุปคำสั่งฉบับย่อสำหรับติดหัวเตียงผู้ป่วย"
            >
              <BedDouble className="w-3.5 h-3.5" />
              บัตรติดหัวเตียง
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              แก้ไขข้อมูล
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ / บันทึก PDF (A4)
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* A4 Official Document Sheet */}
      <div className="print-only-sheet max-w-[210mm] min-h-[297mm] mx-auto bg-white text-black px-8 py-6 shadow-xl border border-slate-200 text-[11px] leading-[1.42]">
        {/* Top-Right Revision Line */}
        <div className="text-right text-[9px] text-slate-700 mb-1">
          แบบบันทึกการวางแผนดูแลล่วงหน้าสำหรับผู้ป่วย ปรับปรุงครั้งที่ 3 : 11/02/2567
        </div>

        {/* Document Header */}
        <div className="flex items-start gap-4 mb-2">
          <div className="flex flex-col items-center shrink-0">
            <HospitalEmblem className="w-12 h-12" />
            <div
              className={`mt-1 px-2.5 py-0.5 text-[10px] font-bold text-center whitespace-nowrap ${
                isPatient
                  ? 'bg-[#7aa33e] text-slate-950'
                  : 'bg-[#8ad3e6] text-slate-950'
              }`}
            >
              {isPatient ? 'สำหรับผู้ป่วย' : 'สำหรับผู้ตัดสินใจแทนผู้ป่วย'}
            </div>
          </div>
          <div className="flex-1 text-center pt-1">
            <h1 className="text-[14px] font-bold tracking-tight text-black">
              Advance Care Planning (ACP) Documentation การวางแผนดูแลรักษาล่วงหน้า
            </h1>
            <p className="text-[12px] font-semibold text-black mt-0.5">
              DONPHUT HOSPITAL SARABURI
            </p>
          </div>
          <div className="w-12 shrink-0" />
        </div>

        {/* Patient Info Block */}
        <div className="space-y-1.5 mt-2">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>{isPatient ? 'ข้าพเจ้าชื่อ' : 'ชื่อผู้ป่วย'}</span>
            <span className="border-b border-dotted border-slate-700 min-w-[115px] px-1 font-medium">
              {record.patientFirstName}
            </span>
            <span>นามสกุล</span>
            <span className="border-b border-dotted border-slate-700 min-w-[120px] px-1 font-medium">
              {record.patientLastName}
            </span>
            <span>อายุ</span>
            <span className="border-b border-dotted border-slate-700 min-w-[32px] text-center font-medium tabular-nums">
              {record.patientAge}
            </span>
            <span>ปี เลขประจำตัวประชาชน</span>
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[120px] px-1 font-medium font-mono-tabular">
              {formatNationalId(record.nationalId)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>ที่อยู่ที่ติดต่อได้</span>
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[240px] px-1">
              {record.address || ' '}
            </span>
            <span>เบอร์โทรศัพท์</span>
            <span className="border-b border-dotted border-slate-700 min-w-[115px] px-1 font-mono-tabular">
              {record.phone || ' '}
              {record.secondaryContactPhone ? ` (สำรอง: ${record.secondaryContactPhone})` : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>โรคหรือภาวะเจ็บป่วย</span>
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[140px] px-1">
              {record.diagnosis || ' '}
            </span>
            <span>แพทย์เจ้าของไข้</span>
            <span className="border-b border-dotted border-slate-700 min-w-[110px] px-1">
              {record.attendingPhysician || ' '}
            </span>
            <span>สิทธิการรักษา</span>
            <span className="border-b border-dotted border-slate-700 min-w-[95px] px-1">
              {record.healthCoverage || ' '}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>โรคประจำตัวเพิ่มเติม</span>
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[160px] px-1">
              {record.underlyingConditions || '-'}
            </span>
            <span>ประวัติการแพ้ยา</span>
            <span
              className={`border-b border-dotted border-slate-700 min-w-[155px] px-1 ${
                record.drugAllergies?.trim() &&
                !/^(nkda|none|no\b|ไม่แพ้|ไม่มี|-+$|ปฏิเสธการแพ้)/i.test(
                  record.drugAllergies.trim()
                )
                  ? 'font-semibold text-rose-800'
                  : ''
              }`}
            >
              {record.drugAllergies || '-'}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>สถานที่ให้คำแนะนำ</span>
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[170px] px-1 font-medium">
              {record.facilityName}
            </span>
            <span>วันที่ให้คำแนะนำ</span>
            <span className="border-b border-dotted border-slate-700 min-w-[140px] px-1 font-medium">
              {formatThaiDate(record.counselingDate, true)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-medium">ผู้เข้าร่วมการสนทนา</span>
            <PrintCheckbox checked={record.participants.patient} label="ผู้ป่วย" />
            <PrintCheckbox
              checked={record.participants.relativeCaregiver}
              label={`ญาติ-ผู้ดูแลผู้ป่วย ${
                record.participants.relativeCaregiverName
                  ? `(${record.participants.relativeCaregiverName})`
                  : ''
              }`}
            />
            <PrintCheckbox
              checked={record.participants.physician}
              label={`แพทย์ ${
                record.participants.physicianName ? `(${record.participants.physicianName})` : ''
              }`}
            />
            <PrintCheckbox
              checked={record.participants.nurse}
              label={`พยาบาล ${
                record.participants.nurseName ? `(${record.participants.nurseName})` : ''
              }`}
            />
          </div>
        </div>

        {/* Form Variant Preamble */}
        {isPatient ? (
          <div className="mt-2.5 space-y-1">
            <div className="text-center font-bold text-[11.5px] leading-snug">
              หนังสือแสดงเจตนาไม่ประสงค์จะรับบริการสาธารณสุขที่เป็นไปเพียงเพื่อยืดการตายในวาระสุดท้ายของชีวิต
              <br />
              หรือเพื่อยุติการทรมานจากการเจ็บป่วย (Living Will)
            </div>
            <p className="indent-6 text-justify">
              ขณะทำหนังสือฉบับนี้ข้าพเจ้ามีสติสัมปชัญญะสมบูรณ์ ในกรณีที่อยู่ในวาระสุดท้ายของชีวิต ข้าพเจ้าประสงค์จะให้ผู้ประกอบวิชาชีพเวชกรรมโปรดให้การรักษาข้าพเจ้าตามความประสงค์ดังต่อไปนี้ โดยให้ข้าพเจ้ามีคุณภาพชีวิตที่ข้าพเจ้ายอมรับได้ รวมถึงบรรเทาอาการไม่สุขสบายอย่างเหมาะสมเพื่อลดความทุกข์ทรมาน
            </p>
          </div>
        ) : (
          <div className="mt-2.5 space-y-1">
            <p className="text-justify">
              เนื่องจากผู้ป่วย<span className="underline">ไม่เคย</span>ทำหนังสือแสดงเจตนาไม่ประสงค์จะรับบริการสาธารณสุขที่เป็นไปเพียงเพื่อยืดการตายในวาระสุดท้ายของชีวิต หรือเพื่อยุติการทรมานจากการเจ็บป่วย (Living Will) และขณะนี้แพทย์ได้ประเมินแล้วว่าผู้ป่วยสูญเสียความสามารถในการตัดสินใจเลือกการรักษา (Decision-Making Capacity) กล่าวคือ
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pl-1 text-[10.5px]">
              {CAPACITY_CRITERIA_ITEMS.map((item) => (
                <div key={item.key}>
                  <PrintCheckbox
                    checked={record.capacityCriteria[item.key]}
                    label={item.label}
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
              <span>ข้าพเจ้า (ชื่อ-สกุล)</span>
              <span className="border-b border-dotted border-slate-700 min-w-[175px] px-1 font-medium">
                {record.surrogateName || ' '}
              </span>
              <span>ความสัมพันธ์กับผู้ป่วย</span>
              <span className="border-b border-dotted border-slate-700 flex-1 min-w-[100px] px-1">
                {record.surrogateRelation || ' '}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span>เบอร์โทรศัพท์</span>
              <span className="border-b border-dotted border-slate-700 min-w-[110px] px-1 font-mono-tabular">
                {record.surrogatePhone || ' '}
              </span>
              <span>
                เห็นพ้องด้วยกับการประเมินของแพทย์ว่าผู้ป่วยไม่สามารถตัดสินใจเลือกการรักษาได้ ข้าพเจ้าจึงมีความจำเป็นต้องตัดสินใจหรือแสดงเจตนาแทนผู้ป่วยเกี่ยวกับการรับบริการสาธารณสุข ดังนี้
              </span>
            </div>
            <p className="text-justify">
              ในกรณีที่ผู้ป่วยอยู่ในวาระสุดท้ายของชีวิต ข้าพเจ้าประสงค์จะให้ผู้ประกอบวิชาชีพเวชกรรมโปรดให้การรักษาผู้ป่วยตามความประสงค์ดังต่อไปนี้ โดยให้ผู้ป่วยยังมีคุณภาพชีวิตที่ยอมรับได้ รวมถึงบรรเทาอาการไม่สุขสบายอย่างเหมาะสมเพื่อลดความทุกข์ทรมาน
            </p>
          </div>
        )}

        {/* Items 1-6 Treatment Preferences */}
        <div className="mt-2 pl-4 pr-2 space-y-0.5">
          {TREATMENT_PREFERENCE_ITEMS.slice(0, 5).map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <span>
                {item.numberLabel} {item.label}
              </span>
              <ChoiceCells value={record.preferences[item.key]} />
            </div>
          ))}

          <div className="flex items-baseline gap-1 pt-0.5">
            <span>6. อื่นๆ</span>
            <span className="border-b border-dotted border-slate-700 min-w-[200px] px-1">
              {record.preferences.otherText || ' '}
            </span>
          </div>

          {TREATMENT_PREFERENCE_ITEMS.slice(5).map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 pl-5">
              <span>
                {item.numberLabel} {item.label}
              </span>
              <ChoiceCells value={record.preferences[item.key]} />
            </div>
          ))}
        </div>

        {/* Item 7, 8, Notes */}
        <div className="mt-2 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span>7. สถานที่ที่ต้องการอยู่ในช่วงเวลาสุดท้าย</span>
            <PrintCheckbox checked={record.preferredPlace === 'home'} label="บ้าน" />
            <PrintCheckbox checked={record.preferredPlace === 'hospital'} label="โรงพยาบาล" />
            <PrintCheckbox checked={record.preferredPlace === 'other'} label="อื่นๆ" />
            <span className="border-b border-dotted border-slate-700 flex-1 min-w-[100px] px-1">
              {record.preferredPlace === 'other' ? record.preferredPlaceOther : ''}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="shrink-0">8. ความต้องการทางด้านจิตวิญญาณ</span>
            <span className="border-b border-dotted border-slate-700 flex-1 px-1">
              {record.spiritualNeeds || ' '}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="shrink-0">หมายเหตุ</span>
            <span className="border-b border-dotted border-slate-700 flex-1 px-1">
              {record.notes || ' '}
            </span>
          </div>
        </div>

        {/* Proxy Delegation (Patient Form Only) */}
        {isPatient && (
          <div className="mt-2 space-y-1">
            <p className="text-justify">
              เมื่อข้าพเจ้าอยู่ในภาวะที่ไม่สามารถสื่อสารกับผู้อื่นได้ตามปกติเพื่อทำหน้าที่อธิบายความประสงค์ที่แท้จริงของข้าพเจ้า หรือปรึกษาหารือกับแพทย์ ในการวางแผนการดูแลรักษาต่อไป ข้าพเจ้าขอมอบหมายให้
            </p>
            <div className="flex items-baseline gap-2">
              <span className="shrink-0">(ชื่อ-สกุล)</span>
              <span className="border-b border-dotted border-slate-700 flex-1 px-1 font-medium">
                {record.surrogateName
                  ? `${record.surrogateName}${
                      record.surrogateRelation ? ` (${record.surrogateRelation})` : ''
                    }`
                  : ' '}
              </span>
              <span className="shrink-0">ในฐานะบุคคลใกล้ชิด เป็นผู้แสดงเจตนาแทน</span>
            </div>
          </div>
        )}

        {/* Signatures Block */}
        <div className="mt-3">
          <div className="font-medium mb-1">
            {isPatient
              ? 'ลายมือชื่อผู้เข้าร่วมการปรึกษาวางแผนการรักษาล่วงหน้า'
              : 'ลายมือชื่อผู้เข้าร่วมการปรึกษาวางแผนการรักษาล่วงหน้าสำหรับผู้ป่วย'}
          </div>

          <div className="grid grid-cols-2 gap-8 pt-1">
            {/* Primary Signer */}
            <div className="text-center space-y-0.5">
              <div className="h-11 flex items-end justify-center">
                {record.primarySignerSignature ? (
                  <img
                    src={record.primarySignerSignature}
                    alt="ลายมือชื่อ"
                    className="max-h-10 object-contain"
                  />
                ) : null}
              </div>
              <div className="flex items-baseline justify-center gap-1">
                <span>ลงชื่อ</span>
                <span className="border-b border-dotted border-slate-700 w-40 inline-block" />
              </div>
              <div>
                (
                <span className="border-b border-dotted border-slate-700 inline-block min-w-[140px] px-1">
                  {record.primarySignerPrintedName || ' '}
                </span>
                )
              </div>
              <div className="font-medium">
                {isPatient ? 'ผู้ป่วย' : 'ผู้ตัดสินใจหรือแสดงเจตนาแทนผู้ป่วย'}
              </div>
              {!isPatient && (
                <div>
                  ความสัมพันธ์กับผู้ป่วย{' '}
                  <span className="border-b border-dotted border-slate-700 inline-block min-w-[90px] px-1">
                    {record.surrogateRelation || ' '}
                  </span>
                </div>
              )}
            </div>

            {/* Witness */}
            <div className="text-center space-y-0.5">
              <div className="h-11 flex items-end justify-center">
                {record.witnessSignature ? (
                  <img
                    src={record.witnessSignature}
                    alt="ลายมือชื่อพยาน"
                    className="max-h-10 object-contain"
                  />
                ) : null}
              </div>
              <div className="flex items-baseline justify-center gap-1">
                <span>ลงชื่อ</span>
                <span className="border-b border-dotted border-slate-700 w-40 inline-block" />
              </div>
              <div>
                (
                <span className="border-b border-dotted border-slate-700 inline-block min-w-[140px] px-1">
                  {record.witnessName || ' '}
                </span>
                )
              </div>
              <div>
                พยาน ความสัมพันธ์กับผู้ป่วย{' '}
                <span className="border-b border-dotted border-slate-700 inline-block min-w-[80px] px-1">
                  {record.witnessRelation || ' '}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Healthcare Clinician */}
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
          <span>บุคลากรด้านสุขภาพที่ร่วมวางแผนการดูแลล่วงหน้ากับท่าน ชื่อ-สกุล</span>
          <span className="border-b border-dotted border-slate-700 flex-1 min-w-[160px] px-1">
            {record.clinicianName || ' '}
          </span>
          <span>วิชาชีพ</span>
          <span className="border-b border-dotted border-slate-700 min-w-[120px] px-1">
            {record.clinicianProfession || ' '}
          </span>
        </div>

        {/* Footer Legal/Ethical Note */}
        <div className="mt-3 pt-2 border-t border-slate-300 text-[9.5px] leading-snug text-slate-800 text-justify">
          <span className="font-bold underline">หมายเหตุ</span> การทำเอกสารการวางแผนการดูแลรักษาหน้านี้จัดทำขึ้นเพื่อการดูแลผู้ป่วยเป็นสำคัญ มิได้เป็นข้อบังคับหรือเปลี่ยนแปลงมิได้ แต่สามารถแก้ไขหรือเปลี่ยนความต้องการได้ทุกเมื่อ ให้ยึดตามหลักจริยธรรมทางแพทย์และการปรึกษาหารือกันระหว่างผู้ให้การรักษาและบุคคลที่เกี่ยวข้อง เช่น ผู้ป่วย ครอบครัว ในเวลาล่าสุดเป็นหลัก
        </div>
      </div>
    </div>
  );
}
