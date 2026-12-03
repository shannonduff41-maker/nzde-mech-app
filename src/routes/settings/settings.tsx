import { useLoaderData, useOutletContext } from 'react-router';

import { ProfileForm } from './profile-form';
import styles from './settings.module.css';
import { StorageSettings } from './storage-settings';
import { StudySettings } from './study-settings';
import { youtubeWatchUrl } from '../../content/youtube';
import { studyRepositories } from '../../storage/repositories';
import { themes } from '../../ui/theme';

import type { ThemeContext } from '../../ui/theme';

export async function loader() {
  const [profile, watchLater] = await Promise.all([
    studyRepositories.profile.get('me'),
    studyRepositories.watchLater.list(),
  ]);
  return {
    profile,
    watchLater: watchLater.sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    ),
  };
}

export default function Settings() {
  const { theme, setTheme } = useOutletContext<ThemeContext>();

  const { profile, watchLater } = useLoaderData<typeof loader>();

  return (
    <>
      <h1 data-settings>Settings</h1>
      <fieldset className={styles.themes}>
        <legend>Appearance</legend>
        {themes.map(({ value, label, description }) => (
          <label className={styles.choice} key={value}>
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              aria-label={label}
              aria-describedby={`theme-${value}-description`}
              onChange={() => {
                setTheme(value);
              }}
            />
            <span>
              {label}
              <small id={`theme-${value}-description`}>{description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <section aria-labelledby="profile-heading">
        <h2 id="profile-heading">Study profile and plan</h2>
        <ProfileForm profile={profile} />
      </section>
      <StudySettings profile={profile} />
      {watchLater.length > 0 && (
        <section aria-labelledby="watch-later-heading">
          <h2 id="watch-later-heading">Watch later</h2>
          <ul>
            {watchLater.map(({ id, videoId, title, startSeconds }) => (
              <li key={id}>
                <a
                  href={youtubeWatchUrl(videoId, startSeconds)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${title} on YouTube (opens in a new tab)`}
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <StorageSettings />
    </>
  );
}
