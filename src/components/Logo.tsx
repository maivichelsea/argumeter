interface LogoProps {
  /** Mostrar la palabra "Argumeter" al lado del ícono. */
  withWord?: boolean;
  size?: number;
  className?: string;
}

/** Calendario de líneas con un día marcado y un birrete inclinado. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* contorno */}
        <rect x="3" y="6.5" width="21.5" height="21.5" rx="5" />
        {/* línea de encabezado */}
        <path d="M3 12.5h21.5" />
        {/* argollas */}
        <path d="M8.8 4v4.6M18.7 4v4.6" />
      </g>
      {/* días */}
      <g fill="currentColor">
        <circle cx="8.3" cy="17" r="1" />
        <circle cx="12.3" cy="17" r="1" />
        <circle cx="16.3" cy="17" r="1" />
        <circle cx="8.3" cy="21.6" r="1" />
        <circle cx="12.3" cy="21.6" r="1" />
        {/* día marcado */}
        <rect x="15" y="19.4" width="6" height="5.6" rx="1.4" />
      </g>
      <path d="M16.5 22.2l1.3 1.3 2-2.5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* birrete inclinado */}
      <g transform="rotate(-14 26 6)">
        <path d="M20.6 6.2L26 3.6l5.4 2.6L26 8.8z" fill="currentColor" />
        <path d="M22.6 7.3v2.5c1.9 1.2 4.9 1.2 6.8 0V7.3" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" fill="var(--bg, #fff)" />
        <path d="M30.6 6.6v3.4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Logo({ withWord = true, size = 28, className = '' }: LogoProps) {
  return (
    <span className={`logo ${className}`}>
      <LogoMark size={size} />
      {withWord && <span className="logo__word">Argumeter</span>}
    </span>
  );
}
