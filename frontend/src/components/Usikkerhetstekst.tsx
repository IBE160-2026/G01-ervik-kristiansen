/**
 * Usikkerhetsteksten nederst på detaljsiden (DESIGN.md `uncertainty-text`), med en tynn strek
 * over. Teksten kommer fra API-et og vises for alle statuser (FR19).
 */
export function Usikkerhetstekst({ tekst }: { tekst: string }) {
  return (
    <p className="mt-uncertainty-top border-t border-border pt-uncertainty-rule-gap text-meta-mobile text-ink-secondary desktop:text-meta">
      {tekst}
    </p>
  );
}
