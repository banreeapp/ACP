export function HospitalEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ตราสัญลักษณ์โรงพยาบาลดอนพุด จังหวัดสระบุรี"
    >
      <circle cx="32" cy="32" r="30" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="24.5" fill="#F0FDFA" stroke="#0F766E" strokeWidth="1" />
      <path
        d="M32 14V50M25 20.5C27.5 18 36.5 18 39 20.5C41 22.5 39 26.5 32 28C25 29.5 23 33.5 25 36C27.5 38.5 36.5 38.5 39 36"
        stroke="#0F766E"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 21C23 19 27 21 32 25C37 21 41 19 45 21C43.5 26 39 28.5 32 28.5C25 28.5 20.5 26 19 21Z"
        fill="#0F766E"
        fillOpacity="0.16"
        stroke="#0F766E"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="13" r="2.2" fill="#0F766E" />
    </svg>
  );
}
