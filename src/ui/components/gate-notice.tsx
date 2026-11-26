import { Link } from 'react-router';

import type { studyAccess } from '../../engine/mastery/access';

/** Explain the unmet prerequisites on the route or the study outline. */
export function GateNotice({
  access,
  settingsLink = true,
}: {
  access: Pick<ReturnType<typeof studyAccess>, 'reasons' | 'ahead'>;
  settingsLink?: boolean;
}) {
  if (!access.reasons.length) return null;
  return (
    <div>
      <p>
        <strong>{access.ahead ? 'Studying ahead' : 'Locked because…'}</strong>
      </p>
      <ul>
        {access.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {access.ahead ? (
        <p>
          Attempts are saved as study-ahead work and count once the
          prerequisites are met.
        </p>
      ) : (
        settingsLink && (
          <p>
            <Link to="/settings">Open study settings</Link>
          </p>
        )
      )}
    </div>
  );
}
