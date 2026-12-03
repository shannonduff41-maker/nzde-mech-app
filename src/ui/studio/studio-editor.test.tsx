import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { StudioEditor } from './studio-editor';
import authored from '../../../content/DE4103/studio/cases/shared-gauge-rack.json';
import { CaseFile } from '../../content/schema/studio';

const managerEmail = CaseFile.parse(authored).artefacts.find(
  ({ id }) => id === 'manager-email',
);
if (!managerEmail) throw new Error('Expected a fictional writing drill.');
afterEach(cleanup);

test('autosaves, controls exemplar visibility and persists the chosen rubric band', async () => {
  const persist = vi.fn((_previous: string | undefined, text: string) =>
    Promise.resolve(text),
  );
  render(
    <StudioEditor
      artefact={managerEmail}
      savedText={undefined}
      persist={persist}
    />,
  );
  const submit = screen.getByRole('button', { name: 'Submit practice draft' });
  expect(submit).toHaveProperty('disabled', true);
  const input = screen.getByRole('textbox', { name: /Practice draft/u });
  fireEvent.change(input, {
    target: {
      value:
        'Subject: Trial\nKia ora Lee,\nCould you approve it?\nThanks,\nAlex',
    },
  });
  expect(screen.getByText('Subject line · Found')).toBeTruthy();
  expect(screen.queryByText('Top-band exemplar')).toBeNull();
  expect(await screen.findByText('Saved on this device.')).toBeTruthy();
  fireEvent.click(submit);
  expect(await screen.findByText('Top-band exemplar')).toBeTruthy();
  expect(input).toHaveProperty('readOnly', true);
  const band = screen.getByRole('radio', { name: /^Effective/u });
  band.focus();
  expect(document.activeElement).toBe(band);
  fireEvent.click(band);
  fireEvent.click(screen.getByRole('button', { name: 'Save self-assessment' }));
  await waitFor(() => {
    expect(persist.mock.lastCall?.[1]).toContain('"band":1');
  });
  expect(await screen.findByText('Effective', { exact: true })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Revise draft' }));
  await waitFor(() => {
    expect(input).toHaveProperty('readOnly', false);
  });
  expect(screen.queryByText('Top-band exemplar')).toBeNull();
});

test('restores work and retries an unsuccessful autosave', async () => {
  const persist = vi
    .fn((_previous: string | undefined, text: string) => Promise.resolve(text))
    .mockRejectedValueOnce(new Error('Write failed'));
  render(
    <StudioEditor
      artefact={managerEmail}
      savedText='{"text":"Saved text","submitted":false}'
      persist={persist}
    />,
  );
  const input = screen.getByRole('textbox', { name: /Practice draft/u });
  expect(input).toHaveProperty('value', 'Saved text');
  fireEvent.change(input, { target: { value: 'Edited text' } });
  fireEvent.click(
    await screen.findByRole('button', { name: 'Retry autosave' }),
  );
  expect(await screen.findByText('Saved on this device.')).toBeTruthy();
  expect(persist).toHaveBeenCalledTimes(2);
});
