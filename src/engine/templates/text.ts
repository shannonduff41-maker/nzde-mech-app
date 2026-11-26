import { renderToString } from 'katex';

import { prepareQuantityFormatter } from '../../units/index.ts';
import { fromSuperscript } from '../../units/notation.ts';

import type { Quantity } from '../../units/index.ts';

export type MathOutput = 'htmlAndMathml' | 'mathml';

type TextValues = Readonly<Record<string, Quantity | string>>;
const interpolation = /\{\{([^{}]*)\}\}|\{\{(?!\{)/gu;
const inlineMath = /\\[\s\S]|\$([^$\\]*(?:\\[\s\S][^$\\]*)*)\$|\$/gu;
const format = /^([\p{L}_][\p{L}\p{N}\p{M}_]*)(?:\|([^|]*)(?:\|(\d+)sf)?)?$/u;

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function texText(text: string): string {
  const escaped = text.replace(/[\\{}$%#&_^~]/gu, (character) => {
    switch (character) {
      case '\\':
        return '\\textbackslash{}';
      case '^':
        return '\\textasciicircum{}';
      case '~':
        return '\\textasciitilde{}';
      default:
        return `\\${character}`;
    }
  });
  return `\\text{${escaped}}`;
}

function texUnit(suffix: string): string {
  let result = '';
  let start = 0;
  for (const power of suffix.matchAll(/([\p{L}]+|\))([⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/gu)) {
    result += texText(suffix.slice(start, power.index));
    result += `${texText(power[1] ?? '')}^{${fromSuperscript(power[2] ?? '')}}`;
    start = power.index + power[0].length;
  }
  return result + texText(suffix.slice(start));
}

function compileInterpolation(source: string, math: boolean) {
  const parts: ((values: TextValues) => string)[] = [];
  const literal = math
    ? (text: string) => text
    : (text: string) => escapeHtml(text.replace(/\\([\\$])/gu, '$1'));
  let start = 0;
  for (const token of source.matchAll(interpolation)) {
    const prefix = literal(source.slice(start, token.index));
    parts.push(() => prefix);
    if (token[1] === undefined) throw new Error('Unclosed interpolation.');
    const [, name, unit, precision] = format.exec(token[1].trim()) ?? [];
    if (name === undefined)
      throw new Error(`Invalid interpolation "${token[0]}".`);
    const target = unit?.trim();
    const formatValue = prepareQuantityFormatter({
      ...(target ? { unit: target } : {}),
      ...(precision === undefined ? {} : { sigFigs: Number(precision) }),
    });
    parts.push((values) => {
      const value = Object.hasOwn(values, name) ? values[name] : undefined;
      if (value === undefined)
        throw new Error(`Unknown interpolation name "${name}".`);
      if (typeof value === 'string') {
        if (target || precision !== undefined)
          throw new Error(
            `Text interpolation "${name}" cannot specify a unit or significant figures.`,
          );
        return math ? `{${texText(value)}}` : escapeHtml(value);
      }
      const { magnitude, unit } = formatValue(value);
      const suffix = target ? unit : '';
      if (!math) return escapeHtml(magnitude + suffix);
      const number = magnitude.replaceAll(' ', '\\,').replaceAll('−', '-');
      if (suffix === '°') return `{{${number}}^{\\circ}}`;
      return `{${number}${suffix ? texUnit(suffix) : ''}}`;
    });
    start = token.index + token[0].length;
  }
  const tail = literal(source.slice(start));
  return {
    hasValues: parts.length > 0,
    render: (values: TextValues) =>
      parts.map((part) => part(values)).join('') + tail,
  };
}

const katex = (tex: string, output: MathOutput) =>
  renderToString(tex, {
    output,
    trust: false,
    throwOnError: true,
    strict: 'ignore',
  });

/** Prepare template prose with unit interpolation and dollar-delimited inline maths. */
export function compileTemplateText(
  source: string,
  output: MathOutput = 'htmlAndMathml',
): (values: TextValues) => string {
  const parts: ((values: TextValues) => string)[] = [];
  let start = 0;
  for (const token of source.matchAll(inlineMath)) {
    if (token[0].startsWith('\\')) continue;
    if (token[1] === undefined)
      throw new Error('Unclosed inline maths. Escape a literal dollar as \\$.');
    parts.push(
      compileInterpolation(source.slice(start, token.index), false).render,
    );
    const math = compileInterpolation(token[1], true);
    if (math.hasValues) {
      parts.push((values) => katex(math.render(values), output));
    } else {
      const html = katex(math.render({}), output);
      parts.push(() => html);
    }
    start = token.index + token[0].length;
  }
  parts.push(compileInterpolation(source.slice(start), false).render);
  return (values) => parts.map((part) => part(values)).join('');
}

/** Render escaped template prose and local KaTeX HTML with accessible MathML. */
export function renderTemplateText(
  source: string,
  values: TextValues,
  output?: MathOutput,
): string {
  return compileTemplateText(source, output)(values);
}
