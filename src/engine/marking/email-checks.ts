/** Check common email structure signals for a fictional writing exercise. */
export function emailChecks(
  draft: string,
  { min, max }: { min: number; max: number },
) {
  const lines = draft
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const hasSubject = /^subject\s*:/iu.test(lines[0] ?? '');
  const greetingIndex = hasSubject ? 1 : 0;
  const greeting =
    /^(?:kia ora|tēnā koe|tēnā koutou|dear|hello|hi)\b.+[,!]$/iu.test(
      lines[greetingIndex] ?? '',
    );
  const signOff =
    /^(?:ngā mihi|kind regards|regards|thanks|best wishes|yours sincerely|yours faithfully)[,!]?$/iu;
  const signOffIndex = lines.findIndex(
    (line, index) => index > greetingIndex && signOff.test(line),
  );
  const body = lines
    .slice(
      greetingIndex + Number(greeting),
      signOffIndex < 0 ? lines.length : signOffIndex,
    )
    .join(' ');
  const sentences = body.split(/(?<=[.!?])\s+/u);
  const purpose =
    /\b(?:i(?:'m| am) writing|i(?:'d| would) like|i (?:request|recommend|propose)|could you|can you|please)\b/iu;
  const request =
    /\b(?:could you|can you|would you|please|i request)\s+\p{L}/iu;
  const count =
    body.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  return [
    { label: 'Subject line', pass: /^subject\s*:\s*\S/iu.test(lines[0] ?? '') },
    { label: 'Greeting', pass: greeting },
    {
      label: 'Purpose signal in the first two body sentences',
      pass: sentences.slice(0, 2).some((text) => purpose.test(text)),
    },
    {
      label: 'Explicit request signal',
      pass: sentences.some((text) => request.test(text)),
    },
    {
      label: 'Sign-off and name',
      pass: signOffIndex >= 0 && lines.length > signOffIndex + 1,
    },
    {
      label: `Body word count: ${String(count)} (${String(min)}–${String(max)} requested)`,
      pass: count >= min && count <= max,
    },
  ];
}
