import { getDiagram } from '../../diagrams/registry';

import type { DiagramMode } from '../../diagrams/theme';

/** Render the registry entry once the figure approaches the reading viewport. */
export function FigureDiagram({
  component,
  props,
  mode,
}: {
  component: string;
  props: unknown;
  mode: DiagramMode;
}) {
  const registration = getDiagram(component);
  if (!registration?.schema.safeParse(props).success)
    return <p>The diagram is unavailable.</p>;
  return <registration.Component props={props} mode={mode} />;
}
