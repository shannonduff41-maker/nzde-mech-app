import { createElement, useEffect } from 'react';
import { useLoaderData, useLocation } from 'react-router';

import { loadExamplePaper, loadPaper } from '../../content/load';
import styles from '../../ui/lesson/lesson.module.css';

import type { LoaderFunctionArgs } from 'react-router';

/** Load the compiled sheet a lesson references. */
export async function loader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  const paper = (await loadPaper(code)) ?? (await loadExamplePaper(code));
  const module = await paper?.loadFormulaSheet?.();
  return module ? createElement(module.default) : null;
}

export default function FormulaBook() {
  const sheet = useLoaderData<typeof loader>();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (
    <article className={styles.lesson}>
      <h1>Formula book</h1>
      <div className={styles.lessonBody}>
        {sheet ?? (
          <p>Formulas and data sheets for this subject will appear here.</p>
        )}
      </div>
    </article>
  );
}
