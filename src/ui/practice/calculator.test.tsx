import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { Calculator } from './calculator';

afterEach(cleanup);

test('uses the keypad, edits at the cursor and retains precise ANS after changing the display', () => {
  render(<Calculator />);
  const input = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Expression',
  });
  const display = screen.getByLabelText('Calculator result');
  const press = (name: string | RegExp) => {
    fireEvent.click(screen.getByRole('button', { name }));
  };
  press('1');
  press('÷');
  press('7');
  press(/Calculate$/u);
  expect(display.textContent).toBe('0.1428571429');

  fireEvent.change(screen.getByLabelText('Display'), {
    target: { value: 'scientific' },
  });
  fireEvent.change(screen.getByLabelText('Significant figures'), {
    target: { value: '3' },
  });
  expect(display.textContent).toBe('1.43 × 10⁻¹');
  press('×');
  press('7');
  expect(input.value).toBe('ANS*7');
  press(/Calculate$/u);
  expect(display.textContent).toBe('1.00 × 10⁰');

  press(/Store answer/u);
  press(/Add answer/u);
  press(/Subtract answer/u);
  expect(screen.getByText('M = 1')).toBeTruthy();
  press(/Clear memory/u);
  press(/Clear expression/u);
  press(/Recall memory/u);
  expect(input.value).toBe('M');
  press(/Delete character/u);
  expect(input.value).toBe('');
  press(/Calculate$/u);
  expect(display.textContent).toMatch(/Check the expression/u);

  fireEvent.change(input, { target: { value: 'sin(pi/2)' } });
  fireEvent.change(screen.getByLabelText('Angle'), {
    target: { value: 'rad' },
  });
  press(/Calculate$/u);
  expect(display.textContent).toBe('1.00 × 10⁰');
  fireEvent.click(screen.getByText('Calculation history'));
  press('Use result of 1/7');
  expect(input.value).toBe('0.142857142857143');
});

test('stores and recalls a named variable and uses reciprocal, square and ENG', () => {
  render(<Calculator />);
  const input = screen.getByRole('textbox', { name: 'Expression' });
  const display = screen.getByLabelText('Calculator result');
  const press = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));
  fireEvent.change(input, { target: { value: '(-8)^(1/3)' } });
  fireEvent.change(screen.getByLabelText('Register'), {
    target: { value: 'Y' },
  });
  press('STO');
  expect(display.textContent).toBe('−2');
  press(/Clear expression/u);
  press('RCL');
  press(/Reciprocal/u);
  press(/Calculate$/u);
  expect(display.textContent).toBe('−0.5');
  press(/^x² Square$/u);
  press(/Calculate$/u);
  fireEvent.change(screen.getByLabelText('Display'), {
    target: { value: 'engineering' },
  });
  expect(display.textContent).toBe('250 × 10⁻³');
});
