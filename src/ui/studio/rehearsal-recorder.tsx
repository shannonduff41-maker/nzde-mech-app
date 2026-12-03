import { useEffect, useRef, useState } from 'react';

import styles from './studio.module.css';
import { useUpdateGuard } from '../../pwa/update-guard';
import { Button } from '../components/button';

type Phase = 'ready' | 'requesting' | 'recording' | 'finishing';
type Capture = { recorder: MediaRecorder; stream: MediaStream };

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

/** Record optional rehearsal audio in memory and release the microphone on exit. */
export function RehearsalRecorder() {
  const mediaDevices: unknown = Reflect.get(navigator, 'mediaDevices');
  const supported =
    typeof MediaRecorder !== 'undefined' &&
    !!mediaDevices &&
    typeof mediaDevices === 'object' &&
    'getUserMedia' in mediaDevices &&
    typeof mediaDevices.getUserMedia === 'function';
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>('ready');
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const capture = useRef<Capture>(null);
  const objectUrl = useRef('');
  const request = useRef(0);
  useUpdateGuard(phase !== 'ready');

  useEffect(
    () => () => {
      request.current++;
      const current = capture.current;
      capture.current = null;
      if (current) {
        if (current.recorder.state !== 'inactive') current.recorder.stop();
        stopTracks(current.stream);
      }
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  function remove() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = '';
    setUrl('');
    setConsent(false);
    setMessage('Recording deleted.');
  }

  async function start() {
    if (!consent || !supported || phase !== 'ready' || url) return;
    setPhase('requesting');
    setMessage('Waiting for microphone permission.');
    const token = ++request.current;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== request.current) {
        stopTracks(stream);
        return;
      }
      const recorder = new MediaRecorder(stream);
      const active = { recorder, stream };
      capture.current = active;
      const chunks: Blob[] = [];
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      recorder.addEventListener('stop', () => {
        stopTracks(active.stream);
        if (capture.current !== active) return;
        capture.current = null;
        setPhase('ready');
        setConsent(false);
        if (!chunks.length) {
          setMessage(
            'No audio was captured. You can use the timer and written notes.',
          );
          return;
        }
        const blob = new Blob(chunks, {
          type: recorder.mimeType || chunks[0]?.type || '',
        });
        objectUrl.current = URL.createObjectURL(blob);
        setUrl(objectUrl.current);
        setMessage('Recording ready to play.');
      });
      recorder.addEventListener('error', () => {
        if (capture.current !== active) return;
        capture.current = null;
        stopTracks(active.stream);
        setPhase('ready');
        setConsent(false);
        setMessage(
          'Recording stopped unexpectedly. You can use the timer and written notes.',
        );
      });
      recorder.start();
      setPhase('recording');
      setMessage('Recording audio.');
    } catch {
      if (stream) stopTracks(stream);
      if (token !== request.current) return;
      capture.current = null;
      setPhase('ready');
      setConsent(false);
      setMessage(
        'Microphone unavailable or permission declined. You can use the timer and written notes.',
      );
    }
  }

  return (
    <section
      className={[styles.stack, styles.panel].join(' ')}
      aria-labelledby="recorder-heading"
    >
      <h2 id="recorder-heading">Rehearsal recorder</h2>
      <p>
        Record your voice for playback on this device. Audio stays in this page,
        clears when you leave and is excluded from backups.
      </p>
      {supported ? (
        <>
          {!url && (
            <label className={styles.band}>
              <input
                type="checkbox"
                checked={consent}
                disabled={phase !== 'ready'}
                onChange={(event) => {
                  setConsent(event.currentTarget.checked);
                }}
              />
              <span>
                I consent to record my voice and have permission from anyone
                else who can be heard.
              </span>
            </label>
          )}
          <div className={styles.tools}>
            {!url && (
              <Button
                disabled={!consent || phase !== 'ready'}
                onClick={() => {
                  void start();
                }}
              >
                Start recording
              </Button>
            )}
            {(phase === 'recording' || phase === 'finishing') && (
              <Button
                disabled={phase === 'finishing'}
                onClick={() => {
                  const current = capture.current;
                  if (current?.recorder.state === 'recording') {
                    setPhase('finishing');
                    current.recorder.stop();
                    stopTracks(current.stream);
                  }
                }}
              >
                Stop recording
              </Button>
            )}
            {url && (
              <Button variant="secondary" onClick={remove}>
                Delete recording
              </Button>
            )}
          </div>
          {url && (
            <audio
              className={styles.audio}
              aria-label="Rehearsal audio"
              controls
              src={url}
            >
              <track kind="captions" />
            </audio>
          )}
          <p role="status">{message}</p>
        </>
      ) : (
        <p>
          Audio recording is unavailable in this browser. Use the timer and
          review your rehearsal from notes or feedback.
        </p>
      )}
    </section>
  );
}
