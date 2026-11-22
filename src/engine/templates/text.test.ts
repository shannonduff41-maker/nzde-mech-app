import { describe, expect, it } from 'vitest';

import { renderTemplateText } from './text';
import { parseQuantity } from '../../units/index';

describe('renderTemplateText', () => {
  it('formats magnitudes, explicit units, significant figures and text', () => {
    expect(
      renderTemplateText(
        '{{label}} reaches {{force}} kN ({{force|N}}). Results {{small||3sf}}, {{carry|Ω|3sf}}, {{angle|°}}.',
        {
          label: 'Steel & aluminium',
          force: parseQuantity('18 kN'),
          small: 0.0004995,
          carry: parseQuantity('9.995 Ω'),
          angle: parseQuantity('30 deg'),
        },
      ),
    ).toBe(
      'Steel &amp; aluminium reaches 18 kN (18\u2009000 N). Results 0.000\u2009500, 10.0 Ω, 30°.',
    );
  });

  it('leaves escaped dollars and escapes HTML and TeX in inserted text', () => {
    const html = renderTemplateText(
      String.raw`<b>\$5</b> {{label}} $x={{label}}$ $\includegraphics{https://example.test/a.png}$`,
      { label: String.raw`<img>\href{https://example.test}{x} #_%^~&$` },
    );
    const fragment = document.createRange().createContextualFragment(html);
    expect(fragment.querySelector('b, img, a')).toBeNull();
    expect(fragment.textContent).toContain('<b>$5</b>');
    const math = fragment.querySelector('math');
    expect(math).not.toBeNull();
    const label = [...(math?.querySelectorAll('mtext') ?? [])]
      .map(({ textContent }) => textContent)
      .join('');
    expect(label.replaceAll('\u00A0', ' ')).toBe(
      String.raw`<img>\href{https://example.test}{x} #_%^~&$`,
    );
  });

  it('renders unit powers structurally and keeps the unit upright in inline maths', () => {
    const html = renderTemplateText('$a = {{a|m/s^2|3sf}}$', {
      a: parseQuantity('9.81 m/s²'),
    });
    const fragment = document.createRange().createContextualFragment(html);
    const square = fragment.querySelector('math msup');
    expect(square?.children[0]?.textContent).toBe('s');
    expect(square?.children[1]?.textContent).toBe('2');
    expect(square?.children[0]?.tagName).toBe('mtext');
  });

  it('groups an interpolated magnitude inside TeX arguments and displays degrees', () => {
    const html = renderTemplateText(String.raw`$\frac{{{n}}}{2}={{angle|°}}$`, {
      n: 60,
      angle: parseQuantity('30 deg'),
    });
    const math = document
      .createRange()
      .createContextualFragment(html)
      .querySelector('math');
    expect(math?.querySelector('mfrac')?.children[0]?.textContent).toBe('60');
    expect(math?.querySelector('msup')?.textContent).toBe('30∘');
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
    expect(() =>
      renderTemplateText(source, { x: parseQuantity('5 m'), label: 'steel' }),
    ).toThrow(diagnostic);
  });
});
