/**
 * Klassene for knappene i DESIGN.md (`button-primary` og `button-secondary`): minst
 * `target-min` høye på alle bredder, med `rounded-default` og teksten i `button`-rollen.
 */
const form =
  'inline-flex shrink-0 items-center justify-center rounded-default border min-h-target-min px-button-x py-button-y text-button-mobile desktop:text-button';
const felles = `cursor-pointer ${form}`;

/** Primærknapp: fylt aksent med hvit tekst. Søkeknappen på forsiden, «Prøv igjen» og «Vis prognose». */
export const primarknapp = `${felles} border-accent bg-accent text-on-accent`;

/** Sekundærknapp: hvit med aksent i kant og tekst. Søkeknappen i toppfeltet og «Velg fil». */
export const sekundarknapp = `${felles} border-accent bg-surface text-accent`;

/**
 * Deaktivert knapp, for begge knappetypene: hvit flate, kant i `border-strong` og tekst i
 * `ink-secondary`. Brukes bare på «Vis prognose» mens fila leses (DESIGN.md, UX-DR25).
 */
export const deaktivertKnapp = `cursor-default ${form} border-border-strong bg-surface text-ink-secondary`;
