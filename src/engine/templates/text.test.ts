import { describe, expect, it } from 'vitest';

import { renderTemplateText } from './text';
import { parseQuantity } from '../../units/index';

describe('renderTemplateText', () => {
  it('formats magnitudes, explicit units, significant figures and text', () => {
    expect(renderTemplateText(
      '{{label}} reaches {{force}} kN ({{force|N}}). Results {{small||3sf}}, {{carry|Ω|3sf}}, {{angle|°}}.',
      {
        label: 'Steel & aluminium',
        force: parseQuantity('18 kN'),
        small: 0.0004995,
        carry: parseQuantity('9.995 Ω'),
        angle: parseQuantity('30 deg'),
      },
    )).toBe('Steel &amp; aluminium reaches 18 kN (18\u2009000 N). Results 0.000\u2009500, 10.0 Ω, 30°.');
  });

  it('leaves escaped dollars and escapes HTML and TeX in inserted text', () => {
    const html = renderTemplateText(
      String.raw`<b>\$5</b> {{label}} $x={{label}}$ $\includegraphics{https://example.test/a.png}$`,
      { label: String.raw`<img>\href{https://example.test}{x} #_%^~&$` },
    );
    const fragment = document.createRange().createContextualFragment(html);
    expect(fragment.querySelector('b, img, a')).toBeNull();
    expect(fragment.textContent).toContain('<b>$5</b>');
    expect(fragment.querySelector('math mtext')?.textContent).toBe(String.raw`<img>\href{https://example.test}{x} #_%^~&$`);
  });

  it.each([
    ['{{other}}', /Unknown interpolation name "other"/u],
    ['{{toString}}', /Unknown interpolation name "toString"/u],
    ['{{label|Pa}}', /Text interpolation/u],
    ['{{x|Pa}}', /incompatible dimensions/u],
    ['{{x|m|0sf}}', /significant figures/iu],
    ['{{x|m|3dp}}', /Invalid interpolation/u],
    ['{{x', /Unclosed interpolation/u],
    ['$x', /Unclosed inline maths/u],
    [String.raw`$\frac{1}$`, /KaTeX parse error/u],
  ])('reports invalid text %s', (source, diagnostic) => {
    expect(() => renderTemplateText(source, { x: parseQuantity('5 m'), label: 'steel' })).toThrow(diagnostic);
  });
});
