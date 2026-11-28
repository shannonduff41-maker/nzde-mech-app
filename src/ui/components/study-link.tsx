import { Link } from 'react-router';

import { Badge } from './badge';
import styles from './study-link.module.css';

import type { ComponentProps } from 'react';

type StudyLinkProps = {
  status?: string;
  emphasis?: boolean;
} & (
  | (ComponentProps<typeof Link> & { href?: never })
  | (ComponentProps<'a'> & { to?: never; href: string })
);

/** Make the whole row an operable target with a visible status chip. */
export function StudyLink({
  children,
  status,
  emphasis,
  ...props
}: StudyLinkProps) {
  const className = [styles.link, emphasis && styles.emphasis, props.className]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      <span className={styles.label}>{children}</span>
      {status && <Badge>{status}</Badge>}
    </>
  );
  const attributes = { className, 'data-study-link': true };
  return props.href !== undefined ? (
    <a {...props} {...attributes}>
      {content}
    </a>
  ) : (
    <Link {...props} {...attributes}>
      {content}
    </Link>
  );
}
