// The 3D Mart mark: a shopping trolley inside a rounded tile. Vector, so it stays sharp at any size.
export default function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false">
      <defs>
        <linearGradient id="bm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill="url(#bm-g)" />
      <path d="M13 18h6l5 22h20l5-16H23" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28" cy="49" r="3.6" fill="#fff" />
      <circle cx="43" cy="49" r="3.6" fill="#fff" />
    </svg>
  )
}
