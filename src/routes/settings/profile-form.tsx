import { Form, useActionData, useNavigation } from 'react-router';

import { ProfileDateField } from './profile-date-field';
import styles from './settings.module.css';
import { contentIndex } from '../../content/load';
import { reviewLimits } from '../../engine/srs/queue';
import { Button } from '../../ui/components/button';

import type { profileAction } from './profile-action';
import type { BackupTables } from '../../storage/schema';

export function ProfileForm({
  profile,
  onboarding = false,
}: {
  profile: BackupTables['profile'][number] | undefined;
  onboarding?: boolean;
}) {
  const response = useActionData<typeof profileAction>();
  const saving = useNavigation().state !== 'idle';
  const freshSetup = onboarding && !profile;
  return (
    <Form method="post" className={styles.profileForm}>
      <div className={styles.profileFields}>
        <label>
          Name
          <input
            name="name"
            autoComplete="given-name"
            defaultValue={profile?.name}
          />
        </label>
        <label>
          Daily review cap
          <input
            name="reviewCap"
            type="number"
            inputMode="numeric"
            min={0}
            max={Number.MAX_SAFE_INTEGER}
            step={1}
            required
            defaultValue={reviewLimits(profile?.settings).total}
            aria-describedby="review-cap-description"
          />
          <small id="review-cap-description">
            Set to 0 to pause daily review.
          </small>
        </label>
      </div>
      {onboarding && (
        <details className={styles.themes}>
          <summary>Official results</summary>
          <p>Tick the papers you’ve officially passed.</p>
          {contentIndex.papers
            .filter(({ code }) => profile?.officialResults[code]?.passed)
            .map(({ code }) => (
              <input
                key={code}
                type="hidden"
                name="initialOfficialPass"
                value={code}
              />
            ))}
          {contentIndex.papers.map(({ code, title }) => (
            <label className={styles.choice} key={code}>
              <input
                type="checkbox"
                name="officialPass"
                value={code}
                defaultChecked={profile?.officialResults[code]?.passed}
              />
              <span>
                {code} {title}
              </span>
            </label>
          ))}
        </details>
      )}
      <div className={styles.profileFields}>
        <ProfileDateField
          name="planStart"
          label="Planned start"
          defaultValue={
            freshSetup ? contentIndex.programme?.planStart : profile?.planStart
          }
        />
        <ProfileDateField
          name="planEnd"
          label="Planned finish"
          defaultValue={
            freshSetup ? contentIndex.programme?.planEnd : profile?.planEnd
          }
        />
      </div>
      <div className={styles.profileActions}>
        <Button disabled={saving} type="submit">
          {onboarding ? 'Save and continue' : 'Save profile'}
        </Button>
        {onboarding && (
          <Button
            disabled={saving}
            type="submit"
            name="intent"
            value="skip"
            formNoValidate
            variant="secondary"
          >
            Skip for now
          </Button>
        )}
      </div>
      <p role="status">{response?.message}</p>
    </Form>
  );
}
