import { authoredText } from './authored-text.mjs';

const spellings = new Map([
  ['color', 'colour'],
  ['colors', 'colours'],
  ['colored', 'coloured'],
  ['coloring', 'colouring'],
  ['colorful', 'colourful'],
  ['center', 'centre'],
  ['centers', 'centres'],
  ['centered', 'centred'],
  ['centering', 'centring'],
  ['centerline', 'centreline'],
  ['analyze', 'analyse'],
  ['analyzes', 'analyses'],
  ['analyzed', 'analysed'],
  ['analyzing', 'analysing'],
  ['organize', 'organise'],
  ['organizes', 'organises'],
  ['organized', 'organised'],
  ['organizing', 'organising'],
  ['organization', 'organisation'],
  ['behavior', 'behaviour'],
  ['behaviors', 'behaviours'],
  ['modeling', 'modelling'],
  ['modeled', 'modelled'],
  ['labeling', 'labelling'],
  ['labeled', 'labelled'],
  ['aluminum', 'aluminium'],
  ['labor', 'labour'],
  ['fiber', 'fibre'],
  ['gray', 'grey'],
  ['catalog', 'catalogue'],
  ['catalogs', 'catalogues'],
  ['normalize', 'normalise'],
  ['normalized', 'normalised'],
  ['normalizing', 'normalising'],
  ['visualize', 'visualise'],
  ['utilize', 'utilise'],
  ['prioritize', 'prioritise'],
  ['summarize', 'summarise'],
  ['defense', 'defence'],
]);

let files = 0;
let failures = 0;
for await (const { file, passages } of authoredText('content')) {
  files++;
  const found = new Set(
    passages.flatMap((text) => text.toLowerCase().match(/\p{L}+/gu) ?? []),
  );
  for (const [word, preferred] of spellings) {
    if (!found.has(word)) continue;
    console.error(`${file}: use "${preferred}" for "${word}".`);
    failures++;
  }
}

if (failures) process.exitCode = 1;
else
  console.log(
    `PASS NZ English: ${String(files)} authored content files checked.`,
  );
