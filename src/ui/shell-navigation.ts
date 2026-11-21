export const primaryNavigation = {
  home: { label: 'Home', to: '/', icon: '⌂' },
  study: { label: 'Study', to: '/study', icon: '▤' },
  review: { label: 'Review', to: '/review', icon: '↻' },
  formulas: { label: 'Formulas', to: '/formulas', icon: 'ƒ' },
  more: { label: 'More', to: '/more', icon: '···' },
};

export type NavigationSection = keyof typeof primaryNavigation;

export interface PageHandle {
  title: string;
  section?: NavigationSection;
}

/** Return shell metadata from a React Router match. */
export function isPageHandle(handle: unknown): handle is PageHandle {
  if (typeof handle !== 'object' || handle === null || !('title' in handle))
    return false;
  if (typeof handle.title !== 'string') return false;
  return (
    !('section' in handle) ||
    (typeof handle.section === 'string' &&
      Object.hasOwn(primaryNavigation, handle.section))
  );
}
