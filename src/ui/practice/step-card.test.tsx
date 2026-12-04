import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { StepCard } from './step-card';
import { AnswerSpec } from '../../content/schema';
import { choiceOrder } from '../../engine/templates/choice-order';

import type { Response } from '../../engine/marking';
import type { ComponentProps } from 'react';

afterEach(cleanup);

const blank: Response = {
  stepId: 'answer',
  raw: null,
  usedHints: 0,
  revealed: false,
  ms: 0,
};

const props = {
  index: 0,
  unit: '',
  hints: [],
  solution: 'Apply the sign convention.',
  modelAnswer: 'Positive.',
  busy: false,
  theme: 'light',
  onUnit: () => undefined,
  onReveal: () => undefined,
  onFocus: () => undefined,
  onBlur: () => undefined,
} satisfies Partial<ComponentProps<typeof StepCard>>;

test('saves shuffled option IDs and replays the saved keyboard order with a different seed', async () => {
  const answer = AnswerSpec.parse({
    type: 'choice',
    options: [
      { id: 'mass', text: 'Mass' },
      { id: 'force', text: 'Force' },
      { id: 'time', text: 'Time' },
      { id: 'none', text: 'None of these', fixed: true },
    ],
    correct: ['force'],
  });
  if (answer.type !== 'choice') throw new Error('Expected a choice.');
  const seed = 11;
  const order = choiceOrder(answer, seed).map(({ id }) => id);
  const replaySeed = [12, 13, 14, 15].find(
    (candidate) =>
      choiceOrder(answer, candidate)
        .map(({ id }) => id)
        .join() !== order.join(),
  );
  if (replaySeed === undefined)
    throw new Error('Expected a different shuffle.');
  const step = { answer, marks: 1, promptHtml: 'Select the quantity.' };
  const persist = vi.fn<(patch: Partial<Response>) => void>();
  const view = render(
    <StepCard
      {...props}
      step={step}
      seed={seed}
      response={blank}
      onResponse={persist}
    />,
  );
  function visibleOrder() {
    return screen
      .getAllByRole('radio')
      .map((radio) => radio.parentElement?.textContent);
  }
  const shown = order.map(
    (id) => answer.options.find((option) => option.id === id)?.text,
  );
  expect(await screen.findByRole('radio', { name: 'Force' })).toBeTruthy();
  expect(visibleOrder()).toEqual(shown);
  expect(shown.at(-1)).toBe('None of these');
  fireEvent.click(screen.getByRole('radio', { name: 'Force' }));
  expect(persist).toHaveBeenCalledWith({ raw: 'force', optionOrder: order });
  view.rerender(
    <StepCard
      {...props}
      step={step}
      seed={replaySeed}
      response={{ ...blank, raw: 'force', optionOrder: order }}
      onResponse={persist}
    />,
  );
  expect(visibleOrder()).toEqual(shown);
  expect(
    screen.getByRole('radio', { name: 'Force', checked: true }),
  ).toBeTruthy();
});

test('records and clears an on-paper sketch without exposing its rubric during the mock', () => {
  const answer = AnswerSpec.parse({
    type: 'self-marked',
    modelAnswer: 'Draw a horizontal line.',
    rubric: { kind: 'paper-sketch' },
    keyPoints: [{ text: 'Label the time axis', marks: 1 }],
  });
  const persist = vi.fn<(patch: Partial<Response>) => void>();
  function SketchStep() {
    const [response, setResponse] = useState(blank);
    return (
      <StepCard
        {...props}
        assessment
        step={{ answer, marks: 1, promptHtml: 'Sketch the trace.' }}
        response={response}
        onResponse={(patch) => {
          persist(patch);
          setResponse((previous) => ({ ...previous, ...patch }));
        }}
      />
    );
  }
  render(<SketchStep />);
  const completed = screen.getByRole('checkbox', {
    name: 'I completed my sketch on paper',
  });
  fireEvent.click(completed);
  expect(persist).toHaveBeenLastCalledWith({ raw: 'sketched' });
  expect(screen.queryByText('Label the time axis')).toBeNull();
  fireEvent.click(completed);
  expect(persist).toHaveBeenLastCalledWith({ raw: null });
});

test('updates individual diagram selections and exposes the worked solution after marking', () => {
  const answer = AnswerSpec.parse({
    type: 'hotspot',
    diagram: 'test-diagram',
    targets: [
      { id: 'origin', label: 'Origin' },
      { id: 'end', label: 'End point' },
    ],
  });
  const step = { answer, marks: 1, promptHtml: 'Select the origin.' };
  const select = vi.fn<(patch: Partial<Response>) => void>();
  const view = render(
    <StepCard
      {...props}
      assessment
      step={step}
      response={blank}
      onResponse={select}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Origin' }));
  expect(select).toHaveBeenLastCalledWith({ raw: ['origin'] });
  view.rerender(
    <StepCard
      {...props}
      assessment
      step={step}
      response={{ ...blank, raw: ['origin'] }}
      onResponse={select}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Origin' }));
  expect(select).toHaveBeenLastCalledWith({ raw: [] });

  view.rerender(
    <StepCard
      {...props}
      assessment
      step={step}
      response={{ ...blank, raw: ['origin'] }}
      onResponse={select}
      mark={{
        stepId: 'answer',
        outcome: 'correct',
        awarded: 1,
        max: 1,
        feedback: ['Correct region selected.'],
      }}
    />,
  );
  expect(screen.getByText('Correct region selected.')).toBeTruthy();
  expect(screen.queryByText('Apply the sign convention.')).toBeNull();
  const details = screen.getByText('View worked solution').closest('details');
  if (!details) throw new Error('Expected the worked solution disclosure.');
  details.open = true;
  fireEvent(details, new Event('toggle'));
  expect(screen.getByText('Apply the sign convention.')).toBeTruthy();
});

test('shows the authored answer only through the explicit reveal action', () => {
  const answer = AnswerSpec.parse({
    type: 'numeric',
    expr: '8 N',
    check: '4 N * 2',
    unit: 'N',
  });
  function RevealStep() {
    const [response, setResponse] = useState(blank);
    return (
      <StepCard
        {...props}
        step={{ answer, marks: 1, promptHtml: 'Find the force.' }}
        response={response}
        hints={['Consider the hanging load.']}
        revealHintHtml="The tension equals the printed load."
        onResponse={(patch) => {
          setResponse((previous) => ({ ...previous, ...patch }));
        }}
        onReveal={() => {
          setResponse((previous) => ({ ...previous, revealed: true }));
        }}
      />
    );
  }
  render(<RevealStep />);
  fireEvent.click(screen.getByRole('button', { name: 'Show hint' }));
  expect(screen.queryByText('The tension equals the printed load.')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: /Reveal solution for this step/u }),
  );
  expect(screen.getByText('The tension equals the printed load.')).toBeTruthy();
  expect(document.activeElement?.textContent).toContain(
    'The tension equals the printed load.',
  );
});
