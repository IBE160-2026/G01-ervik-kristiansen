'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { adresseVedApning } from '@/lib/husketAnlegg';

/**
 * Sender Kari videre til det huskede anlegget når appen åpnes på forsiden (FR6b, AD-15). Det skjer
 * i en effekt, etter at appen er lastet, så forsiden kan blinke et øyeblikk først (beslutning
 * 2026-12-02). `replace` gjør at tilbakeknappen ikke går til forsiden. Komponenten tegner
 * ingenting.
 */
export function Apning() {
  const router = useRouter();
  useEffect(() => {
    const adresse = adresseVedApning();
    if (adresse !== null) {
      router.replace(adresse);
    }
  }, [router]);
  return null;
}
