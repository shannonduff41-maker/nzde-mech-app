import { useOutletContext, useSearchParams } from 'react-router';

import { domainDiagramFixtures } from './diagram-domain-fixtures';
import { engineeringDiagramFixtures } from './diagram-engineering-fixtures';
import { diagramFixtures } from './diagram-fixtures';
import styles from './diagrams.module.css';
import { Diagram } from '../../diagrams/diagram';

import type { ThemeContext } from '../../ui/theme';

const world = { x: -4, y: -2, width: 8, height: 4 };

export default function Diagrams() {
  const { theme } = useOutletContext<ThemeContext>();
  const [searchParams] = useSearchParams();
  const component = searchParams.get('component');
  const primitives = Object.entries(diagramFixtures).filter(
    ([name]) => component === null || name === component,
  );
  const domain = Object.entries({
    ...domainDiagramFixtures,
    ...engineeringDiagramFixtures,
  }).filter(([name]) => component === null || name === component);
  return (
    <>
      <h1>Diagrams</h1>
      {primitives.length === 0 && domain.length === 0 && (
        <p>No fixtures found for {component}.</p>
      )}
      {primitives.map(([primitive, fixtures]) => (
        <section
          key={primitive}
          className={styles.primitive}
          aria-label={primitive}
        >
          <h2>{primitive}</h2>
          <div className={styles.fixtures}>
            {fixtures.map(({ title, description, drawing }) => (
              <figure key={title} className={styles.fixture}>
                <Diagram
                  title={title}
                  description={description}
                  world={world}
                  width={280}
                  height={148}
                  mode={theme}
                >
                  {drawing}
                </Diagram>
                <figcaption>{title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
      {domain.map(([component, fixtures]) => (
        <section
          key={component}
          className={styles.primitive}
          aria-label={component}
        >
          <h2>{component}</h2>
          <div className={styles.domainFixtures}>
            {fixtures.map(({ title, draw }) => (
              <figure key={title} className={styles.fixture}>
                {draw(theme)}
                <figcaption>{title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
