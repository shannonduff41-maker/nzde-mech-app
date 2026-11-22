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
}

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
}

export interface MarkResult {
  awarded: number;
  max: number;
  steps: StepMark[];
  durationMs: number;
}

export type StepGrade = Omit<StepMark, 'stepId' | 'max'>;
export type ItemStep = ItemInstance['steps'][number];

/** Adapter for the P1-09 generator registry. The delegate validates the sketch's geometry. */
export type GridSketchMarker = (
  generatorId: string,
  item: ItemInstance,
  step: ItemStep,
  raw: GridSketch,
) => { awarded: number; feedback: readonly string[] } | undefined;

export interface MarkingOptions {
  markGridSketch?: GridSketchMarker;
}

export interface MasteryCreditOptions {
  /** Whether the skill being credited already has an objective pass. */
  objectivePass?: boolean;
  policy?: Pick<MasteryConfig, 'hintCreditMultiplier' | 'selfMarkedCreditCap'>;
}
