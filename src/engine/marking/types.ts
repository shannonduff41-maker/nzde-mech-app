import type { MasteryConfig } from '../../content/schema/index.ts';
import type { ItemInstance } from '../templates/instantiate.ts';
import type { core } from 'zod';

export type GridSketch = Record<string, core.util.JSONType>;

export interface Response {
  stepId: string;
  raw: string | string[] | GridSketch | null;
  usedHints: number;
  revealed: boolean;
  ms: number;
  optionOrder?: string[] | undefined;
}

export type LossCause =
  'method' | 'unit' | 'rounding' | 'misread' | 'unattempted';
export type MarkLoss = { cause: LossCause; marks: number };

export interface StepMark {
  stepId: string;
  awarded: number;
  max: number;
  outcome:
    | 'correct'
    | 'follow-through'
    | 'partial'
    | 'unit-error'
    | 'sigfig-error'
    | 'misconception'
    | 'wrong'
    | 'blank'
    | 'self-marked';
  misconceptionId?: string;
  feedback: string[];
  deductions?: MarkLoss[] | undefined;
}

export interface MarkResult {
  awarded: number;
  max: number;
  steps: StepMark[];
  durationMs: number;
}

export type StepGrade = Omit<StepMark, 'stepId' | 'max'>;
export type ItemStep = ItemInstance['steps'][number];

/** Delegate for generator-backed grid sketches. Awarded marks use the owning step’s scale. */
export type GridSketchMarker = (
  generatorId: string,
  item: ItemInstance,
  step: ItemStep,
  raw: GridSketch,
) =>
  | {
      awarded: number;
      feedback: readonly string[];
      misconceptionId?: string;
    }
  | undefined;

export interface MarkingOptions {
  markGridSketch?: GridSketchMarker;
  exam?: boolean;
}

export interface MasteryCreditOptions {
  /** Whether the skill being credited already has an objective pass. */
  objectivePass?: boolean;
  policy?: Pick<MasteryConfig, 'hintCreditMultiplier' | 'selfMarkedCreditCap'>;
}
