import type { PracticePaper } from './practice';
import type { Card } from './schema';

/** Keep explicit cards and supply one stable card for each mapped practice template. */
export function reviewCards(
  paper: PracticePaper,
  studied: ReadonlySet<string>,
): Card[] {
  const explicit = new Set(
    paper.cards.flatMap((card) =>
      card.kind === 'template' ? [card.template] : [],
    ),
  );
  const cards = [...paper.cards];
  for (const { lessons } of paper.modules) {
    for (const lesson of lessons) {
      if (!studied.has(lesson.id)) continue;
      for (const template of lesson.templates) {
        if (explicit.has(template)) continue;
        explicit.add(template);
        cards.push({
          id: template,
          lesson: lesson.id,
          kind: 'template',
          template,
        });
      }
    }
  }
  return cards;
}
