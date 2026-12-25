import type { ReactNode } from 'react';

/** The lit cinema sign: it announces the app first, and then your movie. */
export const Sign = ({
  size,
  children,
}: {
  size: 'short' | 'medium' | 'long';
  children: ReactNode;
}) => (
  <div className="sign" data-size={size}>
    {children}
  </div>
);
