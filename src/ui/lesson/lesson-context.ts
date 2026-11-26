import { createContext, useContext } from 'react';

import type { LessonContent, PaperContent } from '../../content/load';
import type { Theme } from '../theme';

export const LessonContext = createContext<{
  paper: PaperContent;
  lesson: LessonContent;
  theme: Theme;
} | null>(null);

/** Access the validated catalogue and local study controls for this lesson. */
export function useLesson() {
  const context = useContext(LessonContext);
  if (!context) throw new Error('This component needs a lesson.');
  return context;
}
