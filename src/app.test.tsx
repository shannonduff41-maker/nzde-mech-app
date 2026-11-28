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
    'Speed and distance along a straight track | Diploma Mech',
  );
  const main = screen.getByRole('main');
  const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
  const trail = within(breadcrumbs).getAllByRole('listitem');
  expect(trail.map((crumb) => crumb.textContent.replace(/^\//, ''))).toEqual([
    'Home',
    'Study',
    'Paper',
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
    expect(document.title).toBe('Straight-line motion | Diploma Mech');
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
