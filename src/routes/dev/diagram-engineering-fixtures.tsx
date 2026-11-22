import constants from '../../../content/_shared/constants.json';
import { IsoGrid } from '../../diagrams/drawing/iso-grid';
import { IsoView } from '../../diagrams/drawing/iso-view';
import { OrthoGrid } from '../../diagrams/drawing/ortho-grid';
import { OrthoViews } from '../../diagrams/drawing/ortho-views';
import { Circuit } from '../../diagrams/electrical/circuit';
import { GridTransmission } from '../../diagrams/electrical/grid-transmission';
import { MENDiagram } from '../../diagrams/electrical/men-diagram';
import { Waveform } from '../../diagrams/electrical/waveform';
import { Barometer } from '../../diagrams/fluids/barometer';
import { DamWall } from '../../diagrams/fluids/dam-wall';
import { Manometer } from '../../diagrams/fluids/manometer';
import { TankLayers } from '../../diagrams/fluids/tank-layers';
import { HeatingCurve } from '../../diagrams/thermal/heating-curve';
import { WallConduction } from '../../diagrams/thermal/wall-conduction';

import type { Fixture } from './diagram-domain-fixtures';

const model = [
  { x: 0, y: 0, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 2, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 1, y: 0, z: 1 },
  { x: 2, y: 0, z: 1 },
  { x: 0, y: 1, z: 0 },
  { x: 1, y: 1, z: 0 },
  { x: 0, y: 2, z: 0 },
];
const water = constants.values.rho_water.value;
const mercury = constants.values.rho_Hg.value;
const specificHeat = (phase: string) => {
  const row = constants.tables.specificHeatCapacity.rows.find(
    ({ material }) => material === phase,
  );
  if (!row) throw new Error(`Unknown water phase ${phase}.`);
  return row.c;
};
const latent = constants.tables.latentHeat.rows.find(
  ({ material }) => material === 'water',
);
if (!latent) throw new Error('The water latent heat values are missing.');

const waterProperties = {
  solidCapacity: specificHeat('ice'),
  liquidCapacity: specificHeat('liquid water'),
  vapourCapacity: specificHeat('steam'),
  fusion: latent.fusion * 1000,
  vaporisation: latent.vaporisation * 1000,
};

export const engineeringDiagramFixtures: Record<string, readonly Fixture[]> = {
  Manometer: [
    {
      title: 'Open U-tube with pressure below atmosphere',
      draw: (mode) => (
        <Manometer model={{ pressure: 99_300, density: water }} mode={mode} />
      ),
    },
    {
      title: 'Gas bulb with pressure above atmosphere',
      draw: (mode) => (
        <Manometer
          kind="bulb"
          model={{ pressure: 112_000, density: mercury }}
          mode={mode}
        />
      ),
    },
    {
      title: 'Inclined limb and a lighter liquid on the left',
      draw: (mode) => (
        <Manometer
          model={{
            pressure: 360,
            reference: 0,
            density: water,
            angle: 35,
            leftLiquid: { density: 800, depth: 0.15 },
          }}
          mode={mode}
        />
      ),
    },
  ],
  Barometer: [
    {
      title: 'Atmosphere supports a column of mercury',
      draw: (mode) => (
        <Barometer density={mercury} liquid="Mercury" mode={mode} />
      ),
    },
  ],
  TankLayers: [
    {
      title: 'Oil above water in an open tank',
      draw: (mode) => (
        <TankLayers
          layers={[
            { name: 'Oil', density: 840, depth: 0.6 },
            { name: 'Water', density: water, depth: 1.2 },
          ]}
          mode={mode}
        />
      ),
    },
  ],
  DamWall: [
    {
      title: 'Pressure triangle on a vertical face',
      draw: (mode) => <DamWall depth={3.6} density={water} mode={mode} />,
    },
  ],
  Circuit: [
    {
      title: 'Ammeter in series and voltmeter across a lamp',
      draw: (mode) => (
        <Circuit
          mode={mode}
          netlist={{
            terminals: ['a', 'b'],
            elements: [
              { id: 'E', kind: 'battery', from: 'a', to: 'b', label: '12 V' },
              { id: 'A', kind: 'ammeter', from: 'a', to: 'c' },
              { id: 'L', kind: 'lamp', from: 'c', to: 'b', label: 'Lamp' },
              { id: 'V', kind: 'voltmeter', from: 'c', to: 'b', label: 'V' },
            ],
          }}
        />
      ),
    },
    {
      title: 'AC source, protection and a switched resistive load',
      draw: (mode) => (
        <Circuit
          mode={mode}
          netlist={{
            terminals: ['a', 'c'],
            elements: [
              { id: 'G', kind: 'ac', from: 'a', to: 'b', label: '50 Hz' },
              { id: 'F', kind: 'fuse', from: 'b', to: 'c', label: 'Fuse' },
              { id: 'Q', kind: 'rcd', closed: true, from: 'a', to: 'd' },
              { id: 'S', kind: 'switch', from: 'd', to: 'e', label: 'Switch' },
              { id: 'R', kind: 'resistor', from: 'e', to: 'c', label: 'Load' },
            ],
          }}
        />
      ),
    },
  ],
  Waveform: [
    {
      title: 'Peak, RMS and period at 50 Hz',
      draw: (mode) => (
        <Waveform peak={230 * Math.SQRT2} frequency={50} mode={mode} />
      ),
    },
  ],
  MENDiagram: [
    {
      title: 'The return path of an active-to-case fault',
      draw: (mode) => <MENDiagram showFault mode={mode} />,
    },
  ],
  GridTransmission: [
    {
      title: 'From power station to local distribution',
      draw: (mode) => <GridTransmission mode={mode} />,
    },
  ],
  HeatingCurve: [
    {
      title: 'Melting and boiling on an energy axis',
      draw: (mode) => (
        <HeatingCurve
          mass={2}
          start={-15}
          end={125}
          properties={waterProperties}
          mode={mode}
        />
      ),
    },
  ],
  WallConduction: [
    {
      title: 'Temperature drop across a two-layer wall',
      draw: (mode) => (
        <WallConduction
          layers={[
            { name: 'Common brick', thickness: 0.11, conductivity: 0.7 },
            { name: 'Corkboard', thickness: 0.08, conductivity: 0.045 },
          ]}
          left={24}
          right={4}
          mode={mode}
        />
      ),
    },
  ],
  IsoView: [
    {
      title: 'Stepped solid seen from above',
      draw: (mode) => <IsoView voxels={model} mode={mode} />,
    },
  ],
  OrthoViews: [
    {
      title: 'Three aligned views with dashed hidden edges',
      draw: (mode) => <OrthoViews voxels={model} mode={mode} />,
    },
  ],
  IsoGrid: [
    {
      title: 'Snap a sketch to the isometric lattice',
      draw: (mode) => (
        <IsoGrid
          mode={mode}
          reference={[
            {
              from: { column: 1, row: 1 },
              to: { column: 4, row: 2 },
              line: 'visible',
            },
          ]}
        />
      ),
    },
  ],
  OrthoGrid: [
    {
      title: 'Sketch visible, hidden and centre lines',
      draw: (mode) => <OrthoGrid mode={mode} />,
    },
  ],
};
