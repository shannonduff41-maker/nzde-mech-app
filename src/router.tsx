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
const sampleModule = 'm01';
const sampleLesson = 'l01';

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

const routes: RouteObject[] = [
  {
    index: true,
    handle: { title: 'Diploma Mech', section: 'home' },
    lazy: async () => ({
      Component: (await import('./routes/dashboard/dashboard')).default,
    }),
  },
  page('study', {
    title: 'Study',
    section: 'study',
    description:
      'Open an example paper to see how modules and lessons are organised.',
    links: [{ to: `/p/${samplePaper}`, label: 'Example paper' }],
  }),
  page(
    'p/:paper',
    {
      title: 'Paper',
      section: 'study',
      description: 'Modules and assessments for this paper will appear here.',
      links: ({ paper }) => [
        { to: `m/${sampleModule}`, label: 'Example module' },
        {
          to: `/practice/${paper ?? samplePaper}`,
          label: 'Practise this paper',
        },
      ],
    },
    [
      page(
        'm/:module',
        {
          title: 'Module',
          description:
            'Lessons and the checkpoint for this module will appear here.',
          links: ({ paper, module }) => [
            { to: `l/${sampleLesson}`, label: 'Example lesson' },
            {
              to: `/practice/${paper ?? samplePaper}.${module ?? sampleModule}`,
              label: 'Practise this module',
            },
            {
              to: `/checkpoint/${paper ?? samplePaper}.${module ?? sampleModule}`,
              label: 'Example checkpoint',
            },
          ],
        },
        [
          {
            path: 'l/:lesson',
            handle: { title: 'Lesson' },
            loader: lessonLoader,
            lazy: async () => ({
              Component: (await import('./routes/lesson/lesson')).default,
            }),
          },
        ],
      ),
    ],
  ),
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
  page('checkpoint/:module', {
    title: 'Checkpoint',
    section: 'study',
    description:
      'Checkpoint questions will appear here when they’re available.',
  }),
  page('exam/:paper/:mock', {
    title: 'Mock exam',
    section: 'study',
    description: 'Mock exam questions will appear here when they’re available.',
  }),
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
    lazy: async () => ({
      Component: (await import('./routes/settings/settings')).default,
    }),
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
