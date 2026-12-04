import 'fake-indexeddb/auto';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { App } from './app';
import { appRoutes } from './router';
import { RouteError } from './routes/route-error';
import { studyRepositories } from './storage/repositories';
import { readTheme } from './ui/theme';

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('keeps the study hierarchy and indicates the current page and section', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/p/DE0000/m/m01/l/l01'],
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole('heading', {
    name: 'Speed and distance along a straight track',
  });
  expect(document.title).toBe(
    'Speed and distance along a straight track | MechStudy',
  );
  const main = screen.getByRole('main');
  const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
  const trail = within(breadcrumbs).getAllByRole('listitem');
  expect(trail.map((crumb) => crumb.textContent.replace(/^\//, ''))).toEqual([
    'Home',
    'Study',
    'Subject',
    'Module',
    'Lesson',
  ]);
  expect(
    within(breadcrumbs).getByText('Lesson').getAttribute('aria-current'),
  ).toBe('page');
  expect(
    within(screen.getByRole('navigation', { name: 'Primary' }))
      .getByRole('link', { name: 'Study' })
      .getAttribute('aria-current'),
  ).toBe('location');
  expect(
    within(main)
      .getByRole('link', { name: /^Practice this lesson/u })
      .getAttribute('href'),
  ).toBe('/practice/DE0000.m01.l01');

  fireEvent.click(within(breadcrumbs).getByRole('link', { name: 'Module' }));
  await within(main).findByRole('heading', {
    level: 1,
    name: 'Straight-line motion',
  });
  await waitFor(() => {
    expect(document.activeElement).toBe(main);
    expect(document.title).toBe('Straight-line motion | MechStudy');
  });
});

test('shows a recovery link inside the shell after a route fails', async () => {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        Component: App,
        children: [
          {
            ErrorBoundary: RouteError,
            children: [
              {
                path: 'failed',
                element: <h1>Failed page</h1>,
                handle: { title: 'Failed page' },
                loader: () => {
                  throw new Error('Internal diagnostic');
                },
              },
            ],
          },
          { index: true, Component: () => <h1>Home</h1> },
        ],
      },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  await act(async () => {
    await router.navigate('/failed');
  });
  const main = screen.getByRole('main');
  expect(
    await within(main).findByRole('heading', {
      name: 'This page couldn’t load',
    }),
  ).toBeTruthy();
  expect(screen.queryByText('Internal diagnostic')).toBeNull();
  const link = within(main).getByRole('link', { name: 'Return home' });
  fireEvent.click(link);
  expect(
    await within(main).findByRole('heading', { name: 'Home' }),
  ).toBeTruthy();
});

test('uses light for an invalid or unavailable stored theme', () => {
  localStorage.setItem('diploma-mech.theme', 'unknown-theme');
  expect(readTheme()).toBe('light');
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Denied');
  });
  expect(readTheme()).toBe('light');
});

test('changes theme immediately and keeps it after remounting', async () => {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/settings'],
  });
  const first = render(<RouterProvider router={router} />);
  const eInk = await screen.findByRole('radio', { name: /^E-ink/ });
  fireEvent.click(eInk);
  expect(document.documentElement.dataset.theme).toBe('e-ink');
  expect(readTheme()).toBe('e-ink');
  first.unmount();

  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole('radio', { name: /^E-ink/, checked: true }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: /^High contrast/ }));
  expect(document.documentElement.dataset.theme).toBe('high-contrast');
});

test.each([
  ['/study', 'Study'],
  ['/about', 'About MechStudy'],
  ['/formulas/DE4101', 'Formula book'],
  ['/formulas/DE0000#from-speed-to-distance', 'Formula book'],
  ['/practice/weak-spots', 'Practice'],
  ['/checkpoint/DE0000.m01', 'Checkpoint'],
  ['/review', 'Review'],
  ['/dev/components', 'Components'],
  ['/dev/diagrams?component=Axes', 'Diagrams'],
  ['/not-a-page', 'Page not found'],
])('renders the learner route %s', async (path, name) => {
  const router = createMemoryRouter(appRoutes);
  await router.navigate(path);
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('heading', { level: 1, name })).toBeTruthy();
});

test('saves prior study and the review limit through setup, then updates preferences', async () => {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/onboarding'],
  });
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole('heading', { name: 'Set up your study profile' }),
  ).toBeTruthy();
  const formData = new FormData();
  formData.set('name', 'Shannon');
  formData.set('reviewCap', 'no');
  await act(async () => {
    await router.navigate('/onboarding', { formMethod: 'post', formData });
  });
  expect(
    await screen.findByText('Use a daily review cap of 0 or more.'),
  ).toBeTruthy();
  formData.set('reviewCap', '2');
  formData.append('officialPass', 'DE4102');
  await act(async () => {
    await router.navigate('/onboarding', { formMethod: 'post', formData });
  });
  expect(await screen.findByText('Kia ora, Shannon.')).toBeTruthy();

  await act(async () => {
    await router.navigate('/study');
  });
  expect(
    await screen.findByRole('link', {
      name: /Engineering Mathematics 1.*Prior study/u,
    }),
  ).toBeTruthy();
  expect(screen.queryByText(/^DE4102/u)).toBeNull();
  await act(async () => {
    await router.navigate('/onboarding');
  });
  fireEvent.click(screen.getByText('Prior study', { exact: true }));
  expect(
    screen.getByRole('checkbox', {
      name: 'Engineering Mathematics 1',
      checked: true,
    }),
  ).toBeTruthy();
  await act(async () => {
    await router.navigate('/settings');
  });
  expect(
    await screen.findByRole('checkbox', {
      name: 'Engineering Mathematics 1',
      checked: true,
    }),
  ).toBeTruthy();
  const ahead = screen.getByRole('checkbox', { name: /Allow study ahead/u });
  const rail = screen.getByRole('checkbox', {
    name: 'Show rail-context problems',
  });
  const prior = screen.getByRole('checkbox', {
    name: 'Engineering Mathematics 1',
  });
  const changes: [HTMLElement, boolean][] = [
    [ahead, true],
    [rail, false],
    [prior, false],
  ];
  for (const [control, checked] of changes) {
    fireEvent.click(control);
    await waitFor(() => {
      expect(control).toHaveProperty('checked', checked);
      expect(control.getAttribute('aria-disabled')).toBe('false');
    });
    expect(screen.getByText('Study settings saved.')).toBeTruthy();
  }

  const skip = new FormData();
  skip.set('intent', 'skip');
  await act(async () => {
    await router.navigate('/onboarding', {
      formMethod: 'post',
      formData: skip,
    });
  });
  expect(
    await screen.findByRole('heading', { name: 'MechStudy' }),
  ).toBeTruthy();
});

test('keeps stored theory simulation preparation available to mastery', async () => {
  const { loadStudyGates } = await import('./routes/study-gates');
  const data = await loadStudyGates(new Date('2026-12-04T12:00:00.000Z'), () =>
    Promise.resolve({
      profile: {
        settings: {},
        officialResults: {},
        paperCompletion: { DE4101: { labComplete: true } },
      },
      evidence: [],
      checkpoints: [],
      exams: [],
      progress: [],
    }),
  );
  expect(data.assessments.get('DE4101')).toEqual({ labComplete: true });
});

test('links to help for a saved misconception and lists saved resources newest first', async () => {
  const now = new Date();
  const at = now.toISOString();
  await studyRepositories.attempts.add({
    templateId: 'DE4101.m01.t.prefix-convert',
    loId: 'DE4101.LO1',
    skillId: 'DE4101.LO1.s01',
    contentVersion: 'test-content',
    seed: 2026,
    difficulty: 'core',
    responses: [],
    mark: {
      awarded: 0,
      max: 1,
      durationMs: 1000,
      steps: [
        {
          stepId: 'convert',
          awarded: 0,
          max: 1,
          outcome: 'misconception',
          misconceptionId: 'prefix-case',
          feedback: [],
        },
      ],
    },
    masteryCredit: 0,
    timed: false,
    context: 'practice',
    at,
  });
  await studyRepositories.watchLater.save({
    id: 'DE4101/motion-graphs',
    videoId: 'ClCSbLcKDyE',
    title: 'Motion graphs',
    updatedAt: at,
  });
  await studyRepositories.watchLater.save({
    id: 'DE4101/force-diagrams',
    videoId: 'a1234567890',
    title: 'Force diagrams',
    updatedAt: new Date(+now - 60_000).toISOString(),
  });
  const router = createMemoryRouter(appRoutes);
  await router.navigate('/');
  render(<RouterProvider router={router} />);
  const weak = screen.getByRole('region', { name: 'Weak spots' });
  expect(within(weak).getByText(/lowercase m in a unit symbol/u)).toBeTruthy();
  expect(
    within(weak)
      .getByRole('link', { name: /Fix it/u })
      .getAttribute('href'),
  ).toBe('/p/DE4101/m/m01/l/l02');

  await act(async () => {
    await router.navigate('/settings');
  });
  const watch = screen.getByRole('region', { name: 'Watch later' });
  expect(
    within(watch)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Motion graphs', 'Force diagrams']);
});
