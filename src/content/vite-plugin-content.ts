import { basename, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { paperFolder, pathFor } from './pipeline/catalogue.ts';
import { validateContent, writeCoverage } from './pipeline/index.ts';
import { preparePractice } from './pipeline/practice.ts';
import { initialPracticeSeed } from './practice.ts';
import { PaperCode } from './schema/index.ts';
import { masteryConfig } from '../engine/mastery/config.ts';
import { gateGraph } from '../engine/mastery/gates.ts';

import type {
  ContentIndex,
  DashboardContent,
  MasteryContent,
  PaperContent,
  SharedContent,
} from './load.ts';
import type { Catalogue } from './pipeline/catalogue.ts';
import type { Located, Source } from './pipeline/source.ts';
import type { PracticePaper } from './practice.ts';
import type { MockGate } from '../engine/mastery/assessments.ts';
import type { Plugin } from 'vite';

const prefix = 'virtual:content/';
const index = `${prefix}index`;
const gates = `${prefix}gates`;
const dashboard = `${prefix}dashboard`;
const shared = `${prefix}shared`;
const example = `${prefix}example/`;
const practice = `${prefix}practice/`;
const examplePractice = `${example}practice/`;
const reader = `${prefix}reading/`;
const exampleReader = `${example}reading/`;
const generator = `${prefix}generators/`;
const exampleGenerator = `${example}generators/`;
const budget = 350_000;
const registryPath = fileURLToPath(
  new URL('../engine/generators/index.ts', import.meta.url),
);
const encode = (data: unknown) =>
  `JSON.parse(${JSON.stringify(JSON.stringify(data))})`;
const resolvedIndex = `\0${index}`;
const resolvedGates = `\0${gates}`;
const resolvedShared = `\0${shared}`;
const exampleShared = `${example}shared`;

const lessonUrl = (id: string) => {
  const [paper, module, lesson] = id.split('.');
  return `/p/${paper ?? ''}/m/${module ?? ''}/l/${lesson ?? ''}`;
};

function linkTargets(catalogue: Catalogue) {
  return new Map([
    ...[...catalogue.lessons.values()].map(
      ({ source, data }) =>
        [source.path, lessonUrl(data.id)] satisfies [string, string],
    ),
    ...[...catalogue.blueprints.values()].map(
      ({ source, data }) =>
        [
          pathFor(source, data.formulaSheet),
          `/formulas/${data.paper}`,
        ] satisfies [string, string],
    ),
  ]);
}

function inPaper<T extends { source: Source }>(
  values: Iterable<T>,
  code: string,
): T[] {
  return [...values].filter(({ source }) => paperFolder(source.path) === code);
}

function records<T>(values: Iterable<Located<T>>, code: string): T[] {
  return inPaper(values, code).map(({ data }) => data);
}

/** Validate the content used by Vite and expose an eager index with static lazy import targets. */
export function contentPlugin(): Plugin {
  let root: string;
  let reports: string;
  let production: boolean;
  let pending: ReturnType<typeof validateContent> | undefined;
  const load = () => (pending ??= validateContent(root));
  return {
    name: 'diploma-mech-content',
    configResolved(config) {
      root = resolve(config.root, 'content');
      reports = resolve(config.root, 'reports');
      production = config.command === 'build';
    },
    configureServer(server) {
      server.watcher.add(root);
      const onChange = (file: string) => {
        if (!file.startsWith(root + sep)) return;
        pending = undefined;
        for (const [id, module] of server.moduleGraph.idToModuleMap) {
          if (id.startsWith(`\0${prefix}`))
            server.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher
        .on('add', onChange)
        .on('change', onChange)
        .on('unlink', onChange);
    },
    async buildStart() {
      if (!production) return;
      this.addWatchFile(root);
      const { files, errors } = await load();
      for (const path of files) this.addWatchFile(resolve(root, path));
      if (errors.length) this.error(errors.join('\n'));
    },
    watchChange() {
      pending = undefined;
    },
    resolveId(id) {
      if (
        [
          practice,
          examplePractice,
          reader,
          exampleReader,
          generator,
          exampleGenerator,
        ].some(
          (base) =>
            id.startsWith(base) &&
            PaperCode.safeParse(id.slice(base.length)).success,
        )
      )
        return `\0${id}`;
      if (
        id === index ||
        id === gates ||
        id === dashboard ||
        id === shared ||
        id === exampleShared ||
        (id.startsWith(example) &&
          PaperCode.safeParse(id.slice(example.length)).success) ||
        (id.startsWith(prefix) &&
          PaperCode.safeParse(id.slice(prefix.length)).success)
      )
        return `\0${id}`;
      return undefined;
    },
    async load(id) {
      if (!id.startsWith(`\0${prefix}`)) return undefined;
      const {
        catalogue,
        sample,
        generators,
        sampleGenerators,
        workedExamples,
        contentVersion,
        coverage,
        errors,
      } = await load();
      if (errors.length) this.error(errors.join('\n'));
      const isExample = id.startsWith(`\0${example}`);
      const c = isExample ? sample : catalogue;
      if (id === `\0${dashboard}`) {
        const templates = [...c.templates.values()].map(({ data }) => data);
        const modules = [...c.modules.values()].map(({ data }) => {
          const { id, title, lessons } = data;
          const mapped = new Set(lessons.flatMap(({ templates }) => templates));
          return [
            id,
            {
              title,
              lessons: lessons.map(({ id, title }) => ({ id, title })),
              quick: templates
                .filter(
                  ({ id: template, quick }) =>
                    quick &&
                    (template.startsWith(`${id}.t.`) || mapped.has(template)),
                )
                .map(({ id, contexts }) => ({ id, contexts })),
            },
          ] satisfies [string, DashboardContent['modules'][string]];
        });
        const data: DashboardContent = {
          modules: Object.fromEntries(modules),
          misconceptions: {
            ...sample.misconceptions?.data,
            ...c.misconceptions?.data,
          },
        };
        return `export const dashboardContent = ${encode(data)};`;
      }
      if (id === resolvedShared || id === `\0${exampleShared}`) {
        const data: SharedContent = {
          books: c.books?.data ?? {},
          constants: c.constants?.data ?? { values: {}, tables: {} },
          glossary: c.glossary?.data ?? {},
          mastery: c.mastery?.data ?? null,
          misconceptions: c.misconceptions?.data ?? {},
          idMigrations: c.migrations?.data ?? {},
        };
        return `export const shared = ${encode(data)};`;
      }
      if (id === resolvedGates) {
        const gateModules = (catalogue: typeof c) => {
          const checkpoints = new Map<string, string[]>();
          for (const paper of coverage) {
            if (paper.sample !== catalogue.sample) continue;
            for (const outcome of paper.outcomes) {
              for (const id of outcome.checkpoints) {
                const mapped = checkpoints.get(id);
                if (mapped) mapped.push(outcome.id);
                else checkpoints.set(id, [outcome.id]);
              }
            }
          }
          return [...catalogue.modules.values()].map(({ data }) => {
            const { id, title, skills, outcomes, prerequisites, lessons } =
              data;
            return {
              id,
              title,
              skills,
              outcomes,
              prerequisites,
              checkpointOutcomes: checkpoints.get(id) ?? [],
              lessons: lessons.map(({ id, skills }) => ({ id, skills })),
            };
          });
        };
        const mockGates = [c, sample].flatMap((catalogue) =>
          [...catalogue.blueprints]
            .filter(([code]) => !code.includes('/'))
            .map(([code, { data }]): [string, MockGate] => [
              code,
              {
                totalMarks: data.totalMarks,
                chooseN: data.rules.chooseN ?? 0,
                ...(data.rules.choiceGroups && {
                  choiceGroups: data.rules.choiceGroups,
                }),
                sections: data.sections.map(({ id, marks, compulsory }) => ({
                  id,
                  marks,
                  compulsory,
                })),
                fixedMocks: inPaper(catalogue.mocks.values(), code).map(
                  ({ source }) => basename(source.path, '.json'),
                ),
              },
            ]),
        );
        const metadata: MasteryContent = {
          mastery: c.mastery?.data ?? masteryConfig,
          exampleMastery: sample.mastery?.data ?? masteryConfig,
          gateModules: gateModules(c),
          exampleGateModules: gateModules(sample),
          examplePapers: [...sample.papers.values()].map(({ data }) => data),
          mockGates: Object.fromEntries(mockGates),
          studioGates: Object.fromEntries(
            [...c.papers.values()].flatMap(({ data }) =>
              data.studio
                ? [
                    [
                      data.code,
                      {
                        rehearsal: data.studio.rehearsal,
                        cases: records(c.cases.values(), data.code).map(
                          ({ id, artefacts }) => ({
                            id,
                            artefacts: artefacts.map(({ id }) => id),
                          }),
                        ),
                      },
                    ],
                  ]
                : [],
            ),
          ),
          selfMarkedTemplates: [...c.templates.values()].flatMap(({ data }) =>
            c.papers.get(data.id.split('.')[0] ?? '')?.data.studio &&
            data.steps.some(({ answer }) => answer.type === 'self-marked')
              ? [data.id]
              : [],
          ),
        };
        return `export const gateContent = ${encode(metadata)};`;
      }
      if (id === resolvedIndex) {
        const gateIndex = (catalogue: typeof c) => [
          ...gateGraph({
            papers: [...catalogue.papers.values()].map(({ data }) => data),
            modules: [...catalogue.modules.values()].map(({ data }) => data),
            creditRequirements: catalogue.programme?.data.papers ?? [],
          }).gated,
        ];
        const data: ContentIndex = {
          contentVersion,
          programme: c.programme?.data ?? null,
          gatedStudyNodes: [...gateIndex(c), ...gateIndex(sample)],
          examPapers: [...c.blueprints.keys()],
          papers: [...c.papers.values()]
            .map(({ data }) => data)
            .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code)),
        };
        const loaders = (
          codes: Iterable<string>,
          base: string,
          name = 'paperContent',
        ) =>
          [...codes]
            .map(
              (code) =>
                `${JSON.stringify(code)}: () => import(${JSON.stringify(base + code)}).then(module => module.${name})`,
            )
            .join(', ');
        return `export const contentIndex = ${encode(data)};
const loaders = new Map(Object.entries({ ${loaders(c.papers.keys(), prefix)} }));
const examples = new Map(Object.entries({ ${loaders(sample.papers.keys(), example)} }));
const readers = new Map(Object.entries({ ${[loaders(sample.papers.keys(), exampleReader, 'lessonPaper'), loaders(c.papers.keys(), reader, 'lessonPaper')].filter(Boolean).join(', ')} }));
export async function loadLessonPaper(code) { return readers.get(code)?.(); }
const practicePapers = new Map(Object.entries({ ${[loaders(sample.papers.keys(), examplePractice, 'practicePaper'), loaders(c.papers.keys(), practice, 'practicePaper')].filter(Boolean).join(', ')} }));
export async function loadPracticePaper(code) { return practicePapers.get(code)?.(); }
export async function loadPaper(code) { return loaders.get(code)?.(); }
export async function loadExamplePaper(code) { return examples.get(code)?.(); }`;
      }

      const readerBase = isExample ? exampleReader : reader;
      const isReader = id.startsWith(`\0${readerBase}`);
      const practiceBase = isExample ? examplePractice : practice;
      const generatorBase = isExample ? exampleGenerator : generator;
      const isPractice = id.startsWith(`\0${practiceBase}`);
      const isGenerator = id.startsWith(`\0${generatorBase}`);
      const base = isReader
        ? readerBase
        : isGenerator
          ? generatorBase
          : isPractice
            ? practiceBase
            : isExample
              ? example
              : prefix;
      const code = id.slice(base.length + 1);
      const paper = c.papers.get(code)?.data;
      if (!paper) this.error(`Unknown content paper "${code}".`);
      const modules = paper.modules.flatMap(
        (id) => c.modules.get(id)?.data ?? [],
      );
      const generatorEntries = (isExample ? sampleGenerators : generators).get(
        code,
      );
      if (isGenerator) {
        const imports = [...(generatorEntries?.values() ?? [])].map(
          ({ source }, i) =>
            `import { generator as generator${String(i)} } from ${JSON.stringify(resolve(root, source.path))};`,
        );
        const registrations = imports
          .map((_, i) => `generator${String(i)}`)
          .join(', ');
        return `import { createGeneratorRegistry } from ${JSON.stringify(registryPath)};
${imports.join('\n')}
export const generators = createGeneratorRegistry([${registrations}]);`;
      }
      const targets = linkTargets(c);
      const bookLessons = inPaper(c.lessons.values(), code);
      const sharedModule = JSON.stringify(isExample ? exampleShared : shared);
      if (isReader) {
        const lessons = bookLessons.map(({ data, source, references }) => {
          const examples = workedExamples.get(source.path) ?? {};
          const links = Object.fromEntries(
            references.flatMap(({ kind, value }) => {
              if (kind !== 'link' || /^(?:[a-z]+:|\/\/|#)/iu.test(value))
                return [];
              const url = new URL(
                value,
                `https://content.invalid/${source.path}`,
              );
              const target = targets.get(
                decodeURIComponent(url.pathname.slice(1)),
              );
              return target ? [[value, target + url.hash]] : [];
            }),
          );
          return `${JSON.stringify(data.id)}: { ...${encode({ frontmatter: data, examples, links })}, load: () => import(${JSON.stringify(resolve(root, source.path))}) }`;
        });
        const referencedBooks = new Set(
          bookLessons.flatMap(({ citations }) =>
            citations.map(({ book }) => book),
          ),
        );
        const referenced = (kind: 'glossary' | 'misconception') =>
          new Set(
            bookLessons.flatMap(({ references }) =>
              references
                .filter((entry) => entry.kind === kind)
                .map(({ value }) => value),
            ),
          );
        function select<T>(
          records: Record<string, T> | undefined,
          keys: Set<string>,
        ) {
          return Object.fromEntries(
            Object.entries(records ?? {}).filter(([key]) => keys.has(key)),
          );
        }
        const payload = {
          paper: { code },
          modules: modules.map(({ lessons }) => ({
            lessons: lessons.map(({ id, title }) => ({ id, title })),
          })),
          resources: c.resources.get(code)?.data ?? [],
          shared: {
            books: select(c.books?.data, referencedBooks),
            glossary: select(c.glossary?.data, referenced('glossary')),
            misconceptions: select(
              c.misconceptions?.data,
              referenced('misconception'),
            ),
          },
        };
        return `export const lessonPaper = { ...${encode(payload)}, lessons: { ${lessons.join(', ')} } };`;
      }
      const templates = records(c.templates.values(), code);
      if (isPractice) {
        const context = {
          contentVersion,
          constants: c.constants?.data ?? { values: {}, tables: {} },
          misconceptions: c.misconceptions?.data ?? {},
        };
        const payload: Omit<PracticePaper, 'load'> = {
          paper: { code, title: paper.title },
          modules,
          cards: records(c.cards.values(), code).flat(),
          templates: templates.map(
            ({
              id,
              title,
              difficulty,
              skills,
              calculator,
              printPrompt,
              contexts,
              quick,
              steps,
            }) => ({
              id,
              title,
              difficulty,
              skills,
              calculator,
              printPrompt,
              contexts,
              quick,
              steps: steps.map(({ id, marks, answer }) => ({
                id,
                marks,
                answer,
              })),
            }),
          ),
          presentations: Object.fromEntries(
            templates.map((template) => [
              template.id,
              preparePractice(
                {
                  ...template,
                  context: {
                    ...context,
                    generator: generatorEntries?.get(template.generator ?? '')
                      ?.data,
                  },
                },
                initialPracticeSeed,
              ),
            ]),
          ),
        };
        return `export const practicePaper = {
          ...${encode(payload)},
          load: () => import(${JSON.stringify((isExample ? example : prefix) + code)}).then(module => module.paperContent)
        };`;
      }
      const blueprint = c.blueprints.get(code);
      const payload: Omit<
        PaperContent,
        | 'resources'
        | 'loadGenerators'
        | 'shared'
        | 'lessons'
        | 'loadFormulaSheet'
      > = {
        paper,
        modules,
        templates,
        cards: records(c.cards.values(), code).flat(),
        blueprint: blueprint?.data ?? null,
        formulaSheet: blueprint
          ? (c.mdx.get(pathFor(blueprint.source, blueprint.data.formulaSheet))
              ?.source.text ?? null)
          : null,
        mocks: Object.fromEntries(
          inPaper(c.mocks.values(), code).map(({ source, data }) => [
            basename(source.path, '.json'),
            data,
          ]),
        ),
        cases: records(c.cases.values(), code),
      };
      const mdx = Object.fromEntries(
        bookLessons.map(({ data, source }) => [data.id, source.text]),
      );
      const loadFormulaSheet = blueprint
        ? `() => import(${JSON.stringify(resolve(root, pathFor(blueprint.source, blueprint.data.formulaSheet)))})`
        : 'null';
      const exampleBlueprints = [...c.blueprints]
        .flatMap(([id, { source, data }]) => {
          if (!id.startsWith(`${code}/`)) return [];
          const sheet = resolve(root, pathFor(source, data.formulaSheet));
          return [
            `${JSON.stringify(id.slice(code.length + 1))}: { blueprint: ${encode(data)}, loadFormulaSheet: () => import(${JSON.stringify(sheet)}) }`,
          ];
        })
        .join(',');
      const loadGenerators = generatorEntries?.size
        ? `() => import(${JSON.stringify(generatorBase + code)}).then(module => module.generators)`
        : `() => import(${JSON.stringify(registryPath)}).then(module => module.createGeneratorRegistry([]))`;
      return `import { lessonPaper } from ${JSON.stringify(readerBase + code)};
import { shared } from ${sharedModule};
const payload = ${encode(payload)};
const mdx = ${encode(mdx)};
const lessons = Object.fromEntries(Object.entries(lessonPaper.lessons).map(([id, lesson]) => [id, { ...lesson, mdx: mdx[id] }]));
const context = { contentVersion: ${JSON.stringify(contentVersion)}, constants: shared.constants, misconceptions: shared.misconceptions };
const templates = payload.templates.map(template => ({ ...template, context }));
export const paperContent = {
  ...lessonPaper, ...payload, templates, lessons, shared,
  loadGenerators: ${loadGenerators}, loadFormulaSheet: ${loadFormulaSheet}, exampleBlueprints: { ${exampleBlueprints} }
};`;
    },
    async generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (
          file.type !== 'chunk' ||
          !file.facadeModuleId?.startsWith(`\0${prefix}`) ||
          file.facadeModuleId === resolvedIndex ||
          file.facadeModuleId === resolvedShared
        )
          continue;
        const bytes = gzipSync(file.code).length;
        if (bytes > budget)
          this.error(
            `Content chunk ${file.fileName} is ${String(bytes)} B gzip. Budget is ${String(budget)} B.`,
          );
      }
      const { coverage } = await load();
      await writeCoverage(reports, coverage, false);
    },
  };
}
