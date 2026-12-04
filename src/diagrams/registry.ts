import { createElement, lazy } from 'react';

import { diagramSchemas } from './diagram-props';

import type { DiagramMode } from './theme';
import type { ComponentType } from 'react';
import type { z } from 'zod';

type Authored<Props> = Props extends (...args: never[]) => unknown
  ? never
  : Props extends object
    ? {
        [K in keyof Props]:
          Authored<Props[K]> | (undefined extends Props[K] ? undefined : never);
      }
    : Props;
type DiagramInput = { props: unknown; mode: DiagramMode };
type Registration = {
  schema: z.ZodType;
  Component: ComponentType<DiagramInput>;
};

function register<Props extends { mode?: DiagramMode }>(
  load: () => Promise<ComponentType<Props>>,
  schema: z.ZodType<Authored<Omit<NoInfer<Props>, 'mode'>>>,
) {
  return {
    schema,
    Component: lazy(async () => {
      const View = await load();
      return {
        default: ({ props, mode }: DiagramInput) => {
          // Authored fields have been parsed. Optional values are absent in JSON/MDX data.
          const parsed: unknown = { ...schema.parse(props), mode };
          return createElement(View, parsed as Props);
        },
      };
    }),
  };
}

const entries = {
  'mechanics/VTGraph': register(
    () => import('./mechanics/vt-graph').then((m) => m.VTGraph),
    diagramSchemas['mechanics/VTGraph'],
  ),
  'mechanics/Collision': register(
    () => import('./mechanics/collision').then((m) => m.Collision),
    diagramSchemas['mechanics/Collision'],
  ),
  'mechanics/CompositeArea': register(
    () => import('./mechanics/composite-area').then((m) => m.CompositeArea),
    diagramSchemas['mechanics/CompositeArea'],
  ),
  'mechanics/ParticleFBD': register(
    () => import('./mechanics/particle-fbd').then((m) => m.ParticleFBD),
    diagramSchemas['mechanics/ParticleFBD'],
  ),
  'mechanics/ForcePolygon': register(
    () => import('./mechanics/force-polygon').then((m) => m.ForcePolygon),
    diagramSchemas['mechanics/ForcePolygon'],
  ),
  'mechanics/Projectile': register(
    () => import('./mechanics/projectile').then((m) => m.Projectile),
    diagramSchemas['mechanics/Projectile'],
  ),
  'mechanics/PulleySystem': register(
    () => import('./mechanics/pulley-system').then((m) => m.PulleySystem),
    diagramSchemas['mechanics/PulleySystem'],
  ),
  'mechanics/Lever': register(
    () => import('./mechanics/lever').then((m) => m.Lever),
    diagramSchemas['mechanics/Lever'],
  ),
  'mechanics/StaticsPair': register(
    () => import('./mechanics/statics-pair').then((m) => m.StaticsPair),
    diagramSchemas['mechanics/StaticsPair'],
  ),
  'mechanics/BeamLoads': register(
    () => import('./mechanics/beam-loads').then((m) => m.BeamLoads),
    diagramSchemas['mechanics/BeamLoads'],
  ),
  'materials/TensileLab': register(
    () => import('./materials/tensile-lab').then((m) => m.TensileLab),
    diagramSchemas['materials/TensileLab'],
  ),
  'fluids/HydraulicPress': register(
    () => import('./fluids/hydraulic-press').then((m) => m.HydraulicPress),
    diagramSchemas['fluids/HydraulicPress'],
  ),
  'fluids/DamWall': register(
    () => import('./fluids/dam-wall').then((m) => m.DamWall),
    diagramSchemas['fluids/DamWall'],
  ),
  'materials/AxialSection': register(
    () => import('./materials/axial-section').then((m) => m.AxialSection),
    diagramSchemas['materials/AxialSection'],
  ),
  'materials/TieBar': register(
    () => import('./materials/tie-bar').then((m) => m.TieBar),
    diagramSchemas['materials/TieBar'],
  ),
  'materials/TensileSpecimen': register(
    () => import('./materials/tensile-specimen').then((m) => m.TensileSpecimen),
    diagramSchemas['materials/TensileSpecimen'],
  ),
  'materials/StressStrainCurve': register(
    () =>
      import('./materials/stress-strain-curve').then(
        (m) => m.StressStrainCurve,
      ),
    diagramSchemas['materials/StressStrainCurve'],
  ),
  'fluids/Manometer': register(
    () => import('./fluids/manometer').then((m) => m.Manometer),
    diagramSchemas['fluids/Manometer'],
  ),
  'fluids/Barometer': register(
    () => import('./fluids/barometer').then((m) => m.Barometer),
    diagramSchemas['fluids/Barometer'],
  ),
  'fluids/TankLayers': register(
    () => import('./fluids/tank-layers').then((m) => m.TankLayers),
    diagramSchemas['fluids/TankLayers'],
  ),
  'electrical/Circuit': register(
    () => import('./electrical/circuit').then((m) => m.Circuit),
    diagramSchemas['electrical/Circuit'],
  ),
  'electrical/Waveform': register(
    () => import('./electrical/waveform').then((m) => m.Waveform),
    diagramSchemas['electrical/Waveform'],
  ),
  'electrical/MENDiagram': register(
    () => import('./electrical/men-diagram').then((m) => m.MENDiagram),
    diagramSchemas['electrical/MENDiagram'],
  ),
  'electrical/GridTransmission': register(
    () =>
      import('./electrical/grid-transmission').then((m) => m.GridTransmission),
    diagramSchemas['electrical/GridTransmission'],
  ),
  'thermal/HeatingCurve': register(
    () => import('./thermal/heating-curve').then((m) => m.HeatingCurve),
    diagramSchemas['thermal/HeatingCurve'],
  ),
  'thermal/WallConduction': register(
    () => import('./thermal/wall-conduction').then((m) => m.WallConduction),
    diagramSchemas['thermal/WallConduction'],
  ),
  'presentation/SlidePreviews': register(
    () => import('./presentation/slide-previews').then((m) => m.SlidePreviews),
    diagramSchemas['presentation/SlidePreviews'],
  ),
  'drawing/DrawingStudy': register(
    () => import('./drawing/drawing-study').then((m) => m.DrawingStudy),
    diagramSchemas['drawing/DrawingStudy'],
  ),
  'drawing/IsoView': register(
    () => import('./drawing/iso-view').then((m) => m.IsoView),
    diagramSchemas['drawing/IsoView'],
  ),
  'drawing/OrthoViews': register(
    () => import('./drawing/ortho-views').then((m) => m.OrthoViews),
    diagramSchemas['drawing/OrthoViews'],
  ),
  'drawing/OrthoGrid': register(
    () => import('./drawing/ortho-grid').then((m) => m.OrthoGrid),
    diagramSchemas['drawing/OrthoGrid'],
  ),
  'drawing/IsoGrid': register(
    () => import('./drawing/iso-grid').then((m) => m.IsoGrid),
    diagramSchemas['drawing/IsoGrid'],
  ),
} satisfies Record<keyof typeof diagramSchemas, Registration>;

const registry = new Map<string, Registration>(Object.entries(entries));

/** Look up a supported figure by its authored name. */
export function getDiagram(id: string) {
  return registry.get(id);
}
