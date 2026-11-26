import { Link } from 'react-router';

import { useLesson } from './lesson-context';

import type { ComponentProps } from 'react';

/** Route authored links to their compiled lesson or formula-sheet destination. */
export function LessonLink({ href, children, ...props }: ComponentProps<'a'>) {
  const { lesson } = useLesson();
  const target =
    href && (Object.hasOwn(lesson.links, href) ? lesson.links[href] : href);
  return target?.startsWith('/') && !target.startsWith('//') ? (
    <Link to={target} {...props}>
      {children}
    </Link>
  ) : (
    <a href={target} {...props}>
      {children}
    </a>
  );
}
