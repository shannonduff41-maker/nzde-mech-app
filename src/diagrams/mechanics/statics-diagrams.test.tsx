import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { CompositeArea } from './composite-area';
import { Lever } from './lever';
import { ParticleFBD } from './particle-fbd';
import { PulleySystem } from './pulley-system';
import { StaticsPair } from './statics-pair';

afterEach(cleanup);

test('draws the lever arms and a couple using their given force directions', () => {
  render(
    <>
      <Lever
        loads={[
          { at: 0.16, direction: 'up', label: 'Rod' },
          { at: 0.78, direction: 'down', label: 'Hand', magnitude: 247 },
        ]}
      />
      <Lever
        pivot={false}
        loads={[
          { at: 0, direction: 'down', label: 'F', magnitude: 84 },
          { at: 0.24, direction: 'up', label: 'F', magnitude: 84 },
        ]}
      />
    </>,
  );
  const lever = screen.getByRole('img', { name: 'Lever with a pivot' });
  expect(lever.querySelector('desc')?.textContent).toContain(
    'Hand 247 N acts downwards at 0.78 m',
  );
  expect(within(lever).getByText('0.16 m')).toBeTruthy();
  const couple = screen.getByRole('img', { name: 'Lever with a force couple' });
  expect(couple.querySelector('desc')?.textContent).toContain(
    'F 84 N acts upwards at 0.24 m',
  );
  expect(within(couple).getByText('0.24 m')).toBeTruthy();
});

test('preserves the setup in accessible descriptions without revealing answers', () => {
  render(
    <>
      <CompositeArea
        parts={[{ kind: 'rectangle', x: 0, y: 0, width: 120, height: 60 }]}
        showCentroid={false}
      />
      <ParticleFBD
        forces={[{ label: 'Inclined stay', angle: 135, schematic: true }]}
      />
      <PulleySystem kind="moving" load={136} showTension={false} />
    </>,
  );
  const area = screen.getByRole('img', { name: 'Composite area' });
  expect(area.querySelector('desc')?.textContent).toContain('120 mm wide');
  expect(area.querySelector('desc')?.textContent).not.toContain('centroid C');
  expect(within(area).queryByText('C')).toBeNull();
  const knot = screen.getByRole('img', { name: 'Particle free-body diagram' });
  expect(knot.querySelector('desc')?.textContent).toContain(
    'Inclined stay is shown schematically.',
  );
  expect(knot.querySelector('desc')?.textContent).not.toContain('135°');
  const pulley = screen.getByRole('img', { name: /Movable pulley/u });
  expect(pulley.querySelector('desc')?.textContent).toContain('136 N');
  expect(pulley.querySelector('desc')?.textContent).not.toContain('68 N');
});

test('shows both setups with the matching loads and conceals support reactions', () => {
  render(
    <StaticsPair
      mode="high-contrast"
      forces={[{ label: 'F₁', angle: 90, magnitude: 176 }]}
      model={{
        length: 8,
        points: [{ at: 1, force: 8.8 }],
        distributed: [{ from: 2, to: 6, rate: 4.6 }],
        selfWeight: 1.2,
      }}
    />,
  );
  expect(
    screen
      .getByRole('img', { name: 'Particle free-body diagram' })
      .querySelector('desc')?.textContent,
  ).toContain('176 N acts at 90°');
  const beam = screen.getByRole('img', { name: 'Simply supported beam' });
  expect(beam.querySelector('desc')?.textContent).toContain(
    '8.8 kN point load',
  );
  expect(beam.querySelector('desc')?.textContent).not.toContain(
    'Vertical reactions',
  );
});
