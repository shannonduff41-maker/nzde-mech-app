import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { CheckAnswer } from './check-answer';
import { AnswerSpec } from '../../content/schema';

afterEach(cleanup);

test.each([
  { type: 'numeric', expr: '5', check: '3 + 2', unit: 'm' },
  { type: 'numeric', expr: '5', check: '3 + 2', unit: '1' },
  {
    type: 'notation',
    expr: '5',
    check: '3 + 2',
    unit: '1',
    form: 'engineering',
    sigFigs: 2,
  },
  { type: 'blank', accept: ['done'] },
])('edits a typed $type answer and keeps its input mode', (rawAnswer) => {
  const answer = AnswerSpec.parse(rawAnswer);
  const onChange = vi.fn();
  render(
    <CheckAnswer id="typed" answer={answer} raw="12" onChange={onChange} />,
  );
  const input = screen.getByRole('textbox', { name: /Answer/u });
  expect(input).toHaveProperty('value', '12');
  fireEvent.change(input, { target: { value: '42' } });
  expect(onChange).toHaveBeenCalledWith('42');
});

test('responds with one ID for radio choice and adds or removes checkbox selections', () => {
  const onChange = vi.fn();
  const base = {
    type: 'choice',
    options: [
      { id: 'a', text: 'Alpha' },
      { id: 'b', text: 'Beta' },
    ],
    correct: ['a'],
  };
  const view = render(
    <CheckAnswer
      id="choice"
      answer={AnswerSpec.parse(base)}
      raw={null}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Alpha' }));
  expect(onChange).toHaveBeenLastCalledWith('a');
  view.rerender(
    <CheckAnswer
      id="choice"
      answer={AnswerSpec.parse({ ...base, multiple: true })}
      raw={['a']}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Beta' }));
  expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Alpha' }));
  expect(onChange).toHaveBeenLastCalledWith([]);
});

test('renders the self-marked model and returns ticked criterion indexes', () => {
  const onChange = vi.fn();
  render(
    <CheckAnswer
      id="self"
      answer={AnswerSpec.parse({
        type: 'self-marked',
        modelAnswer: 'Explain the limit.',
        keyPoints: [{ text: 'Names a limit', marks: 1 }],
      })}
      raw={null}
      onChange={onChange}
    />,
  );
  expect(screen.getByText('Compare with the model answer')).toBeTruthy();
  expect(screen.getByText('Explain the limit.')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Names a limit' }));
  expect(onChange).toHaveBeenCalledWith(['0']);
});

test('preserves other matches when selecting and clears only the chosen row', () => {
  const onChange = vi.fn();
  const answer = AnswerSpec.parse({
    type: 'match',
    pairs: [
      ['Width', 'mm'],
      ['Duration', 's'],
    ],
  });
  render(
    <CheckAnswer
      id="match"
      answer={answer}
      raw={{ Width: 'mm' }}
      onChange={onChange}
    />,
  );
  const duration = screen.getByRole('combobox', { name: 'Duration' });
  fireEvent.change(duration, { target: { value: 's' } });
  expect(onChange).toHaveBeenLastCalledWith({ Width: 'mm', Duration: 's' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Width' }), {
    target: { value: '' },
  });
  expect(onChange).toHaveBeenLastCalledWith({});
});

test.each(['lcs', 'position'])(
  'keeps empty order slots for %s scoring',
  (scoring) => {
    const onChange = vi.fn();
    render(
      <CheckAnswer
        id="order"
        answer={AnswerSpec.parse({
          type: 'order',
          items: ['Open', 'Close'],
          scoring,
        })}
        raw={null}
        onChange={onChange}
      />,
    );
    fireEvent.change(
      screen.getByRole('combobox', { name: /(?:Position|Field) 2/u }),
      { target: { value: 'Close' } },
    );
    expect(onChange).toHaveBeenCalledWith(['', 'Close']);
  },
);

test.each([
  { type: 'hotspot', diagram: 'text', targets: [{ id: 'a', label: 'A' }] },
  { type: 'grid-sketch', generator: 'drawing' },
])('directs $type to the full practice player', (data) => {
  render(
    <CheckAnswer
      id="special"
      answer={AnswerSpec.parse(data)}
      raw={null}
      onChange={vi.fn()}
    />,
  );
  expect(
    screen.getByText('This question needs the practice player.'),
  ).toBeTruthy();
});
