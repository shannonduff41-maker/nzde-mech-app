/** Render the template compiler's escaped prose and trust-disabled KaTeX MathML. */
export function TemplateText({ html }: { html: string }) {
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
