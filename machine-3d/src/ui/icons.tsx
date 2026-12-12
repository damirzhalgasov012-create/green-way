import type { WasteKind } from '../config/waste';

/** Small line icons for the waste picker. */
export function WasteIcon({ kind, className = 'h-7 w-7' }: { kind: WasteKind; className?: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'plasticBottle':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M10 2h4v2.5l1.5 2.5c.6 1 1 2 1 3.2V20a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V10.2c0-1.2.4-2.2 1-3.2L10 4.5z" />
          <path d="M7.5 12h9M7.5 16h9" />
        </svg>
      );
    case 'plasticPackaging':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M3 10h18l-1.5 8a2 2 0 0 1-2 1.6h-11a2 2 0 0 1-2-1.6z" />
          <path d="M4 10c0-2 1.5-4 4-4h8c2.5 0 4 2 4 4" />
        </svg>
      );
    case 'cardboardBox':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" />
          <path d="M3 7.5 12 12l9-4.5M12 12v9M7.5 5.2l9 4.5" />
        </svg>
      );
    case 'paperNotebook':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <rect x="5" y="3" width="14" height="18" rx="1.5" />
          <path d="M9 3v18M12 8h4M12 11h4" />
          <path d="M4 6h2M4 10h2M4 14h2M4 18h2" />
        </svg>
      );
    case 'metalCan':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <ellipse cx="12" cy="5" rx="6" ry="2" />
          <path d="M6 5v14c0 1.1 2.7 2 6 2s6-.9 6-2V5" />
          <path d="M6 9.5c0 1.1 2.7 2 6 2s6-.9 6-2" />
        </svg>
      );
    case 'unknownItem':
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <rect x="6" y="2.5" width="12" height="3" rx="1" />
          <path d="M7 5.5h10v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" />
          <path d="M10.3 11a1.8 1.8 0 1 1 2.6 1.6c-.6.3-.9.7-.9 1.3M12 16.6v.1" />
        </svg>
      );
  }
}

export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className}>
      <path d="M20 4.5a15.5 15.5 0 1 1-13.4 7.7" fill="none" stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M3.5 6.8 7.3 13l6.2-3.3" fill="none" stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 27c-1-9 6-13.5 14-13-.2 8.5-5.5 14-14 13z" fill="#22c55e" />
      <path d="M13.5 26.5c3-4.5 6.5-8 11-10.5" stroke="#0b0d0e" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
