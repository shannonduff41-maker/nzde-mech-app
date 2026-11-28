// @vitest-environment node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { contentIndex, loadPaper } from './load';

describe('programme content', () => {
  it('exposes all 16 papers and 240 credits in study order in the dashboard index', () => {
    const { papers, programme } = contentIndex;
    expect(programme?.code).toBe('NZ261204');
    expect(programme?.credits).toBe(240);
    expect(papers.map(({ code }) => code)).toEqual([
      'DE4102',
      'DE4103',
      'DE4101',
      'DE3301',
      'DE4301',
      'DE5305',
      'DE5301',
      'DE5306',
      'DE6301',
      'DE5302',
      'DE6310',
      'DE5304',
      'DE6302',
      'DE6309',
      'DE6101d',
      'DE6102d',
    ]);
    expect(papers.reduce((sum, { credits }) => sum + credits, 0)).toBe(240);
    expect(programme?.papers).toMatchObject(
      papers.map(({ code, order, credits, prerequisites }) => ({
        code,
        order,
        credits,
        prerequisites,
      })),
    );
  });

  it('preserves the wording and IDs of all Part B outcomes', () => {
    const curriculum = readFileSync(
      new URL('../../docs/CURRICULUM.md', import.meta.url),
      'utf8',
    );
    const [, partB = ''] = curriculum.split(/^## Part [BC] —/mu);
    const expected = partB
      .split(/^\*\*(?=DE[0-9]{4}d? )/mu)
      .slice(1)
      .map((section) => {
        const [code] = section.split(' ', 1);
        const outcomes = Array.from(
          section.matchAll(/^- (LO[0-9]+) (.+)$/gmu),
          ([, lo, text]) => ({ id: `${code ?? ''}.${lo ?? ''}`, text }),
        );
        return { code, outcomes };
      });
    const actual = contentIndex.papers.map(({ code, outcomes }) => ({
      code,
      outcomes: outcomes.map(({ id, text }) => ({ id, text })),
    }));
    expect(actual).toEqual(expect.arrayContaining(expected));
    expect(actual).toHaveLength(expected.length);
  });

  it('loads cited reference data and realistic seeds with a paper', async () => {
    const shared = (await loadPaper('DE4101'))?.shared;
    if (!shared)
      throw new Error('Expected the Engineering Fundamentals bundle.');
    expect(
      Object.values(shared.constants.tables).flatMap(({ rows }) => rows),
    ).toContainEqual(
      expect.objectContaining({ material: 'ammonia', meltingPoint: -75 }),
    );
    expect(Object.keys(shared.glossary).length).toBeGreaterThanOrEqual(80);
    const misconceptions = Object.values(shared.misconceptions);
    expect(misconceptions.length).toBeGreaterThanOrEqual(40);
    expect(
      new Set(misconceptions.map(({ fixLesson }) => fixLesson.split('.')[0])),
    ).toEqual(new Set(['DE4101', 'DE4103']));
    expect(shared.constants.values).toMatchObject({
      g: { value: 9.81, unit: 'm/s²' },
      p_atm: { value: 101.3, unit: 'kPa' },
      rho_water: { value: 1000, unit: 'kg/m³' },
      rho_Hg: { value: 13_600, unit: 'kg/m³' },
    });
    for (const { source } of [
      ...Object.values(shared.constants.values),
      ...Object.values(shared.constants.tables),
    ]) {
      expect(source).toMatch(/\S/u);
    }
  });

  it('converts the NISTIR 5078 saturation pressures from MPa to kPa', async () => {
    const table = (await loadPaper('DE4101'))?.shared.constants.tables
      .waterSaturationPressure;
    if (!table)
      throw new Error('Expected the water saturation pressure table.');
    expect(table.units).toEqual({ temperature: '°C', pressure: 'kPa' });
    // NISTIR 5078, table 1, saturation pressure column (MPa).
    const reference: [temperature: number, pressureMpa: number][] = [
      [0.01, 0.0006117],
      [5, 0.0008726],
      [10, 0.0012282],
      [15, 0.0017058],
      [20, 0.0023393],
      [25, 0.0031699],
      [30, 0.004247],
      [35, 0.005629],
      [40, 0.0073849],
      [45, 0.009595],
      [50, 0.012352],
      [55, 0.015762],
      [60, 0.019946],
    ];
    expect(table.rows).toHaveLength(reference.length);
    reference.forEach(([temperature, pressureMpa], index) => {
      const row = table.rows[index];
      expect(row?.temperature).toBe(temperature);
      expect(row?.pressure).toBeCloseTo(pressureMpa * 1000, 10);
    });
  });
});
