import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { FONT } from './fonts';
import type { NativeTheme } from './theme';

interface Props {
  theme: NativeTheme;
  /** Called when the user taps "Back to Home" — should reset nav to home. */
  onReset: () => void;
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * App-wide crash guard. React requires error boundaries to be class components.
 * Catches render/lifecycle throws (e.g. a puzzle generator that fails for a
 * given seed) and shows a friendly recovery screen instead of a white screen.
 * Resetting clears the error and navigates home so the app stays usable.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Surface to the JS console / dev overlay; a real build would report here.
    console.error('[ErrorBoundary] Uncaught error:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ error: null });
    this.props.onReset();
  };

  override render() {
    const { error } = this.state;
    const { theme, children } = this.props;
    if (!error) return children;

    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={[styles.badge, { backgroundColor: theme.coralPale }]}>
          <Icon name="heartCrack" size={44} color={theme.coral} />
        </View>
        <Text style={[styles.title, { color: theme.ink }]}>Something went wrong</Text>
        <Text style={[styles.body, { color: theme.muted }]}>
          The game hit an unexpected snag. Your progress is safe — tap below to head back home.
        </Text>
        <Pressable
          onPress={this.handleReset}
          accessibilityRole="button"
          accessibilityLabel="Back to home"
          style={[styles.btn, { backgroundColor: theme.coral, borderBottomColor: theme.coralDeep }]}
        >
          <Icon name="home" size={20} color="#FFFFFF" />
          <Text style={styles.btnText}>Back to Home</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 16 },
  badge: { width: 92, height: 92, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.display, fontSize: 24, textAlign: 'center' },
  body: { fontFamily: FONT.bodyBold, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 28,
    height: 54,
    borderRadius: 20,
    borderBottomWidth: 5,
  },
  btnText: { fontFamily: FONT.display, fontSize: 17, color: '#FFFFFF' },
});
