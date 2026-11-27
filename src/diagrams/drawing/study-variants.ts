export const drawingStudies = [
  'isometric-circle',
  'projection-symbols',
  'line-types',
  'dimension-errors',
  'full-section',
  'concept-sketch',
] as const;

export type DrawingStudyVariant = (typeof drawingStudies)[number];

function marker(x: number, y: number, endX: number, endY: number) {
  return { at: { x, y }, feature: { x: endX, y: endY } };
}

const lineMarkers = {
  a: marker(90, 151, 99, 111),
  b: marker(24, 137, 46, 93),
  c: marker(279, 149, 254, 80),
  d: marker(242, -6, 232, 20),
};
const dimensionMarkers = {
  a: marker(71, 179, 89, 148),
  b: marker(75, 115, 97, 88),
  c: marker(176, 62, 209, 99),
  d: marker(84, -7, 112, 24),
  e: marker(289, 51, 274, 64),
};

export const studyMarkers = {
  'line-types': lineMarkers,
  'dimension-errors': dimensionMarkers,
};
