import styles from './primitives.module.css';

import type { ComponentPropsWithRef } from 'react';

type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: 'primary' | 'secondary';
};

/** A native button that defaults to a non-submit action. */
export function Button({
  type = 'button',
  variant = 'primary',
  className,
  ...props
}: ButtonProps) {
  const classes =
    variant === 'secondary'
      ? [styles.button, styles.secondary]
      : [styles.button];
  return (
    <button
      {...props}
      type={type}
      className={[...classes, className].filter(Boolean).join(' ')}
    />
  );
}
