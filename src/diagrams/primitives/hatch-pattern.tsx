import { useDiagram } from '../diagram-context';

export function HatchPattern({ id, spacing }: { id: string; spacing: number }) {
  const { theme } = useDiagram();
  return (
    <defs>
      <pattern
        id={id}
        width={spacing}
        height={spacing}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <path
          d={`M ${String(spacing / 2)} 0 V ${String(spacing)}`}
          stroke={theme.hatch}
          strokeWidth={theme.stroke.thin}
        />
      </pattern>
    </defs>
  );
}
