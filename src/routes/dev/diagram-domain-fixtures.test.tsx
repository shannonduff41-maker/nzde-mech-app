import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { domainDiagramFixtures } from './diagram-domain-fixtures';

describe('mechanics and materials gallery descriptions', () => {
  for (const [component, fixtures] of Object.entries(domainDiagramFixtures)) {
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
