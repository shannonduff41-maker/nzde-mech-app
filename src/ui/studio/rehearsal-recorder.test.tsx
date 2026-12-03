import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { RehearsalRecorder } from './rehearsal-recorder';

const stop = vi.fn();
const create = vi.fn(() => 'blob:rehearsal');
const revoke = vi.fn();
const capture =
  vi.fn<() => Promise<{ getTracks: () => { stop: typeof stop }[] }>>();
const stream = { getTracks: () => [{ stop }] };
const recorders: Recorder[] = [];

class Recorder extends EventTarget {
  mimeType = 'audio/webm';
  state = 'inactive';
  chunks = true;
  start() {
    recorders.push(this);
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    if (this.chunks)
      this.dispatchEvent(
        new MessageEvent('dataavailable', {
          data: new Blob(['capture'], { type: this.mimeType }),
        }),
      );
    this.dispatchEvent(new Event('stop'));
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  recorders.length = 0;
  capture.mockResolvedValue(stream);
  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: capture },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

function record() {
  fireEvent.click(screen.getByRole('checkbox', { name: /I consent/u }));
  fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
}

test('requires consent, stops the microphone and revokes the local recording on deletion', async () => {
  const view = render(<RehearsalRecorder />);
  const start = screen.getByRole('button', { name: 'Start recording' });
  expect(start).toHaveProperty('disabled', true);
  fireEvent.click(start);
  expect(capture).not.toHaveBeenCalled();
  record();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Stop recording' }),
  );
  expect(view.container.querySelector('audio')?.getAttribute('src')).toBe(
    'blob:rehearsal',
  );
  expect(stop).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Delete recording' }));
  expect(view.container.querySelector('audio')).toBeNull();
  expect(revoke).toHaveBeenCalledWith('blob:rehearsal');
  expect(screen.getByRole('status').textContent).toBe('Recording deleted.');
});

test('releases the microphone when the component is removed mid-rehearsal', async () => {
  const view = render(<RehearsalRecorder />);
  record();
  await screen.findByRole('button', { name: 'Stop recording' });
  view.unmount();
  expect(stop).toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

test('cleans up if permission arrives after navigation', async () => {
  let resolve: (value: typeof stream) => void = () => {};
  const promise = new Promise<typeof stream>((done) => {
    resolve = done;
  });
  capture.mockReturnValueOnce(promise);
  const view = render(<RehearsalRecorder />);
  record();
  view.unmount();
  resolve(stream);
  await promise;
  expect(stop).toHaveBeenCalled();
});

test('recoverably handles permission denial and a native recorder error', async () => {
  capture.mockRejectedValueOnce(
    new DOMException('Permission declined', 'NotAllowedError'),
  );
  render(<RehearsalRecorder />);
  record();
  expect(await screen.findByText(/permission declined/u)).toBeTruthy();
  record();
  await screen.findByRole('button', { name: 'Stop recording' });
  const recorder = recorders.at(-1);
  if (!recorder) throw new Error('Expected recorder to have started.');
  act(() => {
    recorder.dispatchEvent(new Event('error'));
  });
  expect(screen.getByText(/stopped unexpectedly/u)).toBeTruthy();
  expect(stop).toHaveBeenCalled();
});

test('keeps the timer pathway available for an unsupported browser or empty capture', async () => {
  vi.stubGlobal('MediaRecorder', undefined);
  const view = render(<RehearsalRecorder />);
  expect(screen.getByText(/Audio recording is unavailable/u)).toBeTruthy();
  view.unmount();
  vi.stubGlobal('MediaRecorder', Recorder);
  render(<RehearsalRecorder />);
  record();
  const finish = await screen.findByRole('button', { name: 'Stop recording' });
  const recorder = recorders.at(-1);
  if (!recorder) throw new Error('Expected recorder to have started.');
  recorder.chunks = false;
  fireEvent.click(finish);
  expect(screen.getByText(/No audio was captured/u)).toBeTruthy();
});
