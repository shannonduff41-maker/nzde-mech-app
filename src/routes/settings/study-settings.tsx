import { useState } from 'react';
import { useRevalidator } from 'react-router';

import styles from './settings.module.css';
import { contentIndex } from '../../content/load';
import { holdUpdate } from '../../pwa/update-guard';
import { studyRepositories } from '../../storage/repositories';

type Profile = Awaited<ReturnType<typeof studyRepositories.profile.get>>;
type Change = Parameters<
  typeof studyRepositories.profile.updateStudySettings
>[0];

/** Record official passes and the study-ahead preference on this device. */
export function StudySettings({ profile }: { profile: Profile }) {
  const [pending, setPending] = useState<Change>();
  const saving = pending !== undefined;
  const [status, setStatus] = useState('');
  const { revalidate } = useRevalidator();

  async function save(change: Change) {
    setPending(change);
    setStatus('');
    const release = holdUpdate();
    try {
      await studyRepositories.profile.updateStudySettings(change);
      await revalidate();
      setStatus('Study settings saved.');
    } catch {
      setStatus('Couldn’t save study settings. Try again.');
    } finally {
      release();
      setPending(undefined);
    }
  }

  return (
    <section aria-labelledby="study-settings-heading">
      <h2 id="study-settings-heading">Study settings</h2>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={
            pending && 'studyAhead' in pending
              ? pending.studyAhead
              : profile?.settings.studyAhead === true
          }
          aria-disabled={saving}
          onChange={(event) => {
            if (!saving) void save({ studyAhead: event.currentTarget.checked });
          }}
        />
        <span>
          Allow study ahead
          <small>
            Open locked material. Attempts count once you meet its
            prerequisites.
          </small>
        </span>
      </label>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={
            pending && 'showRailContext' in pending
              ? pending.showRailContext
              : profile?.settings.showRailContext !== false
          }
          aria-disabled={saving}
          onChange={(event) => {
            if (!saving)
              void save({ showRailContext: event.currentTarget.checked });
          }}
        />
        <span>Show rail-context problems</span>
      </label>
      <fieldset className={styles.themes}>
        <legend>Official results</legend>
        <p>Tick the papers you have officially passed.</p>
        {contentIndex.papers.map(({ code, title }) => (
          <label className={styles.choice} key={code}>
            <input
              type="checkbox"
              checked={
                pending && 'paper' in pending && pending.paper === code
                  ? pending.passed
                  : (profile?.officialResults[code]?.passed ?? false)
              }
              aria-disabled={saving}
              onChange={(event) => {
                if (!saving)
                  void save({
                    paper: code,
                    passed: event.currentTarget.checked,
                  });
              }}
            />
            <span>
              {code} {title}
            </span>
          </label>
        ))}
      </fieldset>
      <p role="status">{status}</p>
    </section>
  );
}
