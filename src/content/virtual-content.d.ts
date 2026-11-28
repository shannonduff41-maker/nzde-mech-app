declare module 'virtual:content/index' {
  export const contentIndex: import('./load.ts').ContentIndex;
  export function loadExamplePaper(
    code: string,
  ): Promise<import('./load.ts').PaperContent | undefined>;
  export function loadLessonPaper(
    code: string,
  ): Promise<import('./load.ts').LessonPaper | undefined>;
  export function loadPracticePaper(
    code: string,
  ): Promise<import('./practice.ts').PracticePaper | undefined>;
  export function loadPaper(
    code: string,
  ): Promise<import('./load.ts').PaperContent | undefined>;
}

declare module 'virtual:content/DE*' {
  export const paperContent: import('./load.ts').PaperContent;
}

declare module 'virtual:content/gates' {
  export const gateContent: import('./load.ts').MasteryContent;
}

declare module 'virtual:content/dashboard' {
  export const dashboardContent: import('./load.ts').DashboardContent;
}
