import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Platform, BackHandler, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

// Keep the native splash up until the game fonts are ready (no blank flash).
void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Height of the device status bar, so content never sits under the OS clock/battery. */
const STATUS_BAR_H = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 47;
import type { Difficulty } from '@shikaku/game-engine';
import { AppProvider, useApp } from './ctx';
import { BottomNav } from './ui';
import { ErrorBoundary } from './ErrorBoundary';
import { Reveal } from './anim';
import { useGameFonts } from './fonts';
import { Home } from './screens/Home';
import { DifficultySelect } from './screens/DifficultySelect';
import { LevelSelect } from './screens/LevelSelect';
import { Game } from './screens/Game';
import { Themes } from './screens/Themes';
import { Stats } from './screens/Stats';
import { Achievements } from './screens/Achievements';
import { Settings } from './screens/Settings';

// Global RN <Text> defaults, tuned by accessibility settings. Applied at the
// root so a single toggle affects every label without touching each fontSize.
type TextWithDefaults = typeof Text & {
  defaultProps?: { allowFontScaling?: boolean; maxFontSizeMultiplier?: number };
};
function applyTextDefaults(largeText: boolean) {
  const T = Text as TextWithDefaults;
  T.defaultProps = T.defaultProps ?? {};
  // Large Text lets the OS accessibility text-size setting scale our type up
  // (capped so the chunky display faces don't overflow their pills). Off keeps
  // the design sizes fixed regardless of the device font setting.
  T.defaultProps.allowFontScaling = largeText;
  T.defaultProps.maxFontSizeMultiplier = largeText ? 1.3 : 1;
}

function Router() {
  const { nav, theme, go, profile } = useApp();
  const showNav = nav.screen !== 'game' && nav.screen !== 'levels';

  applyTextDefaults(profile.settings.largeText);

  // Android hardware back: navigate to the logical parent instead of exiting
  // the app from every screen. On home, let the OS handle it (exit/background).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      switch (nav.screen) {
        case 'home':
          return false; // default behavior: leave the app
        case 'levels':
          go({ screen: 'difficulty' });
          return true;
        case 'game':
          // A level game came from its level list; daily/quick play came from home.
          go(nav.level != null ? { screen: 'levels', difficulty: nav.mode as Difficulty } : { screen: 'home' });
          return true;
        default:
          go({ screen: 'home' });
          return true;
      }
    });
    return () => sub.remove();
  }, [nav, go]);

  let screen: React.ReactNode;
  switch (nav.screen) {
    case 'home':
      screen = <Home />;
      break;
    case 'difficulty':
      screen = <DifficultySelect />;
      break;
    case 'levels':
      screen = <LevelSelect difficulty={nav.difficulty} />;
      break;
    case 'game':
      screen = <Game mode={nav.mode} level={nav.level} />;
      break;
    case 'themes':
      screen = <Themes />;
      break;
    case 'stats':
      screen = <Stats />;
      break;
    case 'achievements':
      screen = <Achievements />;
      break;
    case 'settings':
      screen = <Settings />;
      break;
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      {/* Crash guard: a throw in any screen (e.g. puzzle generation) shows a
          recovery screen instead of a white screen. Keyed by nav so navigating
          to a fresh screen always retries with a clean boundary. */}
      <ErrorBoundary key={JSON.stringify(nav)} theme={theme} onReset={() => go({ screen: 'home' })}>
        <Reveal key={nav.screen} from={10} duration={300} style={{ flex: 1 }}>
          {screen}
        </Reveal>
      </ErrorBoundary>
      {showNav && <BottomNav />}
      {/* Status-bar strip so the OS clock/battery never overlap the UI. */}
      <View pointerEvents="none" style={[styles.statusBarBg, { height: STATUS_BAR_H, backgroundColor: theme.bg }]} />
    </View>
  );
}

export default function App() {
  const fontsReady = useGameFonts();
  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady]);
  if (!fontsReady) return null;
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  statusBarBg: { position: 'absolute', top: 0, left: 0, right: 0 },
});
