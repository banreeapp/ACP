import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_UI_PREFS,
  type UiAccentTheme,
  type UiDensity,
  type UiFontScale,
  type UiPreferences,
  type UiSidebarMode,
  type UiSurfaceMode,
} from '../types/uiPrefs';

interface UiPreferencesModalProps {
  prefs: UiPreferences;
  onChange: (next: UiPreferences) => void;
  onClose: () => void;
}

const ACCENT_OPTIONS: Array<{
  id: UiAccentTheme;
  label: string;
  desc?: string;
  swatchClass: string;
  featured?: boolean;
}> = [
  {
    id: 'moph',
    label: 'เขียวสาธารณสุขไทย (สธ.)',
    desc: 'อัตลักษณ์กระทรวงสาธารณสุข · #046938',
    swatchClass: 'bg-[#046938]',
    featured: true,
  },
  { id: 'teal', label: 'เขียวอมฟ้า (มาตรฐาน)', swatchClass: 'bg-[#0f766e]' },
  { id: 'blue', label: 'น้ำเงินโรงพยาบาล', swatchClass: 'bg-[#1d4ed8]' },
  { id: 'olive', label: 'เขียวใบไม้', swatchClass: 'bg-[#4d7c0f]' },
  { id: 'indigo', label: 'ม่วงคราม', swatchClass: 'bg-[#4338ca]' },
];

const SURFACE_OPTIONS: Array<{
  id: UiSurfaceMode;
  label: string;
  desc: string;
}> = [
  { id: 'crisp', label: 'สว่างมาตรฐาน', desc: 'ขาว-เทา คมชัด' },
  { id: 'warm', label: 'ถนอมสายตา', desc: 'โทนอุ่นลดแสงจ้า' },
  { id: 'contrast', label: 'คอนทราสต์สูง', desc: 'เส้นขอบและข้อความเข้ม' },
];

const FONT_SCALE_OPTIONS: Array<{ id: UiFontScale; label: string }> = [
  { id: 'normal', label: 'ปกติ (100%)' },
  { id: 'large', label: 'ใหญ่ขึ้น (110%)' },
  { id: 'xlarge', label: 'ใหญ่พิเศษ (120%)' },
];

const DENSITY_OPTIONS: Array<{ id: UiDensity; label: string }> = [
  { id: 'comfortable', label: 'โปร่งสบาย' },
  { id: 'compact', label: 'กระชับ (เห็นข้อมูลมากขึ้น)' },
];

const SIDEBAR_OPTIONS: Array<{ id: UiSidebarMode; label: string }> = [
  { id: 'expanded', label: 'แสดงชื่อเมนู' },
  { id: 'compact', label: 'ย่อเหลือไอคอน' },
];

export function UiPreferencesModal({
  prefs,
  onChange,
  onClose,
}: UiPreferencesModalProps) {
  const update = <K extends keyof UiPreferences>(key: K, val: UiPreferences[K]) => {
    onChange({ ...prefs, [key]: val });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าการแสดงผลและ UX/UI"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ตั้งค่าการแสดงผลและ UX/UI
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ปรับโทนสี พื้นผิว ขนาดตัวอักษร และความกระชับให้เหมาะกับการใช้งานบนหน้าจอของคุณ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            aria-label="ปิดหน้าต่างตั้งค่า"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* 1. Accent Theme */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">
              ชุดสีหลักของระบบ (Accent Color)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACCENT_OPTIONS.map((opt) => {
                const selected = prefs.accent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update('accent', opt.id)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                      opt.featured ? 'sm:col-span-2' : ''
                    } ${
                      selected
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.featured ? (
                      <span className="inline-flex items-center gap-0.5 shrink-0">
                        <span className="w-4 h-4 rounded-sm bg-[#046938]" />
                        <span className="w-2 h-4 rounded-sm bg-[#057d44]" />
                        <span className="w-2 h-4 rounded-sm bg-[#d1ede0] border border-[#a4dbc1]" />
                      </span>
                    ) : (
                      <span className={`w-4 h-4 rounded-sm shrink-0 ${opt.swatchClass}`} />
                    )}
                    <span className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-xs font-medium truncate">{opt.label}</span>
                      {opt.desc && (
                        <span className="text-[11px] text-slate-500 font-mono-tabular whitespace-nowrap">
                          {opt.desc}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Surface Comfort */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">
              พื้นผิวหน้าจอและความคมชัด (Surface &amp; Contrast)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SURFACE_OPTIONS.map((opt) => {
                const selected = prefs.surface === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update('surface', opt.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Font Scale */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">
              ขนาดตัวอักษร (Font Scale)
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {FONT_SCALE_OPTIONS.map((opt) => {
                const selected = prefs.fontScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update('fontScale', opt.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Density & Sidebar Split */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                ความหนาแน่นตาราง (Density)
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {DENSITY_OPTIONS.map((opt) => {
                  const selected = prefs.density === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('density', opt.id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors truncate ${
                        selected
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                แถบเมนูด้านข้าง (Sidebar)
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {SIDEBAR_OPTIONS.map((opt) => {
                  const selected = prefs.sidebarMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('sidebarMode', opt.id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors truncate ${
                        selected
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5. Reduced Motion */}
          <label className="flex items-start justify-between gap-4 pt-2 border-t border-slate-200 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                ลดแอนิเมชันการเคลื่อนไหว (Reduced Motion)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                เหมาะสำหรับเครื่องคอมพิวเตอร์รุ่นเก่าหรือผู้ที่ต้องการการเปลี่ยนหน้าแบบทันที
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => update('reducedMotion', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-teal-700 rounded shrink-0"
            />
          </label>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_UI_PREFS)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 bg-white rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            คืนค่าเริ่มต้น
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}
