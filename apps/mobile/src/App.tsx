import React, { useEffect } from 'react';
import { View, StyleSheet, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

// Keep the native splash up until the game fonts are ready (no blank flash).
void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Height of the device status bar, so content never sits under the OS clock/battery. */
const STATUS_BAR_H = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 47;
import { AppProvider, useApp } from './ctx';
import { BottomNav } from './ui';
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

function Router() {
  const { nav, theme } = useApp();
  const showNav = nav.screen !== 'game' && nav.screen !== 'levels';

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
      <Reveal key={nav.screen} from={10} duration={300} style={{ flex: 1 }}>
        {screen}
      </Reveal>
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
