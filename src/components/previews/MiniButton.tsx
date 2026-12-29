import type { ReactNode } from 'react';

/** Small flat pixel button for in-panel demo controls. */
export function MiniButton({ children, onClick, disabled, pressed }: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** set for toggles: renders aria-pressed + a filled style when on */
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={`border border-ink px-2.5 py-2 font-pixel text-[8px] leading-none shadow-[2px_2px_0_#0b1f1a] disabled:cursor-not-allowed disabled:opacity-40 ${
        pressed ? 'bg-foam text-ink' : 'bg-[rgba(127,216,201,0.12)] text-cream enabled:hover:bg-foam enabled:hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
