import { basename, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { paperFolder, pathFor } from './pipeline/catalogue.ts';
import { validateContent, writeCoverage } from './pipeline/index.ts';
import { PaperCode } from './schema/index.ts';

import type { ContentIndex, PaperContent, SharedContent } from './load.ts';
import type { Located, Source } from './pipeline/source.ts';
import type { Plugin } from 'vite';

const prefix = 'virtual:content/';
const index = `${prefix}index`;
const shared = `${prefix}shared`;
const budget = 350_000;
const registryPath = fileURLToPath(
  new URL('../engine/generators/index.ts', import.meta.url),
);
const encode = (data: unknown) =>
  `JSON.parse(${JSON.stringify(JSON.stringify(data))})`;
const resolvedIndex = `\0${index}`;
const resolvedShared = `\0${shared}`;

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
        id === index ||
        id === shared ||
        (id.startsWith(prefix) &&
          PaperCode.safeParse(id.slice(prefix.length)).success)
      )
        return `\0${id}`;
      return undefined;
    },
    async load(id) {
      if (!id.startsWith(`\0${prefix}`)) return undefined;
      const { catalogue: c, generators, contentVersion, errors } = await load();
      if (errors.length) this.error(errors.join('\n'));
      if (id === resolvedShared) {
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
      if (id === resolvedIndex) {
        const data: ContentIndex = {
          contentVersion,
          programme: c.programme?.data ?? null,
          papers: [...c.papers.values()]
            .map(({ data }) => data)
            .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code)),
        };
        const loaders = data.papers.map(
          ({ code }) =>
            `${JSON.stringify(code)}: () => import(${JSON.stringify(prefix + code)}).then(module => module.paperContent)`,
        );
        return `export const contentIndex = ${encode(data)};
const loaders = new Map(Object.entries({ ${loaders.join(', ')} }));
export async function loadPaper(code) { return loaders.get(code)?.(); }`;
      }

      const code = id.slice(prefix.length + 1);
      const paper = c.papers.get(code)?.data;
      if (!paper) this.error(`Unknown content paper "${code}".`);
      const blueprint = c.blueprints.get(code);
      const payload: Omit<PaperContent, 'generators' | 'shared'> = {
        paper,
        modules: paper.modules.flatMap((id) => c.modules.get(id)?.data ?? []),
        lessons: Object.fromEntries(
          inPaper(c.lessons.values(), code).map(({ data, source }) => [
            data.id,
            { frontmatter: data, mdx: source.text },
          ]),
        ),
        templates: records(c.templates.values(), code),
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
      const imports = [...(generators.get(code)?.values() ?? [])].map(
        ({ source }, i) =>
          `import { generator as generator${String(i)} } from ${JSON.stringify(resolve(root, source.path))};`,
      );
      const registrations = imports
        .map((_, i) => `generator${String(i)}`)
        .join(', ');
      return `import { shared } from ${JSON.stringify(shared)};
import { createGeneratorRegistry } from ${JSON.stringify(registryPath)};
${imports.join('\n')}
const payload = ${encode(payload)};
const context = { contentVersion: ${JSON.stringify(contentVersion)}, constants: shared.constants, misconceptions: shared.misconceptions };
const templates = payload.templates.map(template => ({ ...template, context }));
export const paperContent = { ...payload, templates, shared, generators: createGeneratorRegistry([${registrations}]) };`;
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
