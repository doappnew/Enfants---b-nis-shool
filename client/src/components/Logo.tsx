export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logo ENFANTS BÉNIS Schools">
      <rect width="64" height="64" rx="15" fill="#0b2a5b" />
      <path d="M32 13l23 10.5L32 34 9 23.5z" fill="#e7b94a" />
      <path d="M17 33.5V44c0 4.4 6.7 8 15 8s15-3.6 15-8V33.5L32 40z" fill="#fff" />
      <path d="M55 24v14" stroke="#e7b94a" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="55" cy="40" r="2.6" fill="#e7b94a" />
    </svg>
  );
}
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark />
      <span className="leading-tight">
        <span className={`block text-lg font-extrabold tracking-wide ${light ? 'text-white' : 'text-navy-800'}`}>ENFANTS BÉNIS</span>
        <span className={`block text-xs font-semibold uppercase tracking-[0.25em] ${light ? 'text-gold-400' : 'text-gold-600'}`}>Schools</span>
      </span>
    </span>
  );
}
