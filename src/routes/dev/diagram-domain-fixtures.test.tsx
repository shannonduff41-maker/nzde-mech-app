import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { domainDiagramFixtures } from './diagram-domain-fixtures';
import { engineeringDiagramFixtures } from './diagram-engineering-fixtures';

describe.each([
  ['mechanics and materials', domainDiagramFixtures],
  ['fluids, electrical, thermal and drawing', engineeringDiagramFixtures],
] as const)('%s gallery descriptions', (_, groups) => {
  for (const [component, fixtures] of Object.entries(groups)) {
    it(component, () => {
      const { container } = render(
        <>
          {fixtures.map(({ title, draw }) => (
            <section key={title}>{draw('light')}</section>
          ))}
        </>,
      );
      expect(
        [...container.querySelectorAll('svg > desc')].map(
          (desc) => desc.textContent,
        ),
      ).toMatchSnapshot();
    });
  }
});
