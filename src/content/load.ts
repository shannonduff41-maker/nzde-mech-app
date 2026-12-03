import {
  contentIndex,
  loadExamplePaper,
  loadLessonPaper,
  loadPaper,
  loadPracticePaper,
} from 'virtual:content/index';

import type { PreparedWorkedExample } from './pipeline/worked-example.ts';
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
  Resources,
  LessonFrontmatter,
} from './schema/index.ts';
import type { GeneratorRegistry } from '../engine/generators/index.ts';
import type { MockGate } from '../engine/mastery/assessments.ts';
import type { GateModule } from '../engine/mastery/gates.ts';
import type { StudioRequirements } from '../engine/studio/progress.ts';
import type { RuntimeQuestionTemplate } from '../engine/templates/instantiate.ts';
import type { ComponentType, ComponentProps } from 'react';

/** Programme and paper metadata available from the shell without fetching a paper. */
export interface ContentIndex {
  contentVersion: string;
  programme: Programme | null;
  papers: Paper[];
  gatedStudyNodes: string[];
  examPapers?: string[];
}

/** Assessment and module metadata loaded when mastery evaluation is needed. */
export interface MasteryContent {
  mastery: MasteryConfig;
  exampleMastery: MasteryConfig;
  gateModules: GateModule[];
  exampleGateModules: GateModule[];
  examplePapers: Paper[];
  mockGates: Record<string, MockGate>;
  studioGates: Record<string, StudioRequirements>;
  selfMarkedTemplates: string[];
}

/** Only the catalogue entries needed to choose a dashboard action and explain mistakes. */
export interface DashboardContent {
  modules: Record<
    string,
    {
      title: string;
      lessons: Pick<LessonFrontmatter, 'id' | 'title'>[];
      quick: Pick<RuntimeQuestionTemplate, 'id' | 'contexts'>[];
    }
  >;
  misconceptions: Misconceptions;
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

export type MdxModule = {
  default: ComponentType<{
    components?: {
      a?: ComponentType<ComponentProps<'a'>>;
      h2?: ComponentType<ComponentProps<'h2'>>;
    };
  }>;
};

/** A compiled lesson, loaded only when its route is requested. */
export interface LessonContent {
  frontmatter: LessonFrontmatter;
  load: () => Promise<MdxModule>;
  examples: Record<string, PreparedWorkedExample>;
  links: Record<string, string>;
}

/** Only the records needed to read a lesson and render its reference components. */
export interface LessonPaper {
  paper: Pick<Paper, 'code'>;
  resources?: Resources;
  modules: { lessons: Pick<LessonFrontmatter, 'id' | 'title'>[] }[];
  lessons: Record<string, LessonContent>;
  shared: Pick<SharedContent, 'books' | 'glossary' | 'misconceptions'>;
}

/** The authored payload loaded for a single paper. */
export interface PaperContent extends LessonPaper {
  paper: Paper;
  modules: Module[];
  shared: SharedContent;
  lessons: Record<string, LessonContent & { mdx: string }>;
  templates: RuntimeQuestionTemplate[];
  cards: Cards;
  blueprint: ExamBlueprint | null;
  exampleBlueprints?: Record<
    string,
    { blueprint: ExamBlueprint; loadFormulaSheet: () => Promise<MdxModule> }
  >;
  formulaSheet: string | null;
  loadFormulaSheet: (() => Promise<MdxModule>) | null;
  mocks: Record<
    string,
    { sections: { id: string; items: { template: string; seed: number }[] }[] }
  >;
  cases: CaseFile[];
  loadGenerators: () => Promise<GeneratorRegistry>;
}

export {
  contentIndex,
  loadExamplePaper,
  loadLessonPaper,
  loadPaper,
  loadPracticePaper,
};

const gatedStudyNodes = new Set(contentIndex.gatedStudyNodes);

/** Check whether the catalogue has any conditions that may lock this study node. */
export function requiresStudyGate(id: string) {
  return gatedStudyNodes.has(id);
}
