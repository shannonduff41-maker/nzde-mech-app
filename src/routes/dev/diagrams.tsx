import { useOutletContext } from 'react-router';

import { diagramFixtures } from './diagram-fixtures';
import styles from './diagrams.module.css';
import { Diagram } from '../../diagrams/diagram';

import type { ThemeContext } from '../../ui/theme';

const world = { x: -4, y: -2, width: 8, height: 4 };

export default function Diagrams() {
  const { theme } = useOutletContext<ThemeContext>();
  return (
    <>
      <h1>Diagrams</h1>
      {Object.entries(diagramFixtures).map(([primitive, fixtures]) => (
        <section
          key={primitive}
          className={styles.primitive}
          aria-label={primitive}
        >
          <h2>{primitive}</h2>
          <div className={styles.fixtures}>
            {fixtures.map(({ title, description, drawing }, index) => {
              const mode =
                theme === 'light' && index === 1 ? 'high-contrast' : theme;
              return (
                <figure
                  key={title}
                  className={styles.fixture}
                  data-diagram-mode={mode}
                >
                  <Diagram
                    title={title}
                    description={description}
                    world={world}
                    width={280}
                    height={148}
                    mode={mode}
                  >
                    {drawing}
                  </Diagram>
                  <figcaption>{title}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
