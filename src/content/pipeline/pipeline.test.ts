// @vitest-environment node
import { execFile } from 'node:child_process';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

import { build, createServer } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { markItem } from '../../engine/marking/index.ts';
import { seedFrom } from '../../engine/random.ts';
import { instantiate } from '../../engine/templates/instantiate.ts';
import {
  Constants,
  Misconceptions,
  Paper,
  QuestionTemplate,
} from '../schema/index.ts';
import { contentPlugin } from '../vite-plugin-content.ts';
import { lessonComponents, lessonMdx } from '../vite-plugin-mdx.ts';
import { validateContent, writeCoverage } from './index.ts';

const repo = resolve(import.meta.dirname, '../../..');
const sample = join(repo, 'content/_sample');
const fixtureRoot = join(repo, 'test/fixtures/content-bad');
const read = (path: string) => readFile(path, 'utf8');
const run = promisify(execFile);
const contains = (text: string): unknown => expect.stringContaining(text);
const arrayContaining = (entries: unknown[]): unknown =>
  expect.arrayContaining(entries);
const temp: string[] = [];
const overrides = z
  .array(
    z.strictObject({
      file: z.string(),
      target: z.string(),
      message: z.string(),
      reported: z.string().optional(),
    }),
  )
  .parse(JSON.parse(await read(join(fixtureRoot, 'index.json'))));
const templatePath =
  'DE0000/modules/m01-motion/templates/speed-and-distance.json';

const copySample = (target: string, production = false) =>
  cp(sample, target, {
    recursive: true,
    filter: (path) =>
      path !== join(sample, 'generators') &&
      !(production && /exams\/blueprint-/u.test(path)),
  });

const registered = 'DE0000/generators/plate.ts';
const motionGolden = 'DE0000/fixtures/speed-and-distance.golden.json';
async function addGenerator(root: string) {
  await mkdir(join(root, 'DE0000/generators'));
  await writeFile(
    join(root, registered),
    `export { generator } from ${JSON.stringify(join(sample, 'generators/rect-centroid.ts'))};`,
  );
  await cp(
    join(sample, 'generators/rect-centroid.golden.json'),
    join(root, registered.replace(/\.ts$/u, '.golden.json')),
  );
}

async function workspace(production = false) {
  const dir = await mkdtemp(join(tmpdir(), 'diploma-content-'));
  temp.push(dir);
  const root = join(dir, 'content');
  const fixture = production ? root : join(root, '_sample');
  await copySample(fixture, production);
  if (production) {
    const templates = join(root, 'DE0000/modules/m01-motion/templates');
    await Promise.all(
      (await readdir(templates)).map(async (file) => {
        const path = join(templates, file);
        await writeFile(
          path,
          (await read(path)).replaceAll('content/_sample/', 'content/'),
        );
      }),
    );
  }
  return { dir, root, fixture };
}

afterEach(async () => {
  await Promise.all(
    temp.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('shared validator', () => {
  it('rejects a sampled parameter that affects neither the question nor the answer', async () => {
    const { root, fixture } = await workspace();
    const path = join(fixture, templatePath);
    const template = QuestionTemplate.parse(JSON.parse(await read(path)));
    template.params.unused = { kind: 'choice', values: [1, 2] };
    template.derived.unusedAlso = 'unused * 2';
    await writeFile(path, JSON.stringify(template));
    expect((await validateContent(root)).errors).toEqual([
      contains(
        '[params.unused] DE0000.m01.t.speed-and-distance: Unused parameter.',
      ),
    ]);
  });
  it('rejects a zero-relative tolerance narrower than half the last requested place', async () => {
    const { root, fixture } = await workspace();
    const path = join(fixture, templatePath);
    const template = QuestionTemplate.parse(JSON.parse(await read(path)));
    const answer = template.steps[0]?.answer;
    if (answer?.type !== 'numeric')
      throw new Error('Expected a sample numeric answer.');
    answer.sigFigs = 3;
    answer.tolerance = { abs: 1e-9, rel: 0 };
    await writeFile(path, JSON.stringify(template));
    expect((await validateContent(root)).errors).toEqual([
      contains(
        '[steps.0.answer.tolerance.abs] DE0000.m01.t.speed-and-distance seed 2026: Absolute tolerance must be at least half a unit in the last requested figure',
      ),
    ]);
  });

  it('discovers and verifies the standalone centroid generator in the real content tree', async () => {
    const result = await validateContent(join(repo, 'content'));
    expect(result.errors).toEqual([]);
    expect(result.files).toContain('_sample/generators/rect-centroid.ts');
    expect(
      [...result.generators.values()].some((registry) =>
        registry.has('rect-centroid'),
      ),
    ).toBe(false);
  }, 30_000);

  it('requires valid modules and resolves a grid-sketch reference by exported ID in its paper', async () => {
    const { root, fixture } = await workspace();
    await addGenerator(fixture);
    const template = QuestionTemplate.parse(
      JSON.parse(await read(join(fixture, templatePath))),
    );
    const step = template.steps[0];
    if (!step) throw new Error('Expected a sample step.');
    // Keep the numeric fixture intact and append the generator-backed answer.
    template.steps.push({
      ...step,
      calc: undefined,
      id: 'plate-location',
      answer: { type: 'grid-sketch', generator: 'rect-centroid' },
      misconceptions: [],
    });
    await writeFile(join(fixture, templatePath), JSON.stringify(template));
    const golden = join(
      fixture,
      'DE0000/fixtures/speed-and-distance.golden.json',
    );
    await writeFile(
      golden,
      (await read(golden)).replaceAll(
        '"distance": ',
        '"plate-location": null, "distance": ',
      ),
    );
    const lesson = join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx');
    expect((await validateContent(root)).errors).toEqual([
      contains(
        '[Check.template] Use a practice session for hotspot or grid-sketch questions.',
      ),
    ]);
    await writeFile(
      lesson,
      (await read(lesson)).replace(
        /<Check\s+title="Try the calculation"[\s\S]*?\/>/u,
        '',
      ),
    );
    expect((await validateContent(root)).errors).toEqual([]);

    await writeFile(
      join(fixture, registered),
      'export const generator = { id: "rect-centroid" };',
    );
    const { errors } = await validateContent(root);
    expect(errors).toEqual(
      expect.arrayContaining([
        contains('Export a named generator created with defineGenerator'),
        contains(
          '[steps.2.answer.generator] Unknown generator "rect-centroid"',
        ),
      ]),
    );
  }, 20_000);

  it('reports declarative golden mismatches and invalid fixture parameters at the fixture', async () => {
    const { root, fixture } = await workspace();
    const golden = join(
      fixture,
      'DE0000/fixtures/speed-and-distance.golden.json',
    );
    const file = await read(golden);
    await writeFile(
      golden,
      file.replace('"speed": 4', '"speed": 5').replace('"t": 3', '"t": 3.1'),
    );
    expect((await validateContent(root)).errors).toEqual(
      expect.arrayContaining([
        contains(
          'speed-and-distance.golden.json:8 [0.expected] DE0000.m01.t.speed-and-distance golden case 1: expected.speed: expected 5, received 4',
        ),
        contains(
          'golden case 2 [params.t]: Golden parameter "t" is missing or outside its authored domain.',
        ),
      ]),
    );
  });

  it('validates the entire sample with stable content version and complete outcome trace', async () => {
    const { dir, root, fixture } = await workspace();
    const initial = await validateContent(root);
    expect(initial.errors).toEqual([]);
    expect(initial.templates).toBe(10);
    expect(initial.warnings).toEqual([
      expect.stringContaining('more than 40%'),
    ]);
    expect(initial.catalogue.papers.size).toBe(0);
    expect(initial.coverage).toMatchObject([
      {
        sample: true,
        railShare: { rail: 1, total: 10, percent: 10 },
        modules: [
          { id: 'DE0000.m01', railShare: { rail: 1, total: 10, percent: 10 } },
          { id: 'DE0000.m02', railShare: { rail: 0, total: 1, percent: 0 } },
        ],
        outcomes: [
          {
            id: 'DE0000.LO1',
            lessons: ['DE0000.m01.l01', 'DE0000.m01.l02', 'DE0000.m02.l01'],
            templates: [
              'DE0000.m01.t.acceleration-notation',
              'DE0000.m01.t.axis-label',
              'DE0000.m01.t.explain-trace',
              'DE0000.m01.t.rest-trace',
              'DE0000.m01.t.sensor-table',
              'DE0000.m01.t.sketch-trace',
              'DE0000.m01.t.speed-and-distance',
              'DE0000.m01.t.speed-concept',
              'DE0000.m01.t.speed-sign',
              'DE0000.m01.t.trolley-run',
            ],
            checkpoints: ['DE0000.m01', 'DE0000.m02'],
            examSections: ['motion'],
            gaps: [],
          },
        ],
      },
    ]);
    await writeCoverage(dir, initial.coverage, true);
    const report = await read(join(dir, 'coverage.md'));
    expect(report).toContain('✔ 10');
    expect(report).toContain('| `DE0000.m01` | 1/10 (10.0%) |');
    expect(JSON.parse(await read(join(dir, 'coverage.json')))).toEqual(
      initial.coverage,
    );
    expect((await validateContent(root)).contentVersion).toBe(
      initial.contentVersion,
    );
    await writeFile(join(fixture, 'README.md'), 'A change to the content tree');
    expect((await validateContent(root)).contentVersion).not.toBe(
      initial.contentVersion,
    );
  });

  it.each(overrides)(
    'rejects $file at its source location',
    async ({ file, target, message, reported }) => {
      const { root, fixture } = await workspace();
      await cp(join(fixtureRoot, file), join(fixture, target));
      const { errors } = await validateContent(root);
      expect(
        errors.some(
          (error) =>
            error.startsWith(`content/_sample/${reported ?? target}:`) &&
            error.includes(message),
        ),
        errors.join('\n'),
      ).toBe(true);
      expect(
        errors.every((error) => /^content\/.*:\d+ \[[^\]]+\]/u.test(error)),
      ).toBe(true);
    },
  );

  it('reports the exact JSON and YAML source line', async () => {
    const { root, fixture } = await workspace();
    await cp(
      join(fixtureRoot, 'schema.json'),
      join(fixture, 'DE0000/paper.json'),
    );
    await cp(
      join(fixtureRoot, 'mdx-schema.mdx'),
      join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx'),
    );
    const { errors } = await validateContent(root);
    expect(errors).toContain(
      'content/_sample/DE0000/paper.json:10 [assessment] Assessment weights must sum to 100.',
    );
    expect(
      errors.some((error) =>
        error.includes('l01-motion.mdx:6 [frontmatter.minutes]'),
      ),
    ).toBe(true);
  });

  it.each([
    ['in-development', 'DE0000.m03.l01', 'future-mistake', true],
    ['in-development', 'DE0000.m01.l99', 'future-mistake', false],
    ['in-development', 'DE0001.m02.l01', 'future-mistake', false],
    ['planned', 'DE0000.m03.l01', 'future-mistake', false],
    ['complete', 'DE0000.m03.l01', 'future-mistake', false],
    ['in-development', 'DE0000.m03.l01', 'omit-start-speed', false],
  ] as const)(
    '%s paper with fix lesson %s for %s: allows reservation = %s',
    async (status, fixLesson, misconceptionId, allowsReservation) => {
      const { root, fixture } = await workspace();
      const paperFile = join(fixture, 'DE0000/paper.json');
      const catalogueFile = join(fixture, '_shared/misconceptions.json');
      const paper = Paper.parse(JSON.parse(await read(paperFile)));
      const misconceptions = Misconceptions.parse(
        JSON.parse(await read(catalogueFile)),
      );
      await Promise.all([
        writeFile(paperFile, JSON.stringify({ ...paper, status })),
        writeFile(
          catalogueFile,
          JSON.stringify({
            ...misconceptions,
            [misconceptionId]: { description: 'A seeded error', fixLesson },
          }),
        ),
      ]);
      const { errors } = await validateContent(root);
      if (allowsReservation) {
        expect(errors).toEqual([]);
      } else {
        const source =
          misconceptionId === 'omit-start-speed'
            ? templatePath
            : '_shared/misconceptions.json';
        expect(
          errors.some(
            (error) =>
              error.startsWith(`content/_sample/${source}:`) &&
              error.endsWith(`Unknown lesson "${fixLesson}".`),
          ),
          errors.join('\n'),
        ).toBe(true);
      }
    },
  );

  it('accepts physically meaningful zero', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, templatePath);
    const text = await read(file);
    await writeFile(
      file,
      text
        .replace('"expr": "v"', '"expr": "start_speed - start_speed"')
        .replace('{{start_speed}} + {{a}} × {{t}} STO A', '0 STO A')
        .replace('"result": "{{v}}"', '"result": "0"')
        .replace(
          '({{start_speed}} + RCL A) × {{t}} ÷ 2',
          '({{start_speed}} + RCL A + {{v}}) × {{t}} ÷ 2',
        )
        .replace('sqrt(start_speed^2 + 2*a*s)', '0*a*t')
        .replace('"nonZero": true', '"nonZero": false')
        .replace('start_speed + $speed', 'start_speed + $speed + v'),
    );
    const golden = join(fixture, motionGolden);
    await writeFile(
      golden,
      (await read(golden)).replace(/"speed": (?:4|9|12)/gu, '"speed": 0'),
    );
    expect((await validateContent(root)).errors).toEqual([]);
  });

  it('reports a dimensional error in the rendered stem with its field and seed', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, templatePath);
    const template = QuestionTemplate.parse(JSON.parse(await read(file)));
    template.stem = template.stem.replace(
      '{{start_speed|m/s}}',
      '{{start_speed|Pa}}',
    );
    await writeFile(file, JSON.stringify(template));
    expect((await validateContent(root)).errors).toEqual([
      expect.stringMatching(
        /\[stem\] DE0000\.m01\.t\.speed-and-distance seed 2026: .*incompatible dimensions for "Pa"/u,
      ),
    ]);
  });

  it('reports malformed lesson maths, symbol units, diagram props and glossary references', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx');
    const lesson = (await read(file))
      .replace('tex="v = u + at"', 'tex="v = {u"')
      .replace("unit: 'm/s²'", "unit: 'invalid-unit'")
      .replace('velocity: 6', 'velocity: unsupportedValue')
      .replace('term="displacement"', 'term="unknown-motion-term"');
    await writeFile(file, lesson);
    const { errors } = await validateContent(root);
    expect(errors).toEqual(
      expect.arrayContaining([
        contains('[math]'),
        contains('[Formula.symbols.a] Unknown unit'),
        contains('[Figure.props] Expected literal data.'),
        contains('[Glossary.term] Unknown glossary term'),
      ]),
    );
  });

  it('rejects dimensionally inconsistent displayed equations and duplicate JSX props', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx');
    const lesson = (await read(file))
      .replace('tex="v = u + at"', 'tex="v = u + a"')
      .replace('count={2}', 'count={2} count={1}')
      .replace('</Why>', '{globalThis.location}\n\n</Why>');
    await writeFile(file, lesson);
    const { errors } = await validateContent(root);
    expect(errors).toEqual(
      expect.arrayContaining([
        contains('[Formula.tex]'),
        contains('[Check.count] Duplicate attribute.'),
        contains('[MDX] Use Markdown or a lesson component'),
      ]),
    );
  });

  it('requires the Formula block for equations and checks placement before compiling', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, 'DE0000/exams/formula-sheet.mdx');
    const source = (await read(file))
      .replace('Forwards is positive.', 'Forwards is positive. $a = vt$')
      .replace('<Formula', 'An inline <Formula')
      .replace(
        /<Formula[\s\S]*?\/>/u,
        '<Formula id="motion" tex="v = u" symbols={{ v: "m/s", u: "m/s" }} />',
      );
    await writeFile(file, source);
    const { errors } = await validateContent(root);
    expect(errors).toEqual(
      expect.arrayContaining([
        contains('[math] Put equations in a Formula'),
        contains('[Formula] Put this lesson component on its own line.'),
      ]),
    );
  });

  it('checks the specific seed selected by WorkedExample', async () => {
    const { root, fixture } = await workspace();
    const file = join(fixture, templatePath);
    const source = await read(file);
    const rng = seedFrom('DE0000.m01.t.speed-and-distance', 2026);
    let sentinel: number;
    // Use the declared parameter order and resample under the same speed cap.
    for (;;) {
      const start = rng.choice([2, 3]);
      const a = rng.choice([1, 2]);
      const t = rng.range(2, 6, 1);
      sentinel = rng.range(1, 1e9, 1);
      if (start + a * t <= 12) break;
    }
    const template = QuestionTemplate.parse(JSON.parse(source));
    const answer = template.steps[0]?.answer;
    if (answer?.type !== 'numeric')
      throw new Error('Expected a numeric first step.');
    template.params.n = { kind: 'range', min: 1, max: 1e9, step: 1 };
    answer.expr = `v + (0/(n-${String(sentinel)}))*v`;
    await writeFile(file, JSON.stringify(template));
    expect(
      (await validateContent(root)).errors.some((error) =>
        error.includes('seed 2026: Expected a finite numeric quantity'),
      ),
    ).toBe(true);
    const lesson = join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx');
    await writeFile(
      lesson,
      (await read(lesson)).replace('seed={2026}', 'seed={1}'),
    );
    const golden = join(fixture, motionGolden);
    await writeFile(
      golden,
      (await read(golden)).replaceAll(
        '"params": {',
        `"params": { "n": ${sentinel === 1 ? '2' : '1'},`,
      ),
    );
    expect((await validateContent(root)).errors).toEqual([]);
  });

  it(
    'checks the 200-template production budget with all 500 seeds per template',
    { timeout: 25_000 },
    async () => {
      const { root, fixture } = await workspace(true);
      const source = await read(join(fixture, templatePath));
      const directory = join(fixture, 'DE0000/modules/m01-motion/templates');
      await Promise.all(
        Array.from({ length: 190 }, (__, i) => {
          const id = `benchmark-${String(i)}`;
          return writeFile(
            join(directory, `${id}.json`),
            source
              .replace('t.speed-and-distance', `t.${id}`)
              .replace(/\bv\b/gu, `benchSpeed${String(i)}`),
          );
        }),
      );
      // Measure the production Node validator even when Vitest collects coverage.
      const validator = new URL('./index.ts', import.meta.url).href;
      const { stdout } = await run(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `import { validateContent } from ${JSON.stringify(validator)};
           const started = performance.now();
           const { errors, templates } = await validateContent(process.argv[1]);
           console.log(JSON.stringify({ errors, templates, elapsed: performance.now() - started }));`,
          root,
        ],
        {
          env: { ...process.env, NODE_V8_COVERAGE: undefined },
          timeout: 24_000,
        },
      );
      const { errors, templates, elapsed } = z
        .strictObject({
          errors: z.array(z.string()),
          templates: z.int(),
          elapsed: z.number(),
        })
        .parse(JSON.parse(stdout));
      expect(errors).toEqual([]);
      expect(templates).toBe(200);
      process.stdout.write(
        `P1-06 benchmark: 200 templates × 500 seeds in ${(elapsed / 1000).toFixed(3)} s (limit 20 s).\n`,
      );
      expect(elapsed).toBeLessThan(20_000);
    },
  );

  it('rejects unregistered content files and symbolic links', async () => {
    const { root, fixture } = await workspace();
    await writeFile(join(fixture, 'unknown.json'), '{}');
    await writeFile(join(fixture, 'DE0000/unregistered.json'), '{}');
    await symlink(join(fixture, templatePath), join(fixture, 'external.json'));
    const { errors } = await validateContent(root);
    for (const message of [
      'Symbolic links are not supported',
      'Unknown content file layout',
      'Unknown content file or paper directory',
    ]) {
      expect(errors.some((error) => error.includes(message))).toBe(true);
    }
  });
});

describe('command and Vite integration', () => {
  it('reports an explicit prerequisite cycle closed by the previous checkpoint gate', async () => {
    const { dir, fixture } = await workspace();
    const file = join(fixture, 'DE0000/modules/m01-motion/module.json');
    await writeFile(
      file,
      (await read(file)).replace(
        '"prerequisites": []',
        '"prerequisites": ["DE0000.m02"]',
      ),
    );
    await expect(
      run(process.execPath, [join(repo, 'scripts/content-validate.ts')], {
        cwd: dir,
      }),
    ).rejects.toMatchObject({
      code: 1,
      stderr: contains(
        'Prerequisite cycle: DE0000.m01 → DE0000.m02 → DE0000.m01.',
      ),
    });
  });

  it('writes both reports and exits unsuccessfully for complete coverage gaps', async () => {
    const { dir, fixture } = await workspace();
    await cp(
      join(fixtureRoot, 'complete-lo-gap.json'),
      join(fixture, 'DE0000/paper.json'),
    );
    await expect(
      run(process.execPath, [join(repo, 'scripts/content-report.ts')], {
        cwd: dir,
      }),
    ).rejects.toMatchObject({
      code: 1,
      stderr: contains('has coverage gaps'),
    });
    expect(await read(join(dir, 'reports/coverage.md'))).toContain(
      '✖ `DE0000.LO2`',
    );
    expect(await read(join(dir, 'reports/coverage.json'))).toContain(
      '"DE0000.LO2"',
    );
  });

  it(
    'fails pnpm build through the real Vite config on bad content',
    { timeout: 20_000 },
    async () => {
      const { dir, fixture } = await workspace();
      await cp(
        join(fixtureRoot, 'answer-dimension.json'),
        join(fixture, templatePath),
      );
      await expect(
        run('pnpm', ['build', dir, '--config', join(repo, 'vite.config.ts')], {
          cwd: repo,
        }),
      ).rejects.toMatchObject({
        code: 1,
        stderr: contains('Dimension mismatch. Expected "m/s", got "s".'),
      });
    },
  );

  it(
    'serves an eager index and emits only dynamic paper payloads',
    { timeout: 15_000 },
    async () => {
      const { dir, root } = await workspace(true);
      await copySample(join(root, '_sample'));
      await symlink(
        join(repo, 'node_modules'),
        join(dir, 'node_modules'),
        'dir',
      );
      await addGenerator(root);
      await mkdir(join(root, 'DE0001'));
      const planned = z
        .record(z.string(), z.unknown())
        .parse(JSON.parse(await read(join(root, 'DE0000/paper.json'))));
      await writeFile(
        join(root, 'DE0001/paper.json'),
        JSON.stringify({
          ...planned,
          code: 'DE0001',
          status: 'planned',
          order: 2,
          modules: [],
          outcomes: [
            {
              id: 'DE0001.LO1',
              text: 'A planned outcome.',
              skills: [
                {
                  id: 'DE0001.LO1.s01',
                  text: 'A planned skill.',
                  bloom: 'apply',
                },
              ],
            },
          ],
          assessment: [
            {
              kind: 'internal',
              weightPercent: 100,
              label: 'Internal',
              outcomes: ['DE0001.LO1'],
            },
          ],
        }),
      );
      await rm(join(root, '_shared/programme.json'));
      const entry = join(dir, 'main.js');
      await writeFile(
        entry,
        `export { contentIndex, loadLessonPaper, loadPaper, loadPracticePaper } from 'virtual:content/index';`,
      );
      const plugin = contentPlugin();
      const server = await createServer({
        root: dir,
        configFile: false,
        plugins: [lessonMdx(), plugin],
        resolve: { alias: { '@lesson': lessonComponents } },
        server: { middlewareMode: true, hmr: false },
      });
      try {
        const api = await server.ssrLoadModule(entry);
        const exposed = z
          .object({
            contentIndex: z.object({
              contentVersion: z.string(),
              papers: z.array(z.object({ code: z.string() })),
            }),
            loadLessonPaper: z.custom<(code: string) => Promise<unknown>>(
              (value) => typeof value === 'function',
            ),
            loadPaper: z.custom<(code: string) => Promise<unknown>>(
              (value) => typeof value === 'function',
            ),
            loadPracticePaper: z.custom<(code: string) => Promise<unknown>>(
              (value) => typeof value === 'function',
            ),
          })
          .parse(api);
        expect(exposed.contentIndex.papers.map(({ code }) => code)).toEqual([
          'DE0000',
          'DE0001',
        ]);
        const paperWithLoader = z.object({
          loadGenerators: z.custom<() => Promise<unknown>>(
            (value) => typeof value === 'function',
          ),
        });
        const registry = z.object({
          get: z.custom<(id: string) => unknown>(
            (value) => typeof value === 'function',
          ),
        });
        const reader = await exposed.loadLessonPaper('DE0000');
        expect(reader).not.toHaveProperty('templates');
        expect(reader).not.toHaveProperty('loadGenerators');
        expect(reader).toMatchObject({
          lessons: {
            'DE0000.m01.l01': {
              frontmatter: { minutes: 10 },
            },
          },
        });
        const paper = await exposed.loadPaper('DE0000');
        expect(paper).not.toHaveProperty('generators');
        const { loadGenerators } = paperWithLoader.parse(paper);
        const generators = registry.parse(await loadGenerators());
        expect(generators.get('rect-centroid')).toMatchObject({
          id: 'rect-centroid',
        });
        expect(generators.get('plate')).toBeUndefined();
        const plannedPaper = paperWithLoader.parse(
          await exposed.loadPaper('DE0001'),
        );
        expect(
          registry
            .parse(await plannedPaper.loadGenerators())
            .get('rect-centroid'),
        ).toBeUndefined();
        expect(paper).toMatchObject({
          paper: { code: 'DE0000' },
          lessons: {
            'DE0000.m01.l01': {
              frontmatter: { minutes: 10 },
              mdx: contains('<WorkedExample'),
            },
          },
          blueprint: { paper: 'DE0000' },
          mocks: { 'mock-a': { sections: [{ id: 'motion' }] } },
        });
        const context = z.strictObject({
          contentVersion: z.string(),
          constants: Constants,
          misconceptions: Misconceptions,
        });
        const template = QuestionTemplate.safeExtend({ context });
        const { templates } = z
          .object({ templates: z.array(template) })
          .parse(paper);
        const motion = templates.find(
          ({ id }) => id === 'DE0000.m01.t.speed-and-distance',
        );
        if (motion === undefined)
          throw new Error('Expected the motion template.');
        const item = instantiate(motion, 11);
        expect(item.contentVersion).toBe(exposed.contentIndex.contentVersion);
        expect(item.stemHtml).toContain(
          'leading trolley is already travelling forwards at 2 m/s',
        );
        const responses = [
          {
            stepId: 'speed',
            raw: '8 m/s',
            usedHints: 0,
            revealed: false,
            ms: 0,
          },
          {
            stepId: 'distance',
            raw: '20 m',
            usedHints: 0,
            revealed: false,
            ms: 0,
          },
        ];
        expect(markItem(item, responses).steps).toMatchObject([
          { awarded: 0, misconceptionId: 'omit-start-speed' },
          { awarded: 2, outcome: 'follow-through' },
        ]);
        expect(await exposed.loadPracticePaper('DE0000')).toMatchObject({
          paper: { code: 'DE0000' },
          presentations: {
            'DE0000.m01.t.trolley-run': {
              stemHtml: contains('accelerates uniformly'),
            },
          },
        });
        await expect(exposed.loadPaper('absent')).resolves.toBeUndefined();
      } finally {
        await server.close();
      }

      const result = await build({
        root: dir,
        configFile: false,
        plugins: [lessonMdx(), contentPlugin()],
        resolve: { alias: { '@lesson': lessonComponents } },
        logLevel: 'silent',
        build: {
          write: false,
          lib: { entry, formats: ['es'], cssFileName: 'fixture' },
        },
      });
      const output = Array.isArray(result) ? result[0] : result;
      if (!output || !('output' in output))
        throw new Error('Expected a single Rollup output.');
      const entryChunk = output.output.find(
        (chunk) => chunk.type === 'chunk' && chunk.isEntry,
      );
      if (entryChunk?.type !== 'chunk')
        throw new Error('Expected a library entry.');
      const chunks = output.output.filter((file) => file.type === 'chunk');
      function eagerlyLoaded(fileName: string) {
        const paths = new Set([fileName]);
        for (const fileName of paths) {
          const chunk = chunks.find((entry) => entry.fileName === fileName);
          for (const dependency of chunk?.imports ?? []) paths.add(dependency);
        }
        return chunks.filter((chunk) => paths.has(chunk.fileName));
      }
      const find = (id: string) =>
        chunks.find(
          ({ facadeModuleId }) => facadeModuleId === `\0virtual:content/${id}`,
        );
      const paperChunk = find('DE0000');
      const readingChunk = find('reading/DE0000');
      const generatorChunk = find('generators/DE0000');
      if (!paperChunk || !readingChunk || !generatorChunk)
        throw new Error(
          'Expected separate reading, paper and generator chunks.',
        );

      const shell = eagerlyLoaded(entryChunk.fileName);
      const deferred = shell.flatMap(({ dynamicImports }) => dynamicImports);
      expect(deferred).toContain(paperChunk.fileName);
      expect(deferred).toContain(readingChunk.fileName);
      for (const chunk of shell) {
        expect(chunk.code).not.toContain('leading trolley');
        expect(chunk.code).not.toContain('rect-centroid');
      }
      const reading = eagerlyLoaded(readingChunk.fileName);
      expect(reading).not.toContain(paperChunk);
      expect(reading).not.toContain(generatorChunk);
      expect(
        reading
          .flatMap(({ moduleIds }) => moduleIds)
          .some((id) => id.endsWith('.mdx')),
      ).toBe(false);
      expect(readingChunk.dynamicImports).toContain(
        chunks.find(({ facadeModuleId }) =>
          facadeModuleId?.endsWith('/l01-motion.mdx'),
        )?.fileName,
      );

      expect(paperChunk.dynamicImports).toContain(generatorChunk.fileName);
      expect(generatorChunk.code).toContain('rect-centroid');
      const authored = eagerlyLoaded(paperChunk.fileName);
      expect(authored).not.toContain(generatorChunk);
      expect(
        authored
          .flatMap(({ moduleIds }) => moduleIds)
          .some((id) => id.endsWith('/rect-centroid.ts')),
      ).toBe(false);
      expect(
        output.output.some(
          (chunk) =>
            chunk.type === 'chunk' && chunk.code.includes('leading trolley'),
        ),
      ).toBe(true);
      expect(await read(join(dir, 'reports/coverage.json'))).toContain(
        'DE0001.LO1',
      );
    },
  );
});

describe('shared authoring infrastructure', () => {
  it('rejects a wrong calculator result and a calculation that agrees with it but misses the model', async () => {
    const { root, fixture } = await workspace();
    const path = join(fixture, templatePath);
    const original = await read(path);
    await writeFile(
      path,
      original.replace('"result": "{{v}}"', '"result": "99"'),
    );
    await expect(validateContent(root)).resolves.toMatchObject({
      errors: arrayContaining([
        contains('[steps.0.calc.0.result]'),
        contains('Calculator result "99" must match replay'),
      ]),
    });
    await writeFile(
      path,
      original
        .replace('{{start_speed}} + {{a}} × {{t}} STO A', '99 STO A')
        .replace('"result": "{{v}}"', '"result": "99"'),
    );
    await expect(validateContent(root)).resolves.toMatchObject({
      errors: arrayContaining([
        contains('must match replay "99" and the model answer'),
      ]),
    });
  });

  it('rejects 1725 mm printed as 1.73 m in a stem or diagram label and accepts 1.725 m', async () => {
    const { root, fixture } = await workspace();
    const path = join(fixture, templatePath);
    const template = QuestionTemplate.parse(JSON.parse(await read(path)));
    template.params.L = { kind: 'choice', values: [1725], unit: 'mm' };
    const golden = join(fixture, motionGolden);
    const original = await read(golden);
    await writeFile(
      golden,
      original.replaceAll('"params": {', '"params": { "L": 1725,'),
    );
    const stem = template.stem;
    template.stem += ' The trolley is ${{L|m|3sf}}$ long.';
    await writeFile(path, JSON.stringify(template));
    await expect(validateContent(root)).resolves.toMatchObject({
      errors: arrayContaining([
        contains('[stem]'),
        contains('Given "L" rounds 1.725 to "1.73"'),
      ]),
    });
    template.stem = stem;
    // The label is checked before the component validates its remaining props.
    template.diagram = {
      component: 'mechanics/VTGraph',
      props: { label: '"Length {{L|m|3sf}}"' },
    };
    await writeFile(path, JSON.stringify(template));
    await expect(validateContent(root)).resolves.toMatchObject({
      errors: arrayContaining([
        contains('[diagram.props.label]'),
        contains('Given "L" rounds 1.725 to "1.73"'),
      ]),
    });
    delete template.diagram;
    template.stem += ' The trolley is ${{L|m|4sf}}$ long.';
    await writeFile(path, JSON.stringify(template));
    await expect(validateContent(root)).resolves.toMatchObject({ errors: [] });
  });

  it('checks resource ownership, topic and ID references and rejects unknown contexts', async () => {
    const { root, fixture } = await workspace();
    const lesson = join(fixture, 'DE0000/modules/m01-motion/l01-motion.mdx');
    await writeFile(
      lesson,
      (await read(lesson)).replace(
        'id="kinematic-graphs"',
        'id="one-dimensional-kinematics"',
      ),
    );
    const resources = join(fixture, 'DE0000/resources.json');
    await writeFile(
      resources,
      (await read(resources))
        .replace('DE0000.LO1.s01', 'DE0000.LO99')
        .replace('"paper": "DE0000"', '"paper": "DE4101"'),
    );
    const template = join(fixture, templatePath);
    await writeFile(
      template,
      (await read(template)).replace(
        '"difficulty":',
        '"contexts": ["industrial"], "difficulty":',
      ),
    );
    const { errors } = await validateContent(root);
    expect(errors).toEqual(
      expect.arrayContaining([
        contains('[Video.id] Unknown or unrelated YouTube resource'),
        contains('[0.paper] Resource paper must match its containing folder'),
        contains('[0.topic] Unknown topic in this paper'),
        contains('[contexts.0]'),
      ]),
    );
  });
});
