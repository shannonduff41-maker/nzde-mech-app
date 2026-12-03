import { Suspense, useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';

import styles from './practice-sheet.module.css';
import { Button } from '../components/button';
import { Dialog } from '../components/dialog';
import { FigureDiagram } from '../lesson/figure-diagram';
import { TemplateText } from '../lesson/template-text';

import type {
  PracticePresentation,
  PracticeTemplate,
} from '../../content/practice';

const formatter = new Intl.DateTimeFormat('en-NZ', {
  dateStyle: 'long',
  timeZone: 'Pacific/Auckland',
});
const grids = ['Square', 'Isometric', 'Lined'];

function options(
  answer: PracticeTemplate['steps'][number]['answer'],
  regions: { label: string }[] | undefined,
) {
  switch (answer.type) {
    case 'choice':
      return answer.options.map(({ text }) => text);
    case 'order':
      return [...answer.items].sort();
    case 'match':
      return [
        'Items: ' +
          answer.pairs
            .map(([left]) => left)
            .sort()
            .join(' · '),
        'Matches: ' +
          answer.pairs
            .map(([, right]) => right)
            .sort()
            .join(' · '),
      ];
    case 'hotspot':
      return regions?.map(({ label }) => label) ?? [];
    default:
      return [];
  }
}

/** Preview a seeded practice question and print it using the browser dialogue. */
export function PracticeSheet({
  paper,
  template,
  item,
  onClose,
}: {
  paper: string;
  template: PracticeTemplate;
  item: PracticePresentation;
  onClose: () => void;
}) {
  const [grid, setGrid] = useState('Square');
  const [printed, setPrinted] = useState(() => new Date());
  const [pdf, setPdf] = useState<File>();
  const [status, setStatus] = useState('');
  const supportsFiles =
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({
      files: [new File([], 'practice.pdf', { type: 'application/pdf' })],
    });
  useEffect(() => {
    function updateDate() {
      flushSync(() => {
        setPrinted(new Date());
      });
    }
    window.addEventListener('beforeprint', updateDate);
    return () => {
      window.removeEventListener('beforeprint', updateDate);
    };
  }, []);
  return createPortal(
    <div className={styles.portal}>
      <Dialog
        open
        title="Print / save as PDF"
        onDismiss={onClose}
        className={styles.dialog}
      >
        <div className={styles.controls}>
          <label>
            Working grid{' '}
            <select
              value={grid}
              onChange={(event) => {
                setGrid(event.currentTarget.value);
              }}
            >
              {grids.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <Button
            onClick={() => {
              window.print();
            }}
          >
            Open print dialogue
          </Button>
          <p>
            Choose <strong>Save as PDF</strong> in the browser print dialogue to
            keep a copy. If the grid is missing, enable background graphics.
          </p>
          {supportsFiles && (
            <>
              <label>
                Choose the PDF you saved{' '}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) => {
                    setPdf(event.currentTarget.files?.[0]);
                    setStatus('');
                  }}
                />
              </label>
              <Button
                variant="secondary"
                disabled={!pdf}
                onClick={() => {
                  if (!pdf || !navigator.canShare({ files: [pdf] })) {
                    setStatus('Choose a PDF that your browser can share.');
                    return;
                  }
                  void navigator
                    .share({ files: [pdf], title: template.title })
                    .catch((error: unknown) => {
                      if (!(
                        error instanceof DOMException &&
                        error.name === 'AbortError'
                      ))
                        setStatus(
                          'Sharing was unavailable. The PDF is still saved on your device.',
                        );
                    });
                }}
              >
                Share saved PDF
              </Button>
              <p role="status">{status}</p>
            </>
          )}
        </div>
        <article className={styles.sheet} aria-label="Printable practice sheet">
          <header>
            <p>{paper} · Diploma Mech</p>
            <p>Printed {formatter.format(printed)}</p>
          </header>
          <h3>{template.title}</h3>
          <p>
            <TemplateText html={item.stemHtml} />
          </p>
          {item.diagram && (
            <Suspense fallback={<p role="status">Loading source drawing…</p>}>
              <div className={styles.drawing}>
                <FigureDiagram
                  component={item.diagram.component}
                  props={
                    item.diagram.component === 'drawing/IsoView'
                      ? { ...item.diagram.props, heightTableOpen: true }
                      : item.diagram.props
                  }
                  mode="e-ink"
                />
              </div>
            </Suspense>
          )}
          {template.steps.map(({ id, answer, marks }, index) => {
            const step = item.steps[index];
            if (!step) return null;
            const choices = template.printPrompt
              ? []
              : options(answer, step.regions);
            return (
              <section className={styles.question} key={id}>
                <p>
                  {template.printPrompt ?? (
                    <TemplateText html={step.promptHtml} />
                  )}{' '}
                  <strong>
                    ({marks} {marks === 1 ? 'mark' : 'marks'})
                  </strong>
                </p>
                {!!choices.length && (
                  <ul>
                    {choices.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                )}
                <div
                  className={styles.grid}
                  data-grid={grid}
                  data-space={
                    marks <= 1 ? 'short' : marks <= 3 ? 'medium' : 'long'
                  }
                  role="img"
                  aria-label={`${grid} working grid for ${String(marks)} marks`}
                />
              </section>
            );
          })}
        </article>
      </Dialog>
    </div>,
    document.body,
  );
}
