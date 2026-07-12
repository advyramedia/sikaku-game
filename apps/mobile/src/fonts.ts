import { useFonts } from 'expo-font';
import {
  Baloo2_500Medium,
  Baloo2_600SemiBold,
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
} from '@expo-google-fonts/baloo-2';
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

/**
 * The two-family type system: Baloo 2 (rounded, chunky) for display text and
 * big playful numbers, Nunito (rounded sans) for everything else.
 *
 * NOTE: Baloo/Nunito ship real weights per family name, so styles use
 * `fontFamily` alone — never combine with `fontWeight`, which would make
 * Android fake-bold the already-bold face.
 */
export const FONT = {
  /** Headings, brand, big numbers. */
  display: 'Baloo2_800ExtraBold',
  displayBold: 'Baloo2_700Bold',
  displayMed: 'Baloo2_600SemiBold',
  /** Body copy. */
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
  bodyBlack: 'Nunito_900Black',
} as const;

/** Loads the game fonts; returns true once ready (or on failure → system fallback). */
export function useGameFonts(): boolean {
  const [loaded, error] = useFonts({
    Baloo2_500Medium,
    Baloo2_600SemiBold,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  return loaded || error != null;
}
