import { useLesson } from './lesson-context';

import type { Cite as Citation } from '../../content/schema/cite';

/** Format a validated book citation with its authored reading location. */
export function Cite({ book, chapter, section, pages, note }: Citation) {
  const { paper } = useLesson();
  const entry = paper.shared.books[book];
  if (!entry) return null;
  const location = [
    chapter && `Chapter ${chapter}`,
    section && `Section ${section}`,
    pages && `pp. ${pages}`,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <li>
      {entry.authors.join(', ')}. <cite>{entry.title}</cite>
      {entry.edition && ` (${entry.edition})`}.
      {entry.publisher && ` ${entry.publisher}.`}
      {entry.year && ` ${String(entry.year)}.`}
      {location && ` ${location}.`}
      {note && ` ${note}`}
    </li>
  );
}
