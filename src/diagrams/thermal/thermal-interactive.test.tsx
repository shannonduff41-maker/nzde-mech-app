import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { HeatingCurve } from './heating-curve';
import { WallConduction } from './wall-conduction';
import { getDiagramSchema } from '../diagram-props';

afterEach(cleanup);

const properties = {
  solidCapacity: 2110,
  liquidCapacity: 4181,
  vapourCapacity: 2010,
  fusion: 334_000,
  vaporisation: 2_257_000,
};
const power = { min: 0.5, max: 2, step: 0.5, initial: 1 };
const layers = [
  { name: 'Brick', thickness: 0.1, conductivity: 0.7 },
  { name: 'Insulation', thickness: 0.05, conductivity: 0.05 },
];
const wall = {
  layer: 1,
  thickness: { min: 25, max: 100, step: 25 },
  conductivity: { min: 0.025, max: 0.1, step: 0.025 },
  area: 2,
};

test('changes the time axis and table at fixed phase-change temperatures and energy', () => {
  const { container } = render(
    <HeatingCurve
      mass={1}
      start={-10}
      end={110}
      properties={properties}
      mode="light"
      interactive={power}
    />,
  );
  fireEvent.click(screen.getByText('Show data table'));
  const slider = screen.getByRole('slider', { name: 'Heater power' });
  const table = within(screen.getByRole('table', { name: 'Heating stages' }));
  expect(table.getByRole('row', { name: 'Steam 110 3050 50.8' })).toBeTruthy();
  const drawing = container.querySelector('polyline:last-of-type');
  const points = drawing?.getAttribute('points');
  expect(points).toBeTruthy();
  fireEvent.change(slider, { target: { value: '2' } });
  expect(slider.getAttribute('aria-valuetext')).toBe('2 kilowatts');
  expect(table.getByRole('row', { name: 'Steam 110 3050 25.4' })).toBeTruthy();
  expect(drawing?.getAttribute('points')).not.toEqual(points);
});

test('changes wall flux and the temperature between layers with each slider', () => {
  render(
    <WallConduction
      layers={layers}
      left={24}
      right={8}
      mode="light"
      interactive={wall}
    />,
  );
  fireEvent.click(screen.getByText('Show data table'));
  const layersTable = within(
    screen.getByRole('table', { name: 'Wall layers' }),
  );
  expect(
    layersTable.getByRole('row', { name: 'Brick 100 0.7 22' }),
  ).toBeTruthy();
  expect(screen.getByText('28 W')).toBeTruthy();
  fireEvent.change(
    screen.getByRole('slider', { name: 'Insulation thickness' }),
    { target: { value: '100' } },
  );
  expect(screen.getByText('14.9 W')).toBeTruthy();
  fireEvent.change(
    screen.getByRole('slider', { name: 'Insulation conductivity' }),
    { target: { value: '0.1' } },
  );
  expect(
    layersTable.getByRole('row', { name: 'Insulation 100 0.1 8' }),
  ).toBeTruthy();
  expect(screen.getByText('28 W')).toBeTruthy();
});

test('validates selected layers and starting positions in the authored ranges', () => {
  const heating = getDiagramSchema('thermal/HeatingCurve');
  const conduction = getDiagramSchema('thermal/WallConduction');
  expect(
    heating?.safeParse({
      mass: 1,
      start: -10,
      end: 110,
      properties,
      interactive: power,
    }).success,
  ).toBe(true);
  expect(
    heating?.safeParse({
      mass: 1,
      start: -10,
      end: 110,
      properties,
      interactive: { ...power, initial: 3 },
    }).success,
  ).toBe(false);
  expect(
    conduction?.safeParse({ layers, left: 24, right: 8, interactive: wall })
      .success,
  ).toBe(true);
  expect(
    conduction?.safeParse({
      layers,
      left: 24,
      right: 8,
      interactive: { ...wall, layer: 2 },
    }).success,
  ).toBe(false);
  expect(
    conduction?.safeParse({
      layers,
      left: 24,
      right: 8,
      interactive: { ...wall, thickness: { min: 75, max: 100, step: 25 } },
    }).success,
  ).toBe(false);
  expect(
    conduction?.safeParse({
      layers,
      left: 24,
      right: 8,
      interactive: {
        ...wall,
        conductivity: { min: 0.075, max: 0.1, step: 0.025 },
      },
    }).success,
  ).toBe(false);
});
