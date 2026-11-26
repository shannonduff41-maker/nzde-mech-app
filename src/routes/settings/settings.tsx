import { useLoaderData, useOutletContext } from 'react-router';

import styles from './settings.module.css';
import { StorageSettings } from './storage-settings';
import { StudySettings } from './study-settings';
import { studyRepositories } from '../../storage/repositories';
import { themes } from '../../ui/theme';

import type { ThemeContext } from '../../ui/theme';

export const loader = () => studyRepositories.profile.get('me');

export default function Settings() {
  const { theme, setTheme } = useOutletContext<ThemeContext>();

  return (
    <>
      <h1>Settings</h1>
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
      <StudySettings profile={useLoaderData<typeof loader>()} />
      <StorageSettings />
    </>
  );
}
