import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { AxialSection } from './axial-section';

afterEach(cleanup);

test('describes the actual hollow section and outward forces', () => {
  render(
    <AxialSection
      section={{ shape: 'annulus', diameters: [34, 17] }}
      force={18}
      compression={false}
      mode="high-contrast"
    />,
  );
  const diagram = screen.getByRole('img', {
    name: 'Axial tension and loaded section',
  });
  expect(diagram.textContent).toContain('⌀ 34 mm / ⌀ 17 mm');
  expect(diagram.textContent).toContain('18 kN at each end, point outwards');
  expect(diagram.querySelectorAll('circle')).toHaveLength(2);
});

test('describes a compressive load without inventing the area to be sized', () => {
  render(
    <AxialSection section={{ shape: 'rectangle' }} compression mode="light" />,
  );
  const diagram = screen.getByRole('img', {
    name: 'Axial compression and loaded section',
  });
  expect(diagram.textContent).toContain('Unknown area A');
  expect(diagram.textContent).toContain('point inwards through flat platens');
});
