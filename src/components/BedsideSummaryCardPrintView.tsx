import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileText,
  Minus,
  Pencil,
  Phone,
  Printer,
  Scissors,
  X,
} from 'lucide-react';
import type { AcpRecord, PreferenceChoice } from '../types/acp';
import {
  formatNationalId,
  formatPreferredPlace,
  formatStatusLabel,
  formatThaiDate,
  formatThaiDateTime,
} from '../utils/formatters';
import { HospitalEmblem } from './HospitalEmblem';

type CardSizeMode = 'half' | 'full';

interface BedsideSummaryCardPrintViewProps {
  record: AcpRecord;
  canEdit?: boolean;
  onClose: () => void;
  onEdit: (record: AcpRecord) => void;
  onOpenFullA4?: (record: AcpRecord) => void;
}

function hasActiveDrugAllergy(value?: string): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return false;
  return !/^(nkda|none|no\b|ไม่แพ้|ไม่มี|-+$|ปฏิเสธการแพ้)/i.test(trimmed);
}

function maskNationalIdPartial(id?: string): string {
  const digits = (id ?? '').replace(/\D/g, '');
  if (digits.length !== 13) return id ? formatNationalId(id) : 'ไม่ระบุ';
  return `X-XXXX-XXXX${digits[9]}-${digits.slice(10, 12)}-${digits[12]}`;
}

function shortChoiceThai(val: PreferenceChoice): string {
  if (val === 'accept') return 'ต้องการ';
  if (val === 'decline') return 'ไม่ต้องการ';
  return 'ยังไม่ระบุ';
}

interface DecisionTileProps {
  code: string;
  label: string;
  sublabel: string;
  value: PreferenceChoice;
  acceptText: string;
  declineText: string;
  isLarge: boolean;
  accentOnAccept?: boolean;
}

function DecisionTile({
  code,
  label,
  sublabel,
  value,
  acceptText,
  declineText,
  isLarge,
  accentOnAccept = false,
}: DecisionTileProps) {
  const isDecline = value === 'decline';
  const isAccept = value === 'accept';

  const containerClass = isDecline
    ? accentOnAccept
      ? 'border-slate-400 bg-slate-50 text-slate-900'
      : 'border-rose-700 bg-rose-50/70 text-rose-950'
    : isAccept
      ? 'border-teal-700 bg-teal-50/70 text-teal-900'
      : 'border-slate-300 bg-slate-50 text-slate-700';

  const badgeIconClass = isDecline
    ? accentOnAccept
      ? 'bg-slate-700 text-white'
      : 'bg-rose-700 text-white'
    : isAccept
      ? 'bg-teal-700 text-white'
      : 'bg-slate-400 text-white';

  const verdictText = isDecline ? declineText : isAccept ? acceptText : 'ยังไม่ระบุ';

  return (
    <div
      className={`border-2 rounded-lg flex items-center justify-between gap-2 ${
        isLarge ? 'px-4 py-3.5' : 'px-3 py-2'
      } ${containerClass}`}
    >
      <div className="min-w-0">
        <div className={`${isLarge ? 'text-base' : 'text-[12px]'} font-bold leading-snug`}>
          {code}. {label}
        </div>
        <div className={`${isLarge ? 'text-xs' : 'text-[9.5px]'} opacity-80 leading-tight`}>
          {sublabel}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`inline-flex items-center justify-center rounded-sm shrink-0 ${
            isLarge ? 'w-7 h-7' : 'w-5 h-5'
          } ${badgeIconClass}`}
          aria-hidden="true"
        >
          {isDecline ? (
            <X className={isLarge ? 'w-5 h-5 stroke-[2.75]' : 'w-3.5 h-3.5 stroke-[2.75]'} />
          ) : isAccept ? (
            <Check className={isLarge ? 'w-5 h-5 stroke-[2.75]' : 'w-3.5 h-3.5 stroke-[2.75]'} />
          ) : (
            <Minus className={isLarge ? 'w-4 h-4 stroke-[2.75]' : 'w-3 h-3 stroke-[2.75]'} />
          )}
        </span>
        <span
          className={`${
            isLarge ? 'text-lg' : 'text-[13px]'
          } font-extrabold whitespace-nowrap leading-none`}
        >
          {verdictText}
        </span>
      </div>
    </div>
  );
}

export function BedsideSummaryCardPrintView({
  record,
  canEdit = true,
  onClose,
  onEdit,
  onOpenFullA4,
}: BedsideSummaryCardPrintViewProps) {
  const [sizeMode, setSizeMode] = useState<CardSizeMode>('half');
  const [maskId, setMaskId] = useState(false);

  const isPatient = record.formType === 'patient';
  const isLarge = sizeMode === 'full';
  const allergyActive = hasActiveDrugAllergy(record.drugAllergies);
  const lastUpdated = record.updatedAt ?? record.createdAt;
  const primaryContactName =
    record.surrogateName?.trim() ||
    record.participants.relativeCaregiverName?.trim() ||
    'ไม่ได้ระบุ';
  const primaryContactPhone = record.surrogatePhone?.trim() || record.phone?.trim() || '-';
  const secondaryPhone = record.secondaryContactPhone?.trim();

  const noteSnippet = [record.preferences.otherText?.trim(), record.spiritualNeeds?.trim()]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 overflow-y-auto py-5 px-4 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Adjust print page size according to selected card mode */}
      <style>{
        isLarge
          ? '@media print { @page { size: A4 landscape; margin: 9mm 10mm; } }'
          : '@media print { @page { size: A4 portrait; margin: 10mm; } }'
      }</style>

      {/* Screen Toolbar */}
      <div
        className={`no-print mx-auto mb-4 bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm ${
          isLarge ? 'max-w-[277mm]' : 'max-w-[205mm]'
        }`}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            ใบสรุปคำสั่งการดูแลรักษาล่วงหน้าฉบับย่อ (ติดหัวเตียง) · {record.patientFirstName}{' '}
            {record.patientLastName}
          </h3>
          <p className="text-xs text-slate-500">
            สำหรับวางหรือติดไว้ที่หัวเตียงผู้ป่วยที่บ้าน เพื่อให้ญาติ อสม. และทีมกู้ชีพ 1669 อ่านได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Card Size Switcher */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSizeMode('half')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sizeMode === 'half'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ครึ่งหน้า A4 (ติดหัวเตียง)
            </button>
            <button
              type="button"
              onClick={() => setSizeMode('full')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sizeMode === 'full'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เต็มแผ่น A4 แนวนอน
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-2 py-1 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={maskId}
              onChange={(e) => setMaskId(e.target.checked)}
              className="w-3.5 h-3.5 accent-teal-700 rounded"
            />
            ซ่อนเลขบัตรบางส่วน
          </label>

          {onOpenFullA4 && (
            <button
              type="button"
              onClick={() => onOpenFullA4(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              ดูเอกสาร A4 ฉบับเต็ม
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              แก้ไข
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์บัตรติดหัวเตียง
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

      {/* Printable Sheet Wrapper */}
      <div
        className={`print-only-sheet mx-auto bg-white ${
          isLarge ? 'max-w-[277mm]' : 'max-w-[190mm]'
        }`}
      >
        {/* Cut-line wrapper for half-sheet A4 mode */}
        <div
          className={
            isLarge
              ? ''
              : 'border border-dashed border-slate-400 p-2.5 rounded-sm print:border-slate-500'
          }
        >
          {!isLarge && (
            <div className="flex items-center justify-between text-[9.5px] text-slate-500 mb-1.5 px-0.5">
              <span className="inline-flex items-center gap-1">
                <Scissors className="w-3 h-3" />
                ตัดตามรอยปะเพื่อใส่ซองพลาสติกใสหรือเคลือบแข็งติดไว้ที่หัวเตียงผู้ป่วยที่บ้าน
              </span>
              <span className="font-mono-tabular">ขนาด A5 แนวนอน (ครึ่งแผ่น A4)</span>
            </div>
          )}

          {/* Actual Summary Card */}
          <div className="border-2 border-slate-900 rounded-lg overflow-hidden bg-white text-slate-950">
            {/* Header Band */}
            <div
              className={`bg-teal-700 text-white flex items-center justify-between gap-3 ${
                isLarge ? 'px-6 py-4' : 'px-4 py-2.5'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`bg-white rounded-md flex items-center justify-center shrink-0 ${
                    isLarge ? 'w-12 h-12 p-1' : 'w-9 h-9 p-0.5'
                  }`}
                >
                  <HospitalEmblem className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <h1
                    className={`${
                      isLarge ? 'text-2xl' : 'text-[15px]'
                    } font-extrabold leading-tight tracking-tight`}
                  >
                    ใบสรุปคำสั่งการดูแลรักษาล่วงหน้า (ACP Summary Card)
                  </h1>
                  <p className={`${isLarge ? 'text-sm' : 'text-[10.5px]'} text-white/90 mt-0.5`}>
                    โรงพยาบาลดอนพุด จ.สระบุรี · แสดงบัตรนี้แก่ทีมกู้ชีพ 1669 หรือเจ้าหน้าที่สาธารณสุขเมื่อมีภาวะฉุกเฉิน
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 space-y-0.5">
                <div
                  className={`${
                    isLarge ? 'text-sm' : 'text-[10.5px]'
                  } font-bold bg-white/15 border border-white/30 px-2.5 py-0.5 rounded whitespace-nowrap`}
                >
                  {isPatient ? 'ผู้ป่วยแสดงเจตนาเอง' : 'ผู้ตัดสินใจแทนผู้ป่วย'}
                </div>
                <div className={`${isLarge ? 'text-xs' : 'text-[9.5px]'} text-white/90 font-mono-tabular`}>
                  {formatStatusLabel(record.status)} · {formatThaiDate(record.counselingDate)}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className={isLarge ? 'p-5 space-y-4' : 'p-3 space-y-2.5'}>
              {/* Patient Identity + Allergy */}
              <div className="grid grid-cols-12 gap-2.5 items-stretch">
                <div
                  className={`col-span-12 sm:col-span-8 border border-slate-300 rounded-md bg-slate-50/70 ${
                    isLarge ? 'px-4 py-3 space-y-1.5' : 'px-3 py-2 space-y-1'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <div
                      className={`${
                        isLarge ? 'text-2xl' : 'text-[16px]'
                      } font-extrabold text-slate-950 leading-tight`}
                    >
                      {record.patientFirstName} {record.patientLastName}
                      <span
                        className={`${
                          isLarge ? 'text-base' : 'text-[12px]'
                        } font-semibold text-slate-700 ml-2 tabular-nums`}
                      >
                        อายุ {record.patientAge} ปี
                      </span>
                    </div>
                    <div
                      className={`${
                        isLarge ? 'text-xs' : 'text-[10px]'
                      } text-slate-600 font-mono-tabular whitespace-nowrap`}
                    >
                      เลขบัตร:{' '}
                      {maskId
                        ? maskNationalIdPartial(record.nationalId)
                        : record.nationalId
                          ? formatNationalId(record.nationalId)
                          : 'ไม่ระบุ'}
                    </div>
                  </div>
                  <div
                    className={`${
                      isLarge ? 'text-sm' : 'text-[10.5px]'
                    } text-slate-800 leading-snug`}
                  >
                    <span className="font-semibold">การวินิจฉัยหลัก:</span>{' '}
                    <span>{record.diagnosis || 'ไม่ระบุ'}</span>
                    {record.underlyingConditions?.trim() && (
                      <>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="font-semibold">โรคประจำตัว:</span>{' '}
                        <span>{record.underlyingConditions}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Drug Allergy Callout */}
                <div
                  className={`col-span-12 sm:col-span-4 border-2 rounded-md flex flex-col justify-center ${
                    isLarge ? 'px-4 py-3' : 'px-3 py-2'
                  } ${
                    allergyActive
                      ? 'border-rose-700 bg-rose-50 text-rose-950'
                      : 'border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  <div
                    className={`${
                      isLarge ? 'text-xs' : 'text-[9.5px]'
                    } font-bold inline-flex items-center gap-1 ${
                      allergyActive ? 'text-rose-800' : 'text-slate-500'
                    }`}
                  >
                    {allergyActive && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                    ประวัติการแพ้ยา (Drug Allergies)
                  </div>
                  <div
                    className={`${
                      isLarge ? 'text-base' : 'text-[11.5px]'
                    } font-bold leading-snug mt-0.5 break-words`}
                  >
                    {record.drugAllergies?.trim() || 'ไม่ได้บันทึกข้อมูล'}
                  </div>
                </div>
              </div>

              {/* 4 Key Emergency Directives (2x2 Grid) */}
              <div className="space-y-1.5">
                <div
                  className={`${
                    isLarge ? 'text-sm' : 'text-[10.5px]'
                  } font-bold text-slate-900 flex items-center justify-between gap-2`}
                >
                  <span>คำสั่งสำคัญกรณีหัวใจหยุดเต้น หยุดหายใจ หรืออาการทรุดหนัก</span>
                  <span className="font-normal text-slate-500">
                    สถานที่ช่วงสุดท้ายที่ต้องการ:{' '}
                    <strong className="text-slate-900">
                      {formatPreferredPlace(record.preferredPlace, record.preferredPlaceOther)}
                    </strong>
                  </span>
                </div>

                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isLarge ? 'gap-3' : 'gap-2'}`}>
                  <DecisionTile
                    code="1"
                    label="นวดหัวใจกู้ชีพ (CPR)"
                    sublabel="ปั๊มหัวใจ / ช็อตไฟฟ้าหัวใจ"
                    value={record.preferences.cpr}
                    acceptText="ต้องการ CPR"
                    declineText="ไม่ต้องการ (DNR)"
                    isLarge={isLarge}
                  />
                  <DecisionTile
                    code="2"
                    label="ใส่ท่อช่วยหายใจ (ETT)"
                    sublabel="ใช้เครื่องช่วยหายใจ"
                    value={record.preferences.intubation}
                    acceptText="ต้องการใส่ท่อ"
                    declineText="ไม่ต้องการ (DNI)"
                    isLarge={isLarge}
                  />
                  <DecisionTile
                    code="3"
                    label="ส่งต่อโรงพยาบาลอื่น"
                    sublabel="Refer เพื่อการรักษาฉุกเฉิน"
                    value={record.preferences.referral}
                    acceptText="ต้องการส่งต่อ"
                    declineText="ไม่ต้องการส่งต่อ"
                    isLarge={isLarge}
                  />
                  <DecisionTile
                    code="4"
                    label="ยาลดเหนื่อย / ประคับประคอง"
                    sublabel="ดูแลเน้นความสุขสบายไม่ทรมาน"
                    value={record.preferences.dyspneaMedication}
                    acceptText="ต้องการรับยา"
                    declineText="ไม่ต้องการ"
                    isLarge={isLarge}
                    accentOnAccept
                  />
                </div>
              </div>

              {/* Compact Secondary Directives Strip */}
              <div
                className={`border border-slate-300 rounded-md bg-slate-50/50 grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 ${
                  isLarge ? 'text-xs' : 'text-[9.5px]'
                }`}
              >
                {[
                  { label: 'ยากระตุ้นความดัน', val: record.preferences.vasopressors },
                  { label: 'อาหารสายยาง', val: record.preferences.tubeFeeding },
                  { label: 'การเจาะคอ', val: record.preferences.tracheostomy },
                  { label: 'การผ่าตัด', val: record.preferences.surgery },
                  { label: 'การฟอกไต', val: record.preferences.dialysis },
                ].map((item) => (
                  <div key={item.label} className={isLarge ? 'px-3 py-2 text-center' : 'px-2 py-1.5 text-center'}>
                    <div className="text-slate-500">{item.label}</div>
                    <div
                      className={`font-bold mt-0.5 ${
                        item.val === 'decline'
                          ? 'text-rose-800'
                          : item.val === 'accept'
                            ? 'text-teal-800'
                            : 'text-slate-600'
                      }`}
                    >
                      {shortChoiceThai(item.val)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Short Care Wishes */}
              {noteSnippet && (
                <div
                  className={`${
                    isLarge ? 'text-xs px-3.5 py-2' : 'text-[9.5px] px-2.5 py-1.5'
                  } border border-slate-200 rounded-md text-slate-800 leading-snug`}
                >
                  <span className="font-bold text-slate-900">ความประสงค์เพิ่มเติม/จิตวิญญาณ:</span>{' '}
                  <span>{noteSnippet.slice(0, isLarge ? 260 : 170)}</span>
                </div>
              )}

              {/* Emergency Contacts & Care Team */}
              <div className={`grid grid-cols-12 gap-2.5 ${isLarge ? 'text-sm' : 'text-[10px]'}`}>
                <div
                  className={`col-span-12 sm:col-span-6 border border-slate-300 rounded-md ${
                    isLarge ? 'px-4 py-2.5 space-y-1' : 'px-3 py-1.5 space-y-0.5'
                  }`}
                >
                  <div className="font-bold text-slate-900 inline-flex items-center gap-1">
                    <Phone className={isLarge ? 'w-4 h-4 text-teal-700' : 'w-3 h-3 text-teal-700'} />
                    ผู้ตัดสินใจแทน / ติดต่อฉุกเฉิน
                  </div>
                  <div className="text-slate-800 leading-snug">
                    <strong>{primaryContactName}</strong>
                    {record.surrogateRelation ? ` (${record.surrogateRelation})` : ''}
                  </div>
                  <div className="font-mono-tabular text-slate-900 font-semibold">
                    โทรหลัก: {primaryContactPhone}
                    {secondaryPhone ? ` · สำรอง: ${secondaryPhone}` : ''}
                  </div>
                </div>

                <div
                  className={`col-span-12 sm:col-span-6 border border-slate-300 rounded-md flex items-center justify-between gap-3 ${
                    isLarge ? 'px-4 py-2.5' : 'px-3 py-1.5'
                  }`}
                >
                  <div className="min-w-0 leading-snug">
                    <div className="font-bold text-slate-900 truncate">{record.facilityName}</div>
                    <div className="text-slate-700 truncate">
                      แพทย์: {record.attendingPhysician || '-'}
                    </div>
                    <div className="text-slate-600 truncate">
                      ผู้บันทึก: {record.clinicianName || record.createdByName || '-'}
                    </div>
                  </div>
                  <div className="text-center border-2 border-slate-900 rounded-md px-2.5 py-1 shrink-0">
                    <div className={`${isLarge ? 'text-[10px]' : 'text-[8px]'} font-semibold text-slate-700`}>
                      ฉุกเฉินการแพทย์
                    </div>
                    <div
                      className={`${
                        isLarge ? 'text-2xl' : 'text-[16px]'
                      } font-extrabold font-mono-tabular leading-none text-rose-700`}
                    >
                      1669
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Verification Strip */}
              <div
                className={`${
                  isLarge ? 'text-[11px] pt-2' : 'text-[8.5px] pt-1.5'
                } border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-slate-600 font-mono-tabular`}
              >
                <span>
                  รหัสเอกสาร {record.id} · ปรับปรุงล่าสุด {formatThaiDateTime(lastUpdated)}
                </span>
                <span>
                  * คำสั่งนี้สามารถเปลี่ยนแปลงหรือทบทวนได้ตลอดเวลาโดยผู้ป่วยหรือผู้ตัดสินใจแทน
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
