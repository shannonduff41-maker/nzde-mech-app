import { posix } from 'node:path';

import { paperFolder, pathFor } from './catalogue.ts';
import { assembleExam } from '../../engine/exams/assembly.ts';
import { gateGraph, prerequisiteProblem } from '../../engine/mastery/gates.ts';
import { parseQuantity } from '../../units/index.ts';

import type { Catalogue } from './catalogue.ts';
import type { LoadedGenerators } from './generators.ts';
import type { Field, Issue, Source } from './source.ts';

function matches<T>(a: readonly T[], b: readonly T[]): boolean {
  return (
    a.length === b.length &&
    new Set(a).size === a.length &&
    a.every((value) => b.includes(value))
  );
}

/** Resolve authored references within one catalogue and collect extra worked-example seeds. */
export function checkReferences(
  c: Catalogue,
  generators: LoadedGenerators,
  issue: Issue,
) {
  const { papers, modules, templates, lessons, blueprints, cards } = c;
  const outcomes = new Set<string>();
  const skills = new Set<string>();
  const seedMap = new Map<string, Set<number>>();
  for (const { data } of papers.values()) {
    for (const outcome of data.outcomes) {
      outcomes.add(outcome.id);
      for (const skill of outcome.skills) skills.add(skill.id);
    }
  }

  function ref(
    source: Source,
    field: Field,
    kind: string,
    id: string,
    exists: boolean,
    line?: number,
  ) {
    if (!exists) issue(source, field, `Unknown ${kind} "${id}".`, line);
  }

  function refs(
    source: Source,
    field: Field,
    kind: string,
    ids: string[],
    registry: { has: (id: string) => boolean },
  ) {
    ids.forEach((id, i) => {
      ref(source, [...field, i], kind, id, registry.has(id));
    });
  }

  function owned(source: Source, field: Field, id: string) {
    const paper = paperFolder(source.path);
    if (id.split('.')[0] !== paper)
      issue(
        source,
        field,
        `"${id}" must belong to paper directory "${paper}".`,
      );
  }

  function mapped(
    source: Source,
    field: Field,
    outcomeIds: string[],
    skillIds: string[],
  ) {
    refs(source, [...field, 'outcomes'], 'outcome', outcomeIds, outcomes);
    refs(source, [...field, 'skills'], 'skill', skillIds, skills);
    outcomeIds.forEach((id, i) => {
      owned(source, [...field, 'outcomes', i], id);
    });
  }

  function book(source: Source, field: Field, id: string, line?: number) {
    ref(
      source,
      field,
      'book',
      id,
      Object.hasOwn(c.books?.data ?? {}, id),
      line,
    );
  }

  function misconception(
    source: Source,
    field: Field,
    id: string,
    line?: number,
  ) {
    const entry = c.misconceptions?.data[id];
    if (!entry || !Object.hasOwn(c.misconceptions?.data ?? {}, id)) {
      ref(source, field, 'misconception', id, false, line);
      return;
    }
    ref(
      source,
      field,
      'lesson',
      entry.fixLesson,
      lessons.has(entry.fixLesson),
      line,
    );
  }

  for (const { source, data } of papers.values()) {
    owned(source, ['code'], data.code);
    refs(
      source,
      ['prerequisites'],
      'prerequisite paper',
      data.prerequisites,
      papers,
    );
    refs(source, ['modules'], 'module', data.modules, modules);
    data.books.forEach((id, i) => {
      book(source, ['books', i], id);
    });
    if (
      c.programme &&
      !c.programme.data.papers.some(({ code }) => code === data.code)
    ) {
      issue(
        source,
        ['code'],
        `Paper "${data.code}" is missing from the programme.`,
      );
    }
  }
  c.programme?.data.papers.forEach(({ code, order, prerequisites }, i) => {
    const source = c.programme?.source;
    if (!source) return;
    const paper = papers.get(code)?.data;
    const field = ['papers', i];
    ref(source, [...field, 'code'], 'paper', code, paper !== undefined);
    refs(
      source,
      [...field, 'prerequisites'],
      'prerequisite paper',
      prerequisites,
      papers,
    );
    if (
      paper &&
      (paper.order !== order || !matches(paper.prerequisites, prerequisites))
    ) {
      issue(
        source,
        field,
        `Order and prerequisites must match paper "${code}".`,
      );
    }
  });
  const problem = prerequisiteProblem(
    gateGraph({
      papers: [...papers.values()].map(({ data }) => data),
      modules: [...modules.values()].map(({ data }) => data),
      creditRequirements: c.programme?.data.papers ?? [],
    }),
  );
  if (problem?.id) {
    const source = (modules.get(problem.id) ?? papers.get(problem.id))?.source;
    if (source) issue(source, ['prerequisites'], problem.message);
  }

  const modulePaths = new Map(
    [...modules.values()].map((module) => [
      posix.dirname(module.source.path),
      module,
    ]),
  );
  const cardIds = new Set<string>();
  for (const { source, data } of modules.values()) {
    const code = paperFolder(source.path);
    owned(source, ['id'], data.id);
    ref(source, ['id'], 'paper', code, papers.has(code));
    if (papers.has(code) && !papers.get(code)?.data.modules.includes(data.id)) {
      issue(
        source,
        ['id'],
        `Module "${data.id}" is missing from ${code}'s module list.`,
      );
    }
    mapped(source, [], data.outcomes, data.skills);
    refs(
      source,
      ['prerequisites'],
      'prerequisite module',
      data.prerequisites,
      modules,
    );
    for (const [
      i,
      { id, file, title, minutes, skills: taught, templates: practice },
    ] of data.lessons.entries()) {
      const field = ['lessons', i];
      const lesson = lessons.get(id);
      ref(source, [...field, 'id'], 'lesson', id, lesson !== undefined);
      const path = pathFor(source, file);
      if (
        !lesson ||
        path !== lesson.source.path ||
        posix.dirname(path) !== posix.dirname(source.path)
      ) {
        issue(
          source,
          [...field, 'file'],
          `Expected the MDX file for "${id}" in this module, found "${file}".`,
        );
      } else if (
        title !== lesson.data.title ||
        minutes !== lesson.data.minutes ||
        !matches(taught, lesson.data.skills)
      ) {
        issue(
          lesson.source,
          ['frontmatter'],
          `Title, minutes and skills must match the module entry for "${id}".`,
        );
      }
      refs(source, [...field, 'skills'], 'skill', taught, skills);
      refs(
        source,
        [...field, 'templates'],
        'practice template',
        practice,
        templates,
      );
      practice.forEach((templateId, j) => {
        owned(source, [...field, 'templates', j], templateId);
      });
    }
    data.skills.forEach((skill, i) => {
      if (
        !data.lessons.some(({ id }) =>
          lessons.get(id)?.data.skills.includes(skill),
        )
      ) {
        issue(
          source,
          ['skills', i],
          `Module skill "${skill}" is not taught by any lesson.`,
        );
      }
    });
    for (const [i, item] of data.checkpoint.items.entries()) {
      const field = ['checkpoint', 'items', i, 'template'];
      const template = templates.get(item.template);
      ref(
        source,
        field,
        'checkpoint template',
        item.template,
        template !== undefined,
      );
      owned(source, field, item.template);
      if (
        template &&
        !template.data.skills.some((skill) => data.skills.includes(skill))
      ) {
        issue(
          source,
          field,
          `Checkpoint template "${item.template}" does not assess a skill in "${data.id}".`,
        );
      }
    }
  }

  for (const { source, data } of templates.values()) {
    const module = modulePaths.get(posix.dirname(posix.dirname(source.path)));
    if (!module || !data.id.startsWith(`${module.data.id}.t.`))
      issue(
        source,
        ['id'],
        'Template ID must belong to its containing module.',
      );
    mapped(source, [], data.outcomes, data.skills);
    data.cite.forEach(({ book: id }, i) => {
      book(source, ['cite', i, 'book'], id);
    });
    ref(
      source,
      ['goldenCases'],
      'golden fixture',
      data.goldenCases,
      c.golden.has(pathFor(source, data.goldenCases)),
    );
    if (data.generator)
      ref(
        source,
        ['generator'],
        'generator',
        data.generator,
        generators.get(paperFolder(source.path))?.has(data.generator) ?? false,
      );
    if (data.examStyle) {
      const blueprint = blueprints.get(paperFolder(source.path));
      if (
        blueprint ||
        papers.get(paperFolder(source.path))?.data.status === 'complete'
      ) {
        ref(
          source,
          ['examStyle', 'section'],
          'exam section',
          data.examStyle.section,
          blueprint?.data.sections.some(
            ({ id, title }) =>
              id === data.examStyle?.section ||
              title === data.examStyle?.section,
          ) ?? false,
        );
      }
    }
    data.steps.forEach(({ answer, misconceptions }, i) => {
      const field = ['steps', i];
      misconceptions.forEach(({ id }, j) => {
        misconception(source, [...field, 'misconceptions', j, 'id'], id);
      });
      if (
        (answer.type === 'blank' || answer.type === 'match') &&
        answer.mistake
      )
        misconception(
          source,
          [...field, 'answer', 'mistake', 'id'],
          answer.mistake.id,
        );
      if (answer.type === 'choice') {
        answer.options.forEach(({ misconception: id }, j) => {
          if (id)
            misconception(
              source,
              [...field, 'answer', 'options', j, 'misconception'],
              id,
            );
          if (id && answer.correct.includes(answer.options[j]?.id ?? '')) {
            issue(
              source,
              [...field, 'answer', 'options', j, 'misconception'],
              'A correct choice cannot be tagged as a misconception.',
            );
          }
        });
      }
      if (answer.type === 'grid-sketch') {
        ref(
          source,
          [...field, 'answer', 'generator'],
          'generator',
          answer.generator,
          generators.get(paperFolder(source.path))?.has(answer.generator) ??
            false,
        );
      }
    });
  }

  for (const { source, data } of cards.values()) {
    const module = modulePaths.get(posix.dirname(source.path));
    data.forEach((card, i) => {
      if (!module || !card.id.startsWith(`${module.data.id}.c.`))
        issue(
          source,
          [i, 'id'],
          'Card ID must belong to its containing module.',
        );
      if (cardIds.has(card.id))
        issue(source, [i, 'id'], `Duplicate card ID "${card.id}".`);
      cardIds.add(card.id);
      ref(
        source,
        [i, 'lesson'],
        'lesson',
        card.lesson,
        lessons.has(card.lesson),
      );
      if (card.kind === 'template') {
        ref(
          source,
          [i, 'template'],
          'template',
          card.template,
          templates.has(card.template),
        );
        owned(source, [i, 'template'], card.template);
      }
    });
  }

  for (const { source, data } of blueprints.values()) {
    try {
      assembleExam(data, 0);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      issue(source, ['sections'], error.message);
    }
    owned(source, ['paper'], data.paper);
    ref(source, ['paper'], 'paper', data.paper, papers.has(data.paper));
    const sheet = c.mdx.get(pathFor(source, data.formulaSheet));
    ref(
      source,
      ['formulaSheet'],
      'formula sheet',
      data.formulaSheet,
      !!sheet && paperFolder(sheet.source.path) === data.paper && !sheet.data,
    );
    data.sections.forEach(({ outcomes: mappedOutcomes, parts }, i) => {
      const field = ['sections', i];
      refs(source, [...field, 'outcomes'], 'outcome', mappedOutcomes, outcomes);
      mappedOutcomes.forEach((id, j) => {
        owned(source, [...field, 'outcomes', j], id);
      });
      parts.forEach(({ pool, marks }, j) => {
        const path = [...field, 'parts', j, 'pool'];
        refs(source, path, 'exam template', pool, templates);
        if (new Set(pool).size !== pool.length)
          issue(source, path, 'The exam pool must contain distinct templates.');
        pool.forEach((id, k) => {
          owned(source, [...path, k], id);
          const template = templates.get(id);
          if (
            template &&
            !c.sample &&
            marks > 0 &&
            (template.data.steps.reduce((sum, step) => sum + step.marks, 0) !==
              marks ||
              template.data.steps.some(
                (step) => !Number.isInteger(step.marks * 2),
              ))
          )
            issue(
              source,
              [...path, k],
              `Exam template "${id}" must total the part's ${String(marks)} marks in half-mark increments.`,
            );
          if (
            template &&
            marks > 0 &&
            !template.data.outcomes.some((outcome) =>
              mappedOutcomes.includes(outcome),
            )
          ) {
            issue(
              source,
              [...path, k],
              `Exam template "${id}" does not assess an outcome listed for this section.`,
            );
          }
        });
      });
    });
  }
  const addSeed = (id: string, seed: number) => {
    const seeds = seedMap.get(id) ?? new Set<number>();
    seeds.add(seed);
    seedMap.set(id, seeds);
  };
  for (const { source, data } of c.mocks.values()) {
    const blueprint = blueprints.get(paperFolder(source.path));
    if (blueprint) {
      try {
        assembleExam(blueprint.data, 0, data);
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        issue(source, ['sections'], error.message);
      }
    }
    data.sections.forEach(({ id, items }, i) => {
      const section = blueprint?.data.sections.find(
        (section) => section.id === id,
      );
      ref(
        source,
        ['sections', i, 'id'],
        'mock exam section',
        id,
        section !== undefined,
      );
      items.forEach(({ template, seed }, j) => {
        const field = ['sections', i, 'items', j, 'template'];
        ref(source, field, 'mock template', template, templates.has(template));
        if (
          section &&
          !section.parts.some(({ pool }) => pool.includes(template))
        )
          issue(
            source,
            field,
            `"${template}" is not in section "${id}"'s pools.`,
          );
        addSeed(template, seed);
      });
    });
  }
  for (const { source, data } of c.cases.values()) {
    const paper = paperFolder(source.path);
    ref(source, ['id'], 'paper', paper, papers.has(paper));
    const ids = new Set<string>();
    data.artefacts.forEach(({ id, outcomes, skills }, i) => {
      const field = ['artefacts', i];
      if (ids.has(id))
        issue(
          source,
          [...field, 'id'],
          `Duplicate studio artefact ID "${id}".`,
        );
      ids.add(id);
      mapped(source, field, outcomes, skills);
      skills.forEach((skill, j) => {
        if (!outcomes.includes(skill.slice(0, skill.lastIndexOf('.'))))
          issue(
            source,
            [...field, 'skills', j],
            `Skill "${skill}" must belong to a listed outcome.`,
          );
      });
    });
  }
  if (c.misconceptions) {
    const { source, data } = c.misconceptions;
    for (const [id, { fixLesson }] of Object.entries(data)) {
      const moduleId = fixLesson.slice(0, fixLesson.lastIndexOf('.'));
      const paperCode = moduleId.slice(0, moduleId.indexOf('.'));
      // An unused seed can reserve a lesson ID until its module is authored.
      const pendingModule =
        papers.get(paperCode)?.data.status === 'in-development' &&
        !modules.has(moduleId);
      if (!pendingModule) {
        ref(
          source,
          [id, 'fixLesson'],
          'lesson',
          fixLesson,
          lessons.has(fixLesson),
        );
      }
    }
  }
  if (c.glossary) {
    const { source, data } = c.glossary;
    for (const [id, { cite }] of Object.entries(data))
      cite?.forEach(({ book: key }, i) => {
        book(source, [id, 'cite', i, 'book'], key);
      });
  }
  if (c.migrations) {
    const { source, data } = c.migrations;
    for (const [from, to] of Object.entries(data)) {
      const targets = new Set([from]);
      let target = to;
      while (Object.hasOwn(data, target) && !targets.has(target)) {
        targets.add(target);
        target = data[target] ?? target;
      }
      if (targets.has(target))
        issue(source, [from], `ID migration cycle through "${target}".`);
      else
        ref(
          source,
          [from],
          'ID migration target',
          target,
          [papers, modules, lessons, outcomes, skills, templates, cardIds].some(
            (registry) => registry.has(target),
          ),
        );
    }
  }

  for (const [paper, { source, data }] of c.resources) {
    ref(source, [], 'paper', paper, papers.has(paper));
    data.forEach((entry, index) => {
      if (entry.paper !== paper)
        issue(
          source,
          [index, 'paper'],
          'Resource paper must match its containing folder.',
        );
      const topic = entry.topic;
      ref(
        source,
        [index, 'topic'],
        'topic in this paper',
        topic,
        topic.startsWith(`${paper}.`) &&
          (skills.has(topic) || outcomes.has(topic)),
      );
    });
  }

  for (const { source, data, references, citations } of c.mdx.values()) {
    const videos = references.filter(({ kind }) => kind === 'video');
    if (videos.length > 2)
      issue(
        source,
        ['Video'],
        'Use at most two optional videos per lesson.',
        videos[2]?.line,
      );
    if (data) {
      const module = modulePaths.get(posix.dirname(source.path));
      if (!module?.data.lessons.some(({ id }) => id === data.id))
        issue(
          source,
          ['frontmatter', 'id'],
          `Lesson "${data.id}" is missing from its containing module's lesson list.`,
        );
      refs(source, ['frontmatter', 'skills'], 'skill', data.skills, skills);
    }
    for (const { book: id, line } of citations)
      book(source, ['Cite', 'book'], id, line);
    for (const { kind, value, line, seed, count } of references) {
      switch (kind) {
        case 'video': {
          const entry = c.resources
            .get(paperFolder(source.path))
            ?.data.find(({ id }) => id === value);
          const aligned =
            entry &&
            data?.skills.some(
              (skill) =>
                skill === entry.topic || skill.startsWith(`${entry.topic}.`),
            );
          if (entry?.type !== 'youtube' || !aligned)
            issue(
              source,
              ['Video', 'id'],
              `Unknown or unrelated YouTube resource "${value}" for this lesson.`,
              line,
            );
          break;
        }
        case 'template':
          ref(
            source,
            ['template'],
            'template',
            value,
            templates.has(value),
            line,
          );
          if (value.split('.')[0] !== paperFolder(source.path))
            issue(
              source,
              ['template'],
              'A lesson must use a template from its own paper.',
              line,
            );
          if (
            count !== undefined &&
            templates
              .get(value)
              ?.data.steps.some(
                ({ answer }) =>
                  answer.type === 'hotspot' || answer.type === 'grid-sketch',
              )
          )
            issue(
              source,
              ['Check', 'template'],
              'Use a practice session for hotspot or grid-sketch questions.',
              line,
            );
          if (
            count !== undefined &&
            templates
              .get(value)
              ?.data.steps.some(
                ({ answer }) => answer.type === 'self-marked' && answer.writing,
              )
          )
            issue(
              source,
              ['Check', 'template'],
              'Open writing drills in a practice session.',
              line,
            );
          if (seed !== undefined)
            for (let i = 0; i < (count ?? 1); i++)
              addSeed(value, (seed + i) >>> 0);
          break;
        case 'misconception':
          misconception(source, ['Mistake', 'id'], value, line);
          break;
        case 'glossary':
          ref(
            source,
            ['Glossary', 'term'],
            'glossary term',
            value,
            Object.hasOwn(c.glossary?.data ?? {}, value),
            line,
          );
          break;
        case 'link':
          checkLink(c, source, value, line, issue);
          break;
        case 'prose':
          checkProse(c, source, value, line, issue);
          break;
      }
    }
  }
  return seedMap;
}

function checkLink(
  c: Catalogue,
  source: Source,
  href: string,
  line: number,
  issue: Issue,
) {
  try {
    const base = new URL(`https://content.invalid/${source.path}`);
    const url = new URL(href, base);
    if (/^(?:https?:|mailto:)/iu.test(href) || href.startsWith('//')) return;
    if (url.protocol !== 'https:')
      throw new Error('Unsupported link protocol.');
    let path = decodeURIComponent(url.pathname.slice(1));
    if (path.startsWith('content/')) path = path.slice('content/'.length);
    if (href.startsWith('/practice/')) {
      const scope = path.slice('practice/'.length);
      const template = url.searchParams.get('template');
      const lesson = c.lessons.get(scope);
      const belongs = [...c.modules.values()].some(({ data }) =>
        data.lessons.some(
          ({ id, templates }) =>
            id === scope && (!template || templates.includes(template)),
        ),
      );
      if (lesson && belongs && !url.hash) return;
      throw new Error(
        'Practice link needs a lesson and an optional template from that lesson.',
      );
    }
    if (href.startsWith('/p/')) {
      const [, studioPaper, tool] =
        /^p\/([^/]+)\/(studio|rehearsal)$/u.exec(path) ?? [];
      const studio = studioPaper
        ? c.papers.get(studioPaper)?.data.studio
        : undefined;
      if (studio && (tool === 'studio' || studio.rehearsal)) return;
      const [, code, module, lesson] =
        /^p\/([^/]+)(?:\/m\/([^/]+)(?:\/l\/([^/]+))?)?\/?$/u.exec(path) ?? [];
      if (code && c.papers.has(code)) {
        if (!module) return;
        const entry = [...c.modules.values()].find(
          ({ data }) => data.id === `${code}.${module}`,
        );
        if (entry && !lesson) return;
        const match = entry?.data.lessons.find(
          ({ id }) => id === `${code}.${module}.${lesson ?? ''}`,
        );
        if (match && entry) path = pathFor(entry.source, match.file);
      }
    }
    const anchor = decodeURIComponent(url.hash.slice(1));
    const target = c.mdx.get(path);
    if (
      target &&
      (!anchor || target.headings.has(anchor)) &&
      (target.data ||
        [...c.blueprints.values()].some(
          ({ source, data }) => pathFor(source, data.formulaSheet) === path,
        ))
    )
      return;
    throw new Error('Target file, lesson or heading does not exist.');
  } catch (error) {
    issue(
      source,
      ['link'],
      `Broken link "${href}". ${error instanceof Error ? error.message : String(error)}`,
      line,
    );
  }
}

function checkProse(
  c: Catalogue,
  source: Source,
  prose: string,
  line: number,
  issue: Issue,
) {
  // Match authored decimal values, excluding digits inside identifiers and TeX commands.
  const numbers =
    /(?<![\p{L}\p{N}_\\.])[-−+]?\d+(?:[\u2009\u202f]\d{3})*(?:\.\d+)?(?:e[+-]?\d+)?(?![\d.]*[\p{L}_])/giu;
  const constants = Object.values(c.constants?.data.values ?? {});
  for (const number of prose.matchAll(numbers)) {
    const value = Number(
      number[0].replace(/[\u2009\u202f]/gu, '').replace('−', '-'),
    );
    const following = prose.slice(number.index + number[0].length).trimStart();
    if (
      constants.some(
        (constant) =>
          value === constant.value &&
          (constant.unit === '1' ||
            (following.startsWith(constant.unit) &&
              !/^[\p{L}\p{N}^/·²³]/u.test(
                following.slice(constant.unit.length),
              ))),
      )
    )
      continue;
    issue(
      source,
      ['prose'],
      `Hard-coded number "${number[0]}" must match a shared constant or come from a WorkedExample template.`,
      line,
    );
  }
}

export function checkConstantUnits(c: Catalogue, issue: Issue): boolean {
  if (!c.constants) return true;
  const { source, data } = c.constants;
  let valid = true;
  function quantity(field: Field, value: number, unit: string) {
    try {
      parseQuantity(`${String(value)} ${unit}`);
    } catch (error) {
      valid = false;
      issue(
        source,
        field,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  for (const [key, { unit, value }] of Object.entries(data.values))
    quantity(['values', key, 'unit'], value, unit);
  for (const [name, { rows, units }] of Object.entries(data.tables)) {
    for (const [key, unit] of Object.entries(units)) {
      quantity(['tables', name, 'units', key], 1, unit);
      rows.forEach((row, i) => {
        const value = row[key];
        if (typeof value === 'number')
          quantity(['tables', name, 'rows', i, key], value, unit);
        else {
          valid = false;
          issue(
            source,
            ['tables', name, 'rows', i, key],
            `Table column "${key}" needs a numeric cell because it declares a unit.`,
          );
        }
      });
    }
  }
  return valid;
}
