import {
  coherentValue,
  equalDimensions,
  parseUnit,
  TemplateIssue,
} from '../../engine/templates/instantiate.ts';
import { compileTemplateLiteral } from '../../engine/templates/text.ts';
import { parseQuantity, prepareQuantityMagnitude } from '../../units/index.ts';

import type { Field } from './source.ts';
import type { ItemInstance } from '../../engine/templates/instantiate.ts';
import type { Quantity } from '../../units/index.ts';
import type { QuestionTemplate } from '../schema/question.ts';
import type { Unit } from 'mathjs';

const interpolation =
  /\{\{\s*([\p{L}_][\p{L}\p{N}\p{M}_]*)\s*(?:\|([^|}]*))?(?:\|\s*\d+sf)?\s*\}\}/gu;
const keyInstructions =
  /\b(?:keys?|keystrokes?)\s*:|(?:\d|\}\})[^.!?\n]*\b(?:on|in) (?:the|your) calculator\b|\b(?:press|key in|type|enter|punch in)\b[^!?\n]*?(?:\b(?:ANS|RCL|STO|SHIFT|EXP)\b|[×÷*/^√]\s*[\d{(]|\[[^\]]+\]|\d\s+then\s+[^!?\n]*\d)/iu;
const keyCaps = /\[[^\]]+\]\s*\[[^\]]+\]/u;
const composedNotation =
  /\{\{([^{}]+)\}\}\s*(?:×|\\times)\s*10\s*\^\s*\{?\s*\{\{([^{}]+)\}\}/gu;

function sameValue(left: number, right: number) {
  return (
    Math.abs(left - right) <= 1e-9 * Math.max(Math.abs(left), Math.abs(right))
  );
}

function expectedInScale(expected: Quantity, scale: Unit) {
  return prepareQuantityMagnitude(scale.formatUnits())(expected);
}

function nakedResult(text: string): Quantity | undefined {
  try {
    return parseQuantity(text.replace(/\.$/u, '').trim());
  } catch {
    return undefined;
  }
}

function normalise(text: string) {
  return text
    .normalize('NFKC')
    .replace(/\{\{[^}]*\}\}/gu, ' ')
    .replace(/[\p{Z}\s]+/gu, ' ')
    .trim()
    .toLowerCase();
}

function mentions(haystack: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${escaped}(?:s|es)?(?![\\p{L}\\p{N}])`,
    'u',
  ).test(haystack);
}

const shortestChoiceText = 4;

/** Reject hint rungs that print an accepted blank answer or point at the correct choice. */
function checkWordedHints({ steps }: QuestionTemplate) {
  steps.forEach(({ answer, hint }, index) => {
    if (answer.type !== 'blank' && answer.type !== 'choice') return;
    const accepted =
      answer.type === 'blank'
        ? answer.accept.map(normalise).filter(Boolean)
        : answer.options
            .filter(({ id }) => answer.correct.includes(id))
            .map(({ text }) => normalise(text))
            .filter((text) => text.length >= shortestChoiceText);
    const others =
      answer.type === 'choice'
        ? answer.options
            .filter(({ id }) => !answer.correct.includes(id))
            .map(({ text }) => normalise(text))
            .filter((text) => text.length >= shortestChoiceText)
        : [];
    hint.forEach((rung, position) => {
      if (typeof rung !== 'string') return;
      const text = normalise(rung);
      const field = ['steps', index, 'hint', position];
      const disclosed = accepted.find((phrase) => mentions(text, phrase));
      // Naming the correct option next to the wrong ones compares rather than discloses.
      if (disclosed && !others.some((phrase) => mentions(text, phrase)))
        throw new TemplateIssue(
          field,
          `Hint discloses the accepted answer "${disclosed}". Describe the idea instead or mark this rung reveals: true.`,
        );
      if (answer.type === 'choice') {
        const pointer = answer.correct.find((id) =>
          new RegExp(
            `\\b(?:option|choice|answer)\\s+["“(]?${id.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}\\b`,
            'iu',
          ).test(rung),
        );
        if (pointer)
          throw new TemplateIssue(
            field,
            `Hint points at the correct option "${pointer}". Describe the idea instead or mark this rung reveals: true.`,
          );
      }
    });
  });
}

/** Check direct disclosures and compare interpolated quantities with the canonical answer chain. */
export function prepareHintChecks(template: QuestionTemplate) {
  checkWordedHints(template);
  const checks = template.steps.flatMap(({ answer, hint }, index) => {
    if (answer.type !== 'numeric' && answer.type !== 'notation') return [];
    return hint.flatMap((text, rung) => {
      if (typeof text !== 'string') return [];
      const field = ['steps', index, 'hint', rung];
      if (keyInstructions.test(text) || keyCaps.test(text))
        throw new TemplateIssue(
          field,
          'Move calculator keystrokes to the worked solution or mark this rung reveals: true.',
        );
      const readAnswer = prepareQuantityMagnitude(answer.unit);
      const unit = parseUnit(answer.unit);
      const references = [...text.matchAll(interpolation)].flatMap((match) => {
        const [token, name, printedUnit] = match;
        if (!name) return [];
        const displayUnit = printedUnit?.trim();
        // Givens in their printed scale are legitimate operands in conversions.
        const plainParam = template.params[name];
        const tail = text.slice(match.index + token.length);
        const adjacentUnit =
          /^\}*(?:\s|\\,)*(?:\\(?:text|mathrm)\{([^}]+)\}|([\p{L}µΩ°][\p{L}\p{N}µΩ·°/^²³⁻¹]*))/u.exec(
            tail,
          );
        const writtenUnit = adjacentUnit?.[1] ?? adjacentUnit?.[2];
        const scalarScale =
          !displayUnit && writtenUnit && nakedResult(`1 ${writtenUnit}`);
        if (name === answer.expr.trim())
          throw new TemplateIssue(
            field,
            `Hint interpolates its own answer "{{${name}}}". Substitute the operands instead.`,
          );
        return [
          {
            name,
            scalarScale,
            givenScale:
              plainParam &&
              (!displayUnit ||
                ('unit' in plainParam && displayUnit === plainParam.unit)),
          },
        ];
      });
      const notation = [...text.matchAll(composedNotation)].flatMap(
        ([, coefficient, exponent]) =>
          coefficient && exponent
            ? [
                {
                  coefficient: compileTemplateLiteral(
                    `{{${coefficient.replace(/\|\d+sf$/u, '')}}}`,
                    'calculator',
                  ),
                  exponent: compileTemplateLiteral(
                    `{{${exponent.replace(/\|\d+sf$/u, '')}}}`,
                    'calculator',
                  ),
                },
              ]
            : [],
      );
      const literal = nakedResult(
        text.replace(/^.*(?:\bis |\bresult\s*:?\s*|=)\s*/iu, ''),
      );
      const candidates = [
        ...references.map(({ name, scalarScale, givenScale }) => ({
          label: `"{{${name}}}"`,
          matches(values: HintValues, expected: Quantity) {
            const value = values[name];
            if (value === undefined || typeof value === 'string') return false;
            if (typeof value === 'number' && !equalDimensions(unit, value)) {
              return scalarScale &&
                typeof scalarScale !== 'number' &&
                equalDimensions(unit, scalarScale)
                ? sameValue(value, expectedInScale(expected, scalarScale))
                : sameValue(value, readAnswer(expected));
            }
            if (!equalDimensions(unit, value)) return false;
            return givenScale
              ? sameValue(
                  typeof value === 'number' ? value : value.toNumber(),
                  readAnswer(expected),
                )
              : sameValue(coherentValue(value), coherentValue(expected));
          },
        })),
        ...notation.map(({ coefficient, exponent }) => ({
          label: 'the coefficient and exponent',
          matches(values: HintValues, expected: Quantity) {
            return sameValue(
              Number(coefficient(values)) * 10 ** Number(exponent(values)),
              readAnswer(expected),
            );
          },
        })),
        ...(literal === undefined
          ? []
          : [
              {
                label: 'the literal result',
                matches(_values: HintValues, expected: Quantity) {
                  return typeof literal === 'number'
                    ? sameValue(literal, readAnswer(expected))
                    : equalDimensions(unit, literal) &&
                        sameValue(
                          coherentValue(literal),
                          coherentValue(expected),
                        );
                },
              },
            ]),
      ];
      const missingEquation =
        rung === hint.length - 1 &&
        !/=.+(?:[+×÷*/^−-]|\\(?:times|div|frac|sqrt|sin|cos|tan|bmod))/u.test(
          text,
        );
      return candidates.length || missingEquation
        ? [{ index, field, candidates, missingEquation }]
        : [];
    });
  });
  if (!checks.length) return undefined;
  return {
    sample(
      item: Pick<ItemInstance, 'constants' | 'params' | 'derived' | 'steps'>,
    ) {
      const values = { ...item.constants, ...item.params, ...item.derived };
      for (const check of checks) {
        const expected = item.steps[check.index]?.expected;
        if (
          expected === undefined ||
          expected === null ||
          Array.isArray(expected)
        )
          continue;
        // One coinciding operand does not make it an alias. Keep candidates that
        // reproduce the answer across the template's seeded and golden draws.
        check.candidates = check.candidates.filter((candidate) =>
          candidate.matches(values, expected),
        );
      }
    },
    verify() {
      for (const { field, candidates, missingEquation } of checks) {
        const candidate = candidates[0];
        if (candidate) throw answerLeak(field, candidate.label);
        if (missingEquation)
          throw new TemplateIssue(
            field,
            'End the numeric hint ladder with a substituted equation or an explicit reveal.',
          );
      }
    },
  };
}

type HintValues = Readonly<Record<string, Quantity | string>>;

function answerLeak(field: Field, label: string) {
  return new TemplateIssue(
    field,
    `Hint discloses its own answer through ${label}. Substitute the operands instead or mark this rung reveals: true.`,
  );
}
