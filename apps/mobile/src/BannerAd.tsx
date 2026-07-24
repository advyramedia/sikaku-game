import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bannerAllowed } from '@shikaku/ads';
import { FONT } from './fonts';
import type { NativeTheme } from './theme';

/**
 * Standard mobile banner slot height (AdMob "banner" = 320×50). Screens should
 * reserve BANNER_TOTAL_HEIGHT of vertical space at the bottom so their content
 * never sits under the banner.
 */
export const BANNER_HEIGHT = 50;
/** Breathing room above the banner (between the screen content and the ad). */
export const BANNER_MARGIN = 8;
/** Gap below the banner (between the ad and the physical screen bottom). */
export const BANNER_BOTTOM_MARGIN = 40;
/** Total space a screen must reserve for the banner (strip + its margins). */
export const BANNER_TOTAL_HEIGHT = BANNER_HEIGHT + BANNER_MARGIN + BANNER_BOTTOM_MARGIN;

interface Props {
  theme: NativeTheme;
  /** Screen id — a real ad manager decides placement eligibility from this. */
  screen?: string;
}

/**
 * Placeholder banner-ad slot. Renders a styled 320×50 box where a real ad
 * network banner (AdMob `<BannerAd>`) will later mount. Kept visually quiet so
 * it reads as a reserved ad area, not a broken component.
 *
 * To wire a real banner: swap the inner placeholder <View> for the ad SDK's
 * banner component (same fixed BANNER_HEIGHT), keeping this wrapper's layout.
 */
export function BannerAd({ theme, screen }: Props) {
  const insets = useSafeAreaInsets();
  // Honour the shared banner-placement policy: only render where banners are
  // allowed (result screens), never during gameplay/home.
  if (screen != null && !bannerAllowed(screen)) return null;
  return (
    // Extra bottom padding = the base margin plus the device gesture-bar inset,
    // so the banner never sits under the system navigation.
    <View style={[styles.wrap, { paddingBottom: BANNER_BOTTOM_MARGIN + insets.bottom }]} pointerEvents="box-none">
      <View style={[styles.slot, { backgroundColor: theme.card, borderColor: theme.gridLine }]}>
        <Text style={[styles.badge, { color: theme.muted, borderColor: theme.gridLine }]}>AD</Text>
        <Text style={[styles.label, { color: theme.muted }]}>Advertisement</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    paddingTop: BANNER_MARGIN,
    // paddingBottom is set inline (BANNER_BOTTOM_MARGIN + safe-area bottom inset).
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    width: 320,
    maxWidth: '100%',
    height: BANNER_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  badge: {
    fontFamily: FONT.bodyBlack,
    fontSize: 10,
    letterSpacing: 1,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  label: {
    fontFamily: FONT.bodyBold,
    fontSize: 13,
    letterSpacing: 0.5,
  },
});
