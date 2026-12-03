import { useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import { gateContent } from 'virtual:content/gates';

import { readRehearsal } from '../../engine/studio/progress';
import { studioStorage } from '../../storage/studio';
import {
  latestStudioDrafts,
  studioCaseId,
  studioDraftKey,
} from '../../storage/studio-keys';
import { Button } from '../../ui/components/button';
import { GateNotice } from '../../ui/components/gate-notice';
import { useDraftSave } from '../../ui/practice/use-draft-save';
import { RehearsalRecorder } from '../../ui/studio/rehearsal-recorder';
import { RehearsalTimer } from '../../ui/studio/rehearsal-timer';
import { Rubric } from '../../ui/studio/rubric';
import styles from '../../ui/studio/studio.module.css';
import { loadStudyGates } from '../study-gates';

import type { RehearsalReview } from '../../engine/studio/progress';
import type { LoaderFunctionArgs } from 'react-router';

export async function loader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  if (!gateContent.studioGates[code]?.rehearsal)
    throw new Error('Rehearsal unavailable.');
  const caseId = studioCaseId(code, 'rehearsal');
  const [gates, drafts] = await Promise.all([
    loadStudyGates(),
    studioStorage.list(),
  ]);
  return {
    code,
    caseId,
    access: gates.access(code),
    savedText: latestStudioDrafts(drafts).get(
      studioDraftKey(caseId, 'self-review'),
    )?.text,
  };
}

const rehearsalRubric = {
  bands: [
    {
      label: 'Convincing',
      minPercent: 80,
      descriptor:
        'The opening and close frame one decision. Clear evidence, legible visuals, purposeful pauses and a direct answer help the listener act.',
    },
    {
      label: 'Effective',
      minPercent: 65,
      descriptor:
        'The recommendation and evidence are clear. Timing and delivery generally help, with a specific improvement still available.',
    },
    {
      label: 'Developing',
      minPercent: 50,
      descriptor:
        'The message is recognisable. Some evidence or timing choices make it difficult to follow the recommendation.',
    },
    {
      label: 'Partial',
      minPercent: 40,
      descriptor:
        'There is a relevant point or figure. The audience has to infer the message or action.',
    },
    {
      label: 'Starting',
      minPercent: 0,
      descriptor:
        'The talk needs a clear purpose, a supported finding and a close.',
    },
  ],
};

export default function Rehearsal() {
  const { code, access, caseId, savedText } = useLoaderData<typeof loader>();
  const [initial] = useState(() => readRehearsal(savedText));
  const [observed, setObserved] = useState(initial?.observed ?? '');
  const [improvement, setImprovement] = useState(initial?.improvement ?? '');
  const [band, setBand] = useState(initial?.band);
  const { save, status } = useDraftSave<RehearsalReview, never>(
    (previous, review) =>
      studioStorage.save(
        caseId,
        'self-review',
        previous,
        JSON.stringify(review),
      ),
    savedText,
  );
  return (
    <div className={styles.stack}>
      <h1>Oral rehearsal</h1>
      <GateNotice access={access} />
      {!access.blocked && (
        <>
          <p>
            Explain one fictional case, show one finding and ask the listener to
            take a specific action. Rehearse with a trusted listener or on your
            own.
          </p>
          <RehearsalTimer />
          <RehearsalRecorder />
          <form
            className={[styles.stack, styles.panel].join(' ')}
            aria-labelledby="self-review-heading"
            onSubmit={(event) => {
              event.preventDefault();
              if (band !== undefined && observed.trim() && improvement.trim())
                void save({ observed, improvement, band });
            }}
          >
            <h2 id="self-review-heading">Rehearsal self-review</h2>
            <label className={styles.field}>
              What did you observe? Name a moment and explain how it affected
              the listener.
              <textarea
                required
                value={observed}
                onChange={(event) => {
                  setObserved(event.currentTarget.value);
                }}
              />
            </label>
            <label className={styles.field}>
              What will you change and how will you check it?
              <textarea
                required
                value={improvement}
                onChange={(event) => {
                  setImprovement(event.currentTarget.value);
                }}
              />
            </label>
            <Rubric rubric={rehearsalRubric} value={band} onChange={setBand} />
            <div>
              <Button
                type="submit"
                disabled={
                  band === undefined || !observed.trim() || !improvement.trim()
                }
              >
                Save rehearsal self-review
              </Button>
            </div>
            <p role="status">
              {status || (initial ? 'Self-review restored.' : '')}
            </p>
          </form>
          <p>
            <Link to={`/p/${code}/studio`}>Open the assessment studio</Link>
          </p>
        </>
      )}
    </div>
  );
}
