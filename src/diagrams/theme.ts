export const diagramTheme = {
  ink: '#1A1A1A',
  inkSoft: '#333333',
  bodyFill: '#D4DEE6',
  force: '#C41212',
  forceLoadFill: '#F7C5C7',
  axis: '#222222',
  hatch: '#8E8E86',
  fluidWater: '#4A90C3',
  fluidOil: '#E2B33C',
  mercury: '#9AA3AB',
  figureTag: '#17706F',
  grid: '#E3E6EA',
  cvFill: '#F0C7A8',
  cvRim: '#C98A62',
  energyPanel: '#C9A0C0',
  heatArrow: '#C41212',
  workArrow: '#2F6FBF',
  stroke: { thin: 1, medium: 1.6, heavy: 2.6 },
  dash: { axis: '6 4', hidden: '4 3', centre: '12 3 2 3', grid: '1 5' },
  font: {
    family: '"STIX Two Text", "Times New Roman", Times, serif',
    size: 15,
    italicVariables: true,
  },
  paper: '#FFFFFF',
  onFigureTag: '#FFFFFF',
  noPaint: 'none',
} as const;

const { paper, stroke } = diagramTheme;
const black = '#000000';

export const highContrastDiagramTheme = {
  ...diagramTheme,
  ink: black,
  inkSoft: black,
  axis: black,
  hatch: black,
  force: '#8F0000',
  heatArrow: '#8F0000',
  workArrow: '#17477F',
  bodyFill: paper,
  forceLoadFill: paper,
  fluidWater: paper,
  fluidOil: paper,
  mercury: paper,
  cvFill: paper,
  cvRim: black,
  energyPanel: paper,
  grid: black,
  figureTag: paper,
  onFigureTag: black,
  stroke: {
    thin: stroke.thin * 1.5,
    medium: stroke.medium * 1.5,
    heavy: stroke.heavy * 1.5,
  },
};

const einkDiagramTheme = {
  ...highContrastDiagramTheme,
  force: black,
  heatArrow: black,
  workArrow: black,
};

export const diagramThemes = {
  light: diagramTheme,
  'high-contrast': highContrastDiagramTheme,
  'e-ink': einkDiagramTheme,
};

export type DiagramMode = keyof typeof diagramThemes;
export type DiagramTheme = (typeof diagramThemes)[DiagramMode];
