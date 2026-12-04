import { Diagram } from '../diagram';
import { valueText } from '../drawing';
import { lessonAtmosphere, manometerLevels } from './hydrostatics';
import { ManometerDrawing } from './manometer-drawing';

import type { DiagramMode } from '../theme';
import type { ManometerModel } from './hydrostatics';

/** Draw a manometer with a vertical left limb and an optional inclined right limb. */
export function Manometer({
  kind = 'u-tube',
  model,
  showResults = true,
  mode,
}: {
  showResults?: boolean;
  kind?: 'u-tube' | 'bulb';
  model: ManometerModel;
  mode: DiagramMode;
}) {
  const { left, right, difference } = manometerLevels(model);
  const angle = model.angle ?? 90;
  const areaRatio = model.areaRatio ?? 1;
  const lighterDepth = model.leftLiquid?.depth ?? 0;
  const leftSurface = left + lighterDepth;
  const range = Math.max(Math.abs(difference), lighterDepth, 0.08);
  const leftTop = Math.max(leftSurface, 0) + range * 0.65;
  const rightTop = Math.max(right, 0) + range * 0.65;
  const bottom = Math.min(left, right, 0) - range * 0.65;
  const run = angle === 90 ? 0 : 1 / Math.tan((angle * Math.PI) / 180);
  const bore = range * 0.14 * Math.min(1, Math.sqrt(areaRatio));
  const rightBore = bore / Math.sqrt(areaRatio);
  const separation = range * 0.8;
  const rightX = (y: number) => separation + (y - bottom) * run;
  const open = model.reference === undefined;
  const description = `The left ${kind === 'bulb' ? 'gas bulb' : 'tap'} ${showResults ? `is at ${valueText(model.pressure / 1000)} kPa and the right limb is at ${valueText((model.reference ?? lessonAtmosphere) / 1000)} kPa on the same pressure datum.` : open ? 'communicates with the left limb and the right limb is open to atmosphere.' : 'and the right tap act on opposite limbs.'} ${model.leftLiquid ? `The left tap sits above ${valueText(lighterDepth)} m of liquid at ${valueText(model.leftLiquid.density)} kg/m³. ` : ''}The continuous liquid has density ${valueText(model.density)} kg/m³. ${difference === 0 ? 'Its levels are equal.' : `Its right level is ${valueText(Math.abs(difference))} m ${difference > 0 ? 'above' : 'below'} the left level.`} Right limb at ${valueText(angle)}° to horizontal. Gas head is negligible.`;
  return (
    <Diagram
      title={
        kind === 'bulb'
          ? 'Gas bulb manometer'
          : angle === 90
            ? 'U-tube manometer'
            : 'Inclined manometer'
      }
      description={description}
      mode={mode}
      height={350}
      width={500}
      padding={48}
      world={{
        x: -bore,
        y: bottom,
        width: rightX(rightTop) + 4 * bore,
        height: Math.max(leftTop, rightTop) - bottom,
      }}
    >
      <ManometerDrawing
        points={[
          { x: 0, y: leftTop },
          { x: 0, y: bottom },
          { x: separation, y: bottom },
          { x: rightX(rightTop), y: rightTop },
        ]}
        rightSurface={{ x: rightX(right), y: right }}
        interfaceLeft={left}
        {...{ leftSurface, bore, rightBore, angle, open }}
        bulb={kind === 'bulb'}
      />
    </Diagram>
  );
}
