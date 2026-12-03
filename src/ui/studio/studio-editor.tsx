import { useRef, useState } from 'react';

import { Rubric } from './rubric';
import styles from './studio.module.css';
import { countWords, studioChecks } from '../../engine/studio/checks';
import { readArtefact } from '../../engine/studio/progress';
import { Button } from '../components/button';
import { useDraftSave } from '../practice/use-draft-save';

import type { CaseFile } from '../../content/schema/studio';
import type { ArtefactDraft } from '../../engine/studio/progress';
import type { ReactNode } from 'react';

export function StudioEditor({
  artefact,
  savedText,
  persist,
  exemplarFigure,
}: {
  artefact: CaseFile['artefacts'][number];
  savedText: string | undefined;
  persist: (previous: string | undefined, text: string) => Promise<string>;
  exemplarFigure?: ReactNode;
}) {
  const [current, setCurrent] = useState<ArtefactDraft>(
    () => readArtefact(savedText) ?? { text: '', submitted: false },
  );
  const [band, setBand] = useState(current.band);
  const [pending, setPending] = useState(false);
  const { save, status } = useDraftSave<ArtefactDraft, never>(
    (previous, draft) => persist(previous, JSON.stringify(draft)),
    savedText,
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const checks = studioChecks(current.text, artefact.autoChecks);

  async function transition(
    next: ArtefactDraft,
    focus: 'heading' | 'editor' | 'none',
  ) {
    setPending(true);
    if (await save(next)) {
      setCurrent(next);
      setBand(next.band);
      requestAnimationFrame(() => {
        if (focus === 'heading') heading.current?.focus();
        if (focus === 'editor') editor.current?.focus();
      });
    }
    setPending(false);
  }

  return (
    <div className={styles.stack}>
      <p className={styles.prose}>{artefact.prompt}</p>
      <label className={[styles.field, styles.editor].join(' ')}>
        <strong>Practice draft</strong>
        <span>
          Write in plain text. Start a heading on its own line with # and a
          space.
        </span>
        <textarea
          ref={editor}
          value={current.text}
          readOnly={current.submitted || pending}
          onChange={(event) => {
            const next = { ...current, text: event.currentTarget.value };
            setCurrent(next);
            void save(next);
          }}
        />
      </label>
      <p>{countWords(current.text)} words</p>
      <section className={styles.panel} aria-label="Structure checks">
        <h3>Structure checks</h3>
        <p>
          These checks look for patterns. Use the rubric to judge the quality of
          your work.
        </p>
        <ul>
          {checks.map(({ label, pass }) => (
            <li key={label}>
              {label} · {pass ? 'Found' : 'Check your draft'}
            </li>
          ))}
        </ul>
      </section>
      {!current.submitted ? (
        <div className={styles.tools}>
          <Button
            disabled={pending || !current.text.trim()}
            onClick={() => {
              void transition({ ...current, submitted: true }, 'heading');
            }}
          >
            Submit practice draft
          </Button>
          {status.startsWith('Could not save') && (
            <Button
              variant="secondary"
              onClick={() => {
                void save(current);
              }}
            >
              Retry autosave
            </Button>
          )}
        </div>
      ) : (
        <>
          <h3 tabIndex={-1} ref={heading}>
            Review your submission
          </h3>
          <details className={styles.panel}>
            <summary>Top-band exemplar</summary>
            <p className={styles.prose}>{artefact.exemplar}</p>
            {exemplarFigure}
          </details>
          <Rubric
            rubric={artefact.rubric}
            value={band}
            onChange={setBand}
            disabled={pending}
          />
          <div className={styles.tools}>
            <Button
              disabled={band === undefined || pending}
              onClick={() => {
                if (band !== undefined)
                  void transition({ ...current, band }, 'none');
              }}
            >
              Save self-assessment
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                void transition(
                  { text: current.text, submitted: false },
                  'editor',
                );
              }}
            >
              Revise draft
            </Button>
          </div>
          {current.band !== undefined && (
            <p>
              Saved band:{' '}
              <strong>{artefact.rubric.bands[current.band]?.label}</strong>
            </p>
          )}
        </>
      )}
      <p role="status">{status || (savedText ? 'Draft restored.' : '')}</p>
    </div>
  );
}
