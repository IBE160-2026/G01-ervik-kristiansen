/**
 * Klassene for knappene i DESIGN.md (`button-primary` og `button-secondary`): minst
 * `target-min` høye på alle bredder, med `rounded-default` og teksten i `button`-rollen.
 */
const felles =
  'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-default border min-h-target-min px-button-x py-button-y text-button-mobile desktop:text-button';

/** Primærknapp: fylt aksent med hvit tekst. Søkeknappen på forsiden og «Prøv igjen». */
export const primarknapp = `${felles} border-accent bg-accent text-on-accent`;

/** Sekundærknapp: hvit med aksent i kant og tekst. Søkeknappen i toppfeltet. */
export const sekundarknapp = `${felles} border-accent bg-surface text-accent`;
