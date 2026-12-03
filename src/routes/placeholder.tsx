import { useParams } from 'react-router';

import { EmptyState } from '../ui/components/empty-state';
import { StudyLink } from '../ui/components/study-link';
import styles from '../ui/shell.module.css';

import type { Params } from 'react-router';

interface Destination {
  to: string;
  label: string;
}

export interface PlaceholderContent {
  title: string;
  description: string;
  links?: readonly Destination[] | ((params: Params) => readonly Destination[]);
}

/** Show a destination while its study feature is being built. */
export function Placeholder({ title, description, links }: PlaceholderContent) {
  const params = useParams();
  const destinations = typeof links === 'function' ? links(params) : links;
  return (
    <>
      <h1>{title}</h1>
      {destinations ? (
        <>
          <p>{description}</p>
          <ul className={styles.routeLinks}>
            {destinations.map(({ to, label }) => (
              <li key={to}>
                <StudyLink to={to} status="Open">
                  {label}
                </StudyLink>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState title="Nothing to show yet">
          <p>{description}</p>
        </EmptyState>
      )}
    </>
  );
}
