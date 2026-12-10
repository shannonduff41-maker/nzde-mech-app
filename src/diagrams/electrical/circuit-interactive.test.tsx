import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Circuit } from './circuit';
import { Waveform } from './waveform';

import type { CircuitNetlist } from './circuit-layout';

const netlist: CircuitNetlist = {
  terminals: ['a', 'b'],
  elements: [
    { id: 'E', kind: 'battery', from: 'a', to: 'b', label: 'Supply' },
    { id: 'A', kind: 'ammeter', from: 'a', to: 's', label: 'A' },
    { id: 'R1', kind: 'resistor', from: 's', to: 'c', label: 'R₁' },
    { id: 'R2', kind: 'resistor', from: 'c', to: 'b', label: 'R₂' },
    { id: 'R3', kind: 'resistor', from: 'c', to: 'b', label: 'R₃' },
    { id: 'V', kind: 'voltmeter', from: 'c', to: 'b', label: 'V' },
  ],
};
afterEach(cleanup);

const interactive = {
  supply: 12,
  resistances: { R1: 10, R2: 15, R3: 10 },
  vary: 'R3',
  min: 2,
  max: 60,
  step: 1,
};

describe('interactive circuit', () => {
  it('updates the supply current and the live table when the slider moves', () => {
    render(
      <Circuit netlist={netlist} mode="light" interactive={interactive} />,
    );
    const slider = screen.getByRole('slider', { name: 'R₃ resistance' });
    expect(slider.getAttribute('aria-valuetext')).toBe('10 ohms');
    expect(screen.getByText(/supply current 0\.75 A/u)).toBeTruthy();
    fireEvent.change(slider, { target: { value: '15' } });
    // 15 Ω ∥ 15 Ω = 7.5 Ω, I = 12 V ÷ 17.5 Ω.
    expect(screen.getByText(/15 Ω, supply current 0\.686 A/u)).toBeTruthy();
    const table = screen.getByRole('table');
    const voltmeter = within(table).getByRole('row', { name: /Voltmeter V/u });
    expect(voltmeter.textContent).toContain('5.14');
    const supply = within(table).getByRole('row', {
      name: /Supply \(whole circuit\)/u,
    });
    expect(supply.textContent).toContain('17.5');
  });

  it('draws a static schematic without the slider when not interactive', () => {
    render(<Circuit netlist={netlist} mode="light" />);
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('rejects a slider for a component that is not in the netlist', () => {
    expect(() =>
      render(
        <Circuit
          netlist={netlist}
          mode="light"
          interactive={{ ...interactive, vary: 'R9' }}
        />,
      ),
    ).toThrow('No resistor "R9"');
  });
});

describe('interactive waveform', () => {
  it('syncs the period and RMS readings with both sliders', () => {
    render(
      <Waveform
        peak={10}
        frequency={50}
        mode="light"
        interactive={{
          peak: { min: 1, max: 400, step: 1 },
          frequency: { min: 10, max: 100, step: 5 },
        }}
      />,
    );
    const [peak, frequency] = screen.getAllByRole('slider');
    if (!peak || !frequency) throw new Error('Missing sliders.');
    fireEvent.change(peak, { target: { value: '325' } });
    fireEvent.change(frequency, { target: { value: '25' } });
    expect((peak as HTMLInputElement).value).toBe('325');
    expect((frequency as HTMLInputElement).value).toBe('25');
    const table = screen.getByRole('table');
    expect(table.textContent).toContain('230');
    expect(table.textContent).toContain('40');
  });

  it('hides the RMS level and period when a question asks for them', () => {
    const { container } = render(
      <Waveform peak={10} frequency={50} mode="light" showResults={false} />,
    );
    expect(container.textContent).not.toContain('RMS');
    expect(container.textContent).toContain('T');
  });
});
