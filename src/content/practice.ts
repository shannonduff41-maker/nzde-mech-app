import type { PaperContent } from './load.ts';
import type { CalculatorEntry } from './schema/calculator.ts';
import type { Cards, Module, Paper } from './schema/index.ts';
import type { DiagramSpec } from '../engine/generators/index.ts';
import type { RuntimeQuestionTemplate } from '../engine/templates/instantiate.ts';

/** The first draw is rendered at build time. Later draws use the same seeded engine. */
export const initialPracticeSeed = 2026;

export interface PracticePresentation {
  stemHtml: string;
  steps: {
    promptHtml: string;
    hints: string[];
    solutionHtml: string;
    modelAnswer: string;
    regions?: { id: string; label: string }[];
    calc?: CalculatorEntry[] | undefined;
  }[];
  table?: RuntimeQuestionTemplate['table'];
  diagram?: { component: string; props: Record<string, unknown> };
  diagramInAnswer?: boolean;
  answerControl?: DiagramSpec;
  solutionDiagram?: DiagramSpec;
}

export type PracticeTemplate = Pick<
  RuntimeQuestionTemplate,
  | 'id'
  | 'title'
  | 'difficulty'
  | 'skills'
  | 'calculator'
  | 'contexts'
  | 'quick'
  | 'printPrompt'
> & {
  steps: Pick<
    RuntimeQuestionTemplate['steps'][number],
    'id' | 'answer' | 'marks'
  >[];
};

/** Paper metadata and first draws needed to open practice before loading the engine. */
export interface PracticePaper {
  paper: Pick<Paper, 'code' | 'title'>;
  modules: Module[];
  cards: Cards;
  templates: PracticeTemplate[];
  presentations: Record<string, PracticePresentation>;
  load: () => Promise<PaperContent>;
}
