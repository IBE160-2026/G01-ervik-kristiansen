import { Opplastingsskjema } from '@/components/Opplastingsskjema';
import { Toppfelt } from '@/components/Toppfelt';
import { tekster } from '@/tekster';

/**
 * Opplastingssiden `/opplasting/` (FR22–FR24, FR26, Story 3.3). Siden leser ikke adressen, så det
 * statiske bygget har hele skjemaet før en fil er valgt: overskriften, filvelgeren, den tomme
 * statusregionen og lagringsnotisen.
 */
export default function OpplastingSide() {
  return (
    <>
      <title>{tekster.fanetittel(tekster.opplasting.overskrift)}</title>
      <Toppfelt opplasting />
      <main className="mx-auto max-w-content-max-width px-page-x-mobile pt-page-top-mobile pb-page-bottom-mobile desktop:px-page-x desktop:pt-page-top desktop:pb-page-bottom">
        <h1 className="text-title-mobile wrap-anywhere desktop:text-title">{tekster.opplasting.overskrift}</h1>
        <Opplastingsskjema />
      </main>
    </>
  );
}
