export function LogoMark({ size = 40 }: { size?: number }) {
  return <img src="/brand/logo.webp" width={size} height={size} alt="Logo ENFANTS BÉNIS Schools" className="shrink-0 rounded-full bg-white object-contain shadow-sm ring-2 ring-gold-400/70" />;
}
export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark size={compact ? 38 : 46} />
      <span className="leading-tight">
        <span className={`block font-extrabold tracking-wide ${compact ? 'text-base' : 'text-lg'} ${light ? 'text-white' : 'text-navy-800'}`}>ENFANTS BÉNIS</span>
        <span className={`block text-[11px] font-semibold uppercase tracking-[0.25em] ${light ? 'text-gold-400' : 'text-gold-600'}`}>Schools</span>
      </span>
    </span>
  );
}
