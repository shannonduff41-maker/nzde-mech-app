import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';

import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
const FigureDiagram = lazy(() =>
  import('./figure-diagram').then(({ FigureDiagram }) => ({
    default: FigureDiagram,
  })),
);

/** Place a registry diagram with an authored equivalent and caption. */
export function Figure({
  component,
  props = {},
  caption,
  alt,
  openLabel,
}: {
  component: string;
  props?: unknown;
  caption?: string;
  alt?: string;
  openLabel?: string;
}) {
  const { theme } = useLesson();
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (openLabel || !element || typeof IntersectionObserver === 'undefined')
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [openLabel]);
  const loading = <p className={styles.diagramLoading}>Loading diagram…</p>;
  const diagram = (
    <Suspense fallback={loading}>
      <FigureDiagram component={component} props={props} mode={theme} />
    </Suspense>
  );
  return (
    <figure
      ref={ref}
      className={styles.figure}
      aria-describedby={alt ? id : undefined}
    >
      {openLabel ? (
        <details
          onToggle={(event) => {
            if (event.currentTarget.open) setNearby(true);
          }}
        >
          <summary>{openLabel}</summary>
          {nearby && diagram}
        </details>
      ) : nearby || typeof IntersectionObserver === 'undefined' ? (
        diagram
      ) : (
        loading
      )}
      {alt && (
        <span className={styles.srOnly} id={id}>
          {alt}
        </span>
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
