import { useEffect, useId, useState } from 'react';

import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
import { useOnline } from './use-online';
import { youtubeWatchUrl } from '../../content/youtube';
import { Button } from '../components/button';

import type { Resource } from '../../content/schema/resources';

function embedUrl(resource: Extract<Resource, { type: 'youtube' }>) {
  const url = new URL(
    `https://www.youtube-nocookie.com/embed/${resource.videoId}`,
  );
  if (resource.startSeconds !== undefined)
    url.searchParams.set('start', String(resource.startSeconds));
  if (resource.endSeconds !== undefined)
    url.searchParams.set('end', String(resource.endSeconds));
  return url.href;
}

/** Open an optional video only after the learner activates its facade. */
export function Video({ id }: { id: string }) {
  const { paper } = useLesson();
  const resource = paper.resources?.find((entry) => entry.id === id);
  const heading = useId();
  const player = useId();
  const online = useOnline();
  const [state, setState] = useState<'closed' | 'loading' | 'open' | 'failed'>(
    'closed',
  );
  const [saveState, setSaveState] = useState<
    'ready' | 'saving' | 'saved' | 'error'
  >('ready');
  const open = online && (state === 'loading' || state === 'open');

  useEffect(() => {
    const close = () => {
      setState('closed');
    };
    window.addEventListener('offline', close);
    return () => {
      window.removeEventListener('offline', close);
    };
  }, []);

  useEffect(() => {
    if (state === 'loading') {
      const timeout = window.setTimeout(() => {
        setState('failed');
      }, 15000);
      return () => {
        window.clearTimeout(timeout);
      };
    }
  }, [state]);

  if (resource?.type !== 'youtube') return null;
  const { title, channel, whyWatch, videoId, startSeconds } = resource;
  const watchUrl = youtubeWatchUrl(videoId, startSeconds);

  async function save() {
    setSaveState('saving');
    try {
      const { studyRepositories } = await import('../../storage/repositories');
      await studyRepositories.watchLater.save({
        id: `${paper.paper.code}/${id}`,
        title,
        videoId,
        ...(startSeconds === undefined ? {} : { startSeconds }),
        updatedAt: new Date().toISOString(),
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  return (
    <section className={styles.video} aria-labelledby={heading}>
      <h2 id={heading}>{title}</h2>
      <p>
        {channel} · {whyWatch}
      </p>
      {online && state !== 'failed' && (
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={player}
          onClick={() => {
            setState(open ? 'closed' : 'loading');
          }}
        >
          {open ? 'Close video' : 'Load YouTube video'}
        </Button>
      )}
      <div id={player}>
        {open && (
          <iframe
            className={styles.videoFrame}
            src={embedUrl(resource)}
            title={title}
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin"
            onLoad={() => {
              setState('open');
            }}
            onError={() => {
              setState('failed');
            }}
          />
        )}
      </div>
      {(!online || state !== 'closed') && (
        <div className={styles.videoActions}>
          {!open && (
            <p role="status">
              {online
                ? 'The video could not load.'
                : 'You’re offline. This video needs a connection.'}
            </p>
          )}
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${open ? 'Open' : 'Watch later:'} ${title} on YouTube (opens in a new tab)`}
          >
            {open ? 'Open on YouTube (new tab)' : 'Watch later'}
          </a>
          <Button
            variant="secondary"
            disabled={saveState === 'saving' || saveState === 'saved'}
            onClick={() => {
              void save();
            }}
          >
            {saveState === 'saved'
              ? 'Saved to Watch later'
              : 'Save to Watch later'}
          </Button>
          <span role="status">
            {saveState === 'saved' && 'Find this video in Settings.'}
            {saveState === 'error' && 'Couldn’t save this video. Try again.'}
          </span>
          {state === 'failed' && online && (
            <Button
              variant="secondary"
              onClick={() => {
                setState('loading');
              }}
            >
              Retry video
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
