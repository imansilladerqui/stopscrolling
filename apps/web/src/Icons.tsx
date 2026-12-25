import type { ReactNode } from 'react';

const icon = (children: ReactNode) =>
  function Icon({ size = 20 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {children}
      </svg>
    );
  };
const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export const Heart = icon(
  <path
    fill="currentColor"
    d="M12 21C5 15 2 11.5 2 7.500 2 4.500 4.300 2.500 7 2.500c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2 5 5 0 4-3 7.500-10 13.500z"
  />,
);
export const Cross = icon(<path {...stroke} d="M5 5l14 14M19 5L5 19" />);
export const Play = icon(<path fill="currentColor" d="M6 3.500v17l14-8.500z" />);
export const Star = icon(
  <path
    fill="currentColor"
    d="M12 2l3 6.700 7.300.800-5.400 4.900 1.500 7.200L12 18l-6.400 3.600 1.500-7.200L1.700 9.500 9 8.700z"
  />,
);
/** The logo: a lit cinema sign. */
export const Logo = () => (
  <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="10" fill="var(--sign)" />
    <path d="M0 14.500h64M0 49.500h64" stroke="var(--ink)" strokeWidth="3" opacity=".35" />
    <path d="M23 18v28l24-14z" fill="var(--ink)" />
  </svg>
);
