import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { TensileLab } from './tensile-lab';
import {
  measureTensileTrial,
  simulateTensileTrial,
  tensileMeasurements,
} from './tensile-model';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test('changes material and scale, synchronises the table, marks answers, and starts a fresh trial', () => {
  render(<TensileLab seed={410604} mode="light" />);
  expect(
    screen.getByRole('img', { name: 'Measured load–extension curve' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByText('Show data table'));
  expect(
    within(screen.getByRole('table')).getByRole('columnheader', {
      name: 'Load (kN)',
    }),
  ).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Material' }), {
    target: { value: 'aluminium' },
  });
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Convert to stress and strain' }),
  );
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Magnify the early readings' }),
  );
  expect(
    screen.getByRole('img', {
      name: 'Measured engineering stress–strain curve',
    }),
  ).toBeTruthy();
  expect(
    within(screen.getByRole('table')).getAllByRole('rowheader'),
  ).toHaveLength(12);
  expect(
    within(screen.getByRole('table')).getByRole('columnheader', {
      name: 'Engineering stress (MPa)',
    }),
  ).toBeTruthy();
  const result = measureTensileTrial(simulateTensileTrial('aluminium', 410604));
  for (const { key, label } of tensileMeasurements) {
    fireEvent.change(
      screen.getByRole('textbox', {
        name: key === 'yieldStress' ? '0.2% proof stress (MPa)' : label,
      }),
      {
        target: {
          value: key === 'reduction' ? '0' : result[key].toPrecision(3),
        },
      },
    );
  }
  fireEvent.click(screen.getByRole('button', { name: 'Check lab results' }));
  expect(screen.getAllByText(/Within tolerance/u)).toHaveLength(4);
  expect(screen.getByText(/Review your calculation/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Run next specimen' }));
  expect(screen.getByText(/^Trial 2/u)).toBeTruthy();
  expect(
    screen
      .getAllByRole<HTMLInputElement>('textbox')
      .every((input) => input.value === ''),
  ).toBe(true);
  expect(screen.queryByText(/Within tolerance/u)).toBeNull();
});

test('restores the current trial and pending responses on reload', () => {
  const { unmount } = render(<TensileLab seed={100} mode="light" />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Material' }), {
    target: { value: 'aluminium' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Run next specimen' }));
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Young’s modulus (GPa)' }),
    { target: { value: '70.2' } },
  );
  unmount();
  render(<TensileLab seed={100} mode="light" />);
  expect(screen.getByText(/^Trial 2 · Aluminium alloy/u)).toBeTruthy();
  expect(
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Young’s modulus (GPa)',
    }).value,
  ).toBe('70.2');
});

test('recovers from an invalid stored draft', () => {
  localStorage.setItem('diploma-mech.tensile-lab.v1.100', '{"trialNumber":-1}');
  render(<TensileLab seed={100} mode="light" />);
  expect(screen.getByText(/^Trial 1 · Mild steel/u)).toBeTruthy();
});
