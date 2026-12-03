import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { WritingAnswer } from './writing-answer';
import { AnswerSpec } from '../../content/schema';

import type { Response } from '../../engine/marking';

afterEach(cleanup);

const parsed = AnswerSpec.parse({
  type: 'self-marked',
  modelAnswer: 'Request a repeat trial.',
  keyPoints: [{ text: 'Requests a trial', marks: 1 }],
  writing: { email: { min: 5, max: 50 } },
});
if (parsed.type !== 'self-marked') throw new Error('Expected a writing drill.');

test('writes, checks, reveals and resets self-marked draft criteria', () => {
  const changes = vi.fn();
  function Exercise() {
    const [value, setValue] = useState<Response['raw']>(null);
    if (parsed.type !== 'self-marked') return null;
    return (
      <WritingAnswer
        answer={parsed}
        raw={value}
        onChange={(next) => {
          changes(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Exercise />);
  const compare = screen.getByRole('button', { name: 'Compare my draft' });
  expect(compare).toHaveProperty('disabled', true);
  const input = screen.getByRole('textbox', { name: 'Practice draft' });
  const draft =
    'Subject: Workshop trial\nKia ora Lee,\nCould you approve the trial?\nRegards,\nAlex';
  fireEvent.change(input, { target: { value: draft } });
  expect(screen.getByText('Subject line · Found')).toBeTruthy();
  expect(screen.queryByText('Request a repeat trial.')).toBeNull();
  fireEvent.click(compare);
  expect(screen.getByText('Request a repeat trial.')).toBeTruthy();
  const criterion = screen.getByRole('checkbox', { name: 'Requests a trial' });
  fireEvent.click(criterion);
  expect(changes).toHaveBeenLastCalledWith({
    draft,
    comparing: true,
    ticks: ['0'],
  });
  fireEvent.click(criterion);
  expect(changes).toHaveBeenLastCalledWith({
    draft,
    comparing: true,
    ticks: [],
  });
  fireEvent.change(input, { target: { value: 'Revised.' } });
  expect(changes).toHaveBeenLastCalledWith({
    draft: 'Revised.',
    comparing: false,
    ticks: [],
  });
  expect(screen.queryByText('Request a repeat trial.')).toBeNull();
});
