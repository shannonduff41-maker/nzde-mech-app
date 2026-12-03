import { posix } from 'node:path';

import { z } from 'zod';

import { readMdx } from './lesson.ts';
import { readJson } from './source.ts';
import { GoldenCases } from '../../engine/generators/accuracy.ts';
import {
  Books,
  Cards,
  CaseFile,
  Constants,
  ExamBlueprint,
  Glossary,
  MasteryConfig,
  Misconceptions,
  Module,
  Paper,
  PaperCode,
  Programme,
  QuestionTemplate,
  Resources,
  TemplateId,
} from '../schema/index.ts';

import type { Mdx } from './lesson.ts';
import type { Issue, Located, Source } from './source.ts';

const Seed = z.int().min(0).max(0xffff_ffff);
const Mock = z.strictObject({
  sections: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        items: z
          .array(z.strictObject({ template: TemplateId, seed: Seed }))
          .min(1),
      }),
    )
    .min(1),
});
const sharedSchemas = {
  'books.json': Books,
  'constants.json': Constants,
  'glossary.json': Glossary,
  'mastery.json': MasteryConfig,
  'misconceptions.json': Misconceptions,
  'programme.json': Programme,
  'id-migrations.json': z.record(z.string().min(1), z.string().min(1)),
};

export const pathFor = (source: Source, target: string) => {
  // Explicit content paths are root-relative. Other file references are sibling-relative.
  if (target.startsWith('content/'))
    return posix.normalize(target.slice('content/'.length));
  return posix.join(posix.dirname(source.path), target);
};

export function readCatalogue(
  sources: ReadonlyMap<string, Source>,
  sample: boolean,
  issue: Issue,
) {
  const prefix = sample ? '_sample/' : '';
  const local = new Map(
    [...sources].filter(([path]) => path.startsWith('_sample/') === sample),
  );
  function readShared<T>(
    file: keyof typeof sharedSchemas,
    schema: z.ZodType<T>,
  ): Located<T> | undefined {
    const source = local.get(`${prefix}_shared/${file}`);
    return source && readJson(source, schema, issue);
  }
  const papers = new Map<string, Located<Paper>>();
  const resources = new Map<string, Located<Resources>>();
  const modules = new Map<string, Located<Module>>();
  const templates = new Map<string, Located<QuestionTemplate>>();
  const blueprints = new Map<string, Located<ExamBlueprint>>();
  const cases = new Map<string, Located<CaseFile>>();
  const cards = new Map<string, Located<Cards>>();
  const mocks = new Map<string, Located<z.infer<typeof Mock>>>();
  const golden = new Map<string, Located<z.infer<typeof GoldenCases>>>();
  const lessons = new Map<string, Mdx & { data: NonNullable<Mdx['data']> }>();
  const mdx = new Map<string, Mdx>();
  const generatorFiles = new Map<Source, string>();
  function collect<T>(
    source: Source,
    schema: z.ZodType<T>,
    map: Map<string, Located<T>>,
    idOf: (data: T) => string,
    field: string[] = [],
  ) {
    const doc = readJson(source, schema, issue);
    if (!doc) return;
    const id = idOf(doc.data);
    const previous = map.get(id);
    if (previous)
      issue(
        source,
        field,
        `Duplicate ID "${id}" already declared in content/${previous.source.path}.`,
      );
    else map.set(id, doc);
  }

  for (const [path, source] of local) {
    const name = path.slice(prefix.length);
    if (
      name.startsWith('_shared/') &&
      Object.hasOwn(sharedSchemas, name.slice('_shared/'.length))
    )
      continue;
    if (sample && /^generators\/[^/]+\.ts$/u.test(name)) {
      generatorFiles.set(source, '');
      continue;
    }
    if (sample && /^generators\/[^/]+\.golden\.json$/u.test(name)) {
      collect(source, GoldenCases, golden, () => path);
      continue;
    }
    const [paper, ...parts] = name.split('/');
    if (!PaperCode.safeParse(paper).success || !paper) {
      if (/\.(?:json|mdx|tsx?)$/u.test(path))
        issue(source, [], 'Unknown content file or paper directory.');
      continue;
    }

    const file = parts.join('/');
    if (file === 'paper.json')
      collect(source, Paper, papers, (data) => data.code, ['code']);
    else if (/^modules\/[^/]+\/module\.json$/u.test(file))
      collect(source, Module, modules, (data) => data.id, ['id']);
    else if (/^modules\/[^/]+\/templates\/[^/]+\.json$/u.test(file))
      collect(source, QuestionTemplate, templates, (data) => data.id, ['id']);
    else if (/^modules\/[^/]+\/cards\.json$/u.test(file))
      collect(source, Cards, cards, () => path);
    else if (file === 'resources.json')
      collect(source, Resources, resources, () => paper);
    else if (file === 'exams/blueprint.json')
      collect(source, ExamBlueprint, blueprints, (data) => data.paper, [
        'paper',
      ]);
    else if (sample && /^exams\/blueprint-[a-z0-9-]+\.json$/u.test(file))
      collect(
        source,
        ExamBlueprint,
        blueprints,
        (data) => `${data.paper}/${file.slice(16, -5)}`,
        ['paper'],
      );
    else if (/^exams\/mock-[^/]+\.json$/u.test(file))
      collect(source, Mock, mocks, () => path);
    else if (/^studio\/cases\/[^/]+\.json$/u.test(file))
      collect(source, CaseFile, cases, (data) => `${paper}/${data.id}`, ['id']);
    else if (/^fixtures\/(?:[^/]+\/)*[^/]+\.golden\.json$/u.test(file))
      collect(source, GoldenCases, golden, () => path);
    else if (/^generators\/[^/]+\.golden\.json$/u.test(file))
      collect(source, GoldenCases, golden, () => path);
    else if (/^generators\/[^/]+\.ts$/u.test(file))
      generatorFiles.set(source, paper);
    else if (/^generators\/[^/]+\/[^/]+\.ts$/u.test(file))
      continue; // An imported generator helper is hashed but does not register a question.
    else if (/\.mdx$/u.test(file) && /^(?:exams|modules)\//u.test(file)) {
      const isLesson = /^modules\/[^/]+\/[^/]+\.mdx$/u.test(file);
      const doc = readMdx(source, issue, isLesson);
      if (!doc) continue;
      mdx.set(path, doc);
      if (doc.data) {
        const previous = lessons.get(doc.data.id);
        if (previous)
          issue(
            source,
            ['frontmatter', 'id'],
            `Duplicate lesson ID "${doc.data.id}" already declared in content/${previous.source.path}.`,
          );
        else lessons.set(doc.data.id, { ...doc, data: doc.data });
      }
    } else if (/\.(?:json|mdx|tsx?)$/u.test(file))
      issue(source, [], 'Unknown content file layout.');
  }

  return {
    sample,
    sources: local,
    papers,
    resources,
    modules,
    templates,
    blueprints,
    cases,
    cards,
    mocks,
    golden,
    lessons,
    mdx,
    generatorFiles,
    books: readShared('books.json', Books),
    constants: readShared('constants.json', Constants),
    glossary: readShared('glossary.json', Glossary),
    mastery: readShared('mastery.json', MasteryConfig),
    misconceptions: readShared('misconceptions.json', Misconceptions),
    programme: readShared('programme.json', Programme),
    migrations: readShared(
      'id-migrations.json',
      sharedSchemas['id-migrations.json'],
    ),
  };
}

export type Catalogue = ReturnType<typeof readCatalogue>;
export const paperFolder = (path: string) =>
  path.replace(/^_sample\//u, '').split('/')[0] ?? '';
