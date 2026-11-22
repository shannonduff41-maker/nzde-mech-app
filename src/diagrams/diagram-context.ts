import { createContext, useContext } from 'react';

import type { createViewBox } from './geometry';
import type { DiagramTheme } from './theme';

interface DiagramContext extends ReturnType<typeof createViewBox> {
  theme: DiagramTheme;
}

export const DiagramContext = createContext<DiagramContext | null>(null);

/** Read the shared theme and world mapping inside a Diagram. */
export function useDiagram() {
  const context = useContext(DiagramContext);
  if (!context) throw new Error('Diagram primitives must be inside a Diagram.');
  return context;
}
