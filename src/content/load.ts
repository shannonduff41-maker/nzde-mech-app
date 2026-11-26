import type {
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
  Programme,
  LessonFrontmatter,
} from './schema/index.ts';
import type { GeneratorRegistry } from '../engine/generators/index.ts';
import type { RuntimeQuestionTemplate } from '../engine/templates/instantiate.ts';

/** Programme and paper metadata available from the shell without fetching a paper. */
export interface ContentIndex {
  contentVersion: string;
  programme: Programme | null;
  papers: Paper[];
}

/** Shared reference data used by the lazy paper payloads. */
export interface SharedContent {
  books: Books;
  constants: Constants;
  glossary: Glossary;
  mastery: MasteryConfig | null;
  misconceptions: Misconceptions;
  idMigrations: Record<string, string>;
}

/** The authored payload loaded for a single paper. */
export interface PaperContent {
  paper: Paper;
  modules: Module[];
  lessons: Record<string, { frontmatter: LessonFrontmatter; mdx: string }>;
  templates: RuntimeQuestionTemplate[];
  cards: Cards;
  blueprint: ExamBlueprint | null;
  formulaSheet: string | null;
  mocks: Record<
    string,
    { sections: { id: string; items: { template: string; seed: number }[] }[] }
  >;
  cases: CaseFile[];
  generators: GeneratorRegistry;
  shared: SharedContent;
}

export { contentIndex, loadPaper } from 'virtual:content/index';
