import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { GridTransmission } from './grid-transmission';
import { MENDiagram } from './men-diagram';
import { diagramSchemas } from '../diagram-props';

afterEach(cleanup);

const interactive = {
  power: 22,
  resistance: 4,
  voltage: { min: 55, max: 220, step: 55, initial: 110 },
};

test('compares the selected and reference voltages at fixed power and resistance', () => {
  render(<GridTransmission mode="light" interactive={interactive} />);
  const slider = screen.getByRole('slider', { name: 'Transmission voltage' });
  expect(slider.getAttribute('aria-valuetext')).toBe('110 kilovolts');
  expect(screen.getByRole('status').textContent).toBe('200 A, 160 kW lost');
  expect(screen.getByRole('img').textContent).toContain('110 kV');
  fireEvent.click(screen.getByText('Show data table'));
  const table = screen.getByRole('table', {
    name: 'Line losses at 22 MW and 4 Ω',
  });
  expect(
    within(table).getByRole('row', { name: 'Reference 55 400 640' }),
  ).toBeTruthy();
  expect(
    within(table).getByRole('row', { name: 'Selected 110 200 160' }),
  ).toBeTruthy();

  fireEvent.change(slider, { target: { value: '220' } });
  expect(slider.getAttribute('aria-valuetext')).toBe('220 kilovolts');
  expect(screen.getByRole('status').textContent).toBe('100 A, 40 kW lost');
  expect(screen.getByRole('img').textContent).toContain('220 kV (model)');
  expect(
    within(table).getByRole('row', { name: 'Reference 55 400 640' }),
  ).toBeTruthy();
  expect(
    within(table).getByRole('row', { name: 'Selected 220 100 40' }),
  ).toBeTruthy();
});

test('rejects a slider with a starting voltage outside its range', () => {
  const schema = diagramSchemas['electrical/GridTransmission'];
  expect(schema.safeParse({ interactive }).success).toBe(true);
  expect(
    schema.safeParse({
      interactive: {
        ...interactive,
        voltage: { ...interactive.voltage, initial: 25 },
      },
    }).success,
  ).toBe(false);
});

test('shows the normal and fault return paths in the diagram and table', () => {
  render(<MENDiagram mode="light" interactive />);
  const fault = screen.getByRole('checkbox', {
    name: 'Show active-to-case fault',
  });
  expect(screen.queryByRole('checkbox', { checked: true })).toBeNull();
  fireEvent.click(screen.getByText('Show data table'));
  expect(screen.getByRole('table', { name: 'Normal operation' })).toBeTruthy();
  expect(
    screen.getByRole('img', {
      description: /load current returns through neutral/u,
    }),
  ).toBeTruthy();
  fireEvent.click(fault);
  expect(screen.getByRole('checkbox', { checked: true })).toBe(fault);
  expect(
    screen.getByRole('img', {
      description: /Current returns mainly via the protective conductor/u,
    }),
  ).toBeTruthy();
  expect(
    screen.getByRole('row', {
      name: /MEN link Connects the fault return to supply neutral/u,
    }),
  ).toBeTruthy();
  fireEvent.click(fault);
  expect(screen.getByRole('table', { name: 'Normal operation' })).toBeTruthy();
});
