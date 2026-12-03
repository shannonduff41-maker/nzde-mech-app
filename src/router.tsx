import { createBrowserRouter } from 'react-router';

import { App } from './app';
import { contentIndex, loadPaper } from './content/load';
import { lessonLoader } from './routes/lesson/loader';
import { RouteError } from './routes/route-error';
import { ShellError } from './routes/shell-error';

import type { PlaceholderContent } from './routes/placeholder';
import type { PageHandle } from './ui/shell-navigation';
import type { RouteObject } from 'react-router';

const samplePaper = 'DE0000';

function page(
  path: string,
  content: PlaceholderContent & PageHandle,
  children?: RouteObject[],
): RouteObject {
  const { title, section } = content;
  const handle = section ? { title, section } : { title };
  const lazy = async () => {
    const { Placeholder } = await import('./routes/placeholder');
    return { Component: () => <Placeholder {...content} /> };
  };
  return children
    ? { path, handle, children: [{ index: true, lazy }, ...children] }
    : { path, handle, lazy };
}

async function outline() {
  const { StudyOutline: Component, outlineLoader: loader } =
    await import('./routes/study-outline');
  return { Component, loader };
}

function timedAssessment(path: string, title: string): RouteObject {
  return {
    path,
    handle: { title, section: 'study' },
    loader: async (args) =>
      (await import('./routes/exam/loader')).assessmentLoader(args),
    lazy: async () => ({
      Component: (await import('./routes/exam/assessment')).default,
    }),
  };
}

const routes: RouteObject[] = [
  {
    index: true,
    handle: { title: 'Diploma Mech', section: 'home' },
    lazy: async () => {
      const [{ default: Component }, { loadDashboard }] = await Promise.all([
        import('./routes/dashboard/dashboard'),
        import('./routes/dashboard/loader'),
      ]);
      return { Component, loader: () => loadDashboard() };
    },
  },
  {
    path: 'onboarding',
    handle: { title: 'Set up your study plan', section: 'home' },
    action: async (args) =>
      (await import('./routes/settings/profile-action')).profileAction(args),
    lazy: async () => {
      const { default: Component, loader } =
        await import('./routes/settings/onboarding');
      return { Component, loader };
    },
  },
  {
    path: 'study',
    handle: { title: 'Study', section: 'study' },
    lazy: async () => {
      const { default: Component, loader } =
        await import('./routes/study-index');
      return { Component, loader };
    },
  },
  {
    path: 'p/:paper',
    handle: { title: 'Paper', section: 'study' },
    children: [
      { index: true, lazy: outline },
      {
        path: 'studio/:caseId?/:artefactId?',
        handle: { title: 'Assessment studio' },
        lazy: async () => {
          const { default: Component, loader } =
            await import('./routes/studio/studio');
          return { Component, loader };
        },
      },
      {
        path: 'rehearsal',
        handle: { title: 'Oral rehearsal' },
        lazy: async () => {
          const { default: Component, loader } =
            await import('./routes/studio/rehearsal');
          return { Component, loader };
        },
      },
      {
        path: 'm/:module',
        handle: { title: 'Module' },
        children: [
          { index: true, lazy: outline },
          {
            path: 'l/:lesson',
            handle: { title: 'Lesson' },
            loader: lessonLoader,
            lazy: async () => ({
              Component: (await import('./routes/lesson/lesson')).default,
            }),
          },
        ],
      },
    ],
  },
  {
    path: 'practice/:scope',
    handle: { title: 'Practice', section: 'study' },
    loader: async (args) =>
      (await import('./routes/practice/loader')).loader(args),
    lazy: async () => ({
      Component: (await import('./routes/practice/practice')).default,
    }),
  },
  {
    path: 'review',
    handle: { title: 'Review', section: 'review' },
    loader: async () => (await import('./routes/review/loader')).loader(),
    lazy: async () => ({
      Component: (await import('./routes/review/review')).default,
    }),
  },
  timedAssessment('checkpoint/:module', 'Checkpoint'),
  timedAssessment('exam/:paper/:mock', 'Mock exam'),
  page(
    'formulas',
    {
      title: 'Formulas',
      section: 'formulas',
      description: 'Choose a paper to open its formula book.',
      links: [{ to: samplePaper, label: 'Example formula book' }],
    },
    [
      {
        path: ':paper',
        handle: { title: 'Formula book' },
        lazy: async () => {
          const { default: Component, loader } =
            await import('./routes/formula-book/formula-book');
          return { Component, loader };
        },
      },
    ],
  ),
  page('more', {
    title: 'More',
    section: 'more',
    description: 'Open search, settings or an example mock exam.',
    links: [
      { to: '/search', label: 'Search' },
      { to: '/settings', label: 'Settings' },
      { to: `/exam/${samplePaper}/mock-a`, label: 'Example mock exam' },
    ],
  }),
  page('search', {
    title: 'Search',
    section: 'more',
    description:
      'Search will be available once there are lessons and formulas to find.',
  }),
  {
    path: 'settings',
    handle: { title: 'Settings', section: 'more' },
    action: async (args) =>
      (await import('./routes/settings/profile-action')).profileAction(args),
    lazy: async () => {
      const { default: Component, loader } =
        await import('./routes/settings/settings');
      return { Component, loader };
    },
  },
  {
    path: 'dev/diagrams',
    handle: { title: 'Diagrams' },
    lazy: async () => ({
      Component: (await import('./routes/dev/diagrams')).default,
    }),
  },
  {
    path: 'dev/components',
    handle: { title: 'Components' },
    lazy: async () => ({
      Component: (await import('./routes/dev/components')).default,
    }),
  },
  page('dev/*', {
    title: 'Developer tools',
    description: 'Preview reusable components and diagrams.',
    links: [
      { to: '/dev/components', label: 'Components' },
      { to: '/dev/diagrams', label: 'Diagrams' },
    ],
  }),
  page('*', {
    title: 'Page not found',
    description: 'This address doesn’t match a page in Diploma Mech.',
    links: [{ to: '/', label: 'Return home' }],
  }),
];

/** Shell routes can also be used with a memory router for integration tests. */
export const appRoutes: RouteObject[] = [
  {
    path: '/',
    loader: () => ({ contentIndex, loadPaper }),
    ErrorBoundary: ShellError,
    HydrateFallback: () => (
      <main>
        <p role="status">Loading Diploma Mech…</p>
      </main>
    ),
    children: [
      {
        Component: App,
        children: [{ ErrorBoundary: RouteError, children: routes }],
      },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
