import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { PropertyTable } from './property-table';

test('displays shared pressures without rounding, with row and column headings', () => {
  const { rerender } = render(
    <PropertyTable
      name="waterSaturationPressure"
      caption="Water saturation pressure"
      label="Open saturation table"
      props={{ temperature: 'Temperature (°C)', pressure: 'Pressure (kPa)' }}
    />,
  );
  fireEvent.click(screen.getByText('Open saturation table'));
  const table = within(
    screen.getByRole('table', { name: 'Water saturation pressure' }),
  );
  expect(
    table.getAllByRole('columnheader').map(({ textContent }) => textContent),
  ).toEqual(['Temperature (°C)', 'Pressure (kPa)']);
  expect(table.getByRole('row', { name: '0.01 0.6117' })).toBeTruthy();
  expect(table.getByRole('row', { name: '25 3.1699' })).toBeTruthy();
  rerender(
    <PropertyTable
      name="toString"
      caption="Unknown"
      label="Unknown"
      props={{ pressure: 'Pressure' }}
    />,
  );
  expect(screen.queryByRole('table')).toBeNull();
});
