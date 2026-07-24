import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { defaultProfile, type Settings as SettingsType } from '@shikaku/storage';
import { useApp } from '../ctx';
import { Btn, Card, BackButton, Doodles, BOTTOM_NAV_CLEARANCE } from '../ui';
import { FONT } from '../fonts';
import { Icon } from '../Icon';
import { Reveal, Pop } from '../anim';

export function Settings() {
  const { profile, update, theme, go, leftHand, insets } = useApp();
  const s = profile.settings;
  const set = <K extends keyof SettingsType>(k: K, v: SettingsType[K]) => update((p) => void (p.settings[k] = v));
  const [confirmReset, setConfirmReset] = useState(false);
  const doReset = () => {
    update((p) => Object.assign(p, defaultProfile()));
    setConfirmReset(false);
  };

  const Toggle = ({ ic, label, value, onToggle }: { ic: string; label: string; value: boolean; onToggle: () => void }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={onToggle}
      activeOpacity={0.75}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={ic} size={17} color={theme.muted} />
        <Text style={{ color: theme.ink, fontFamily: FONT.bodyHeavy, fontSize: 15 }}>{label}</Text>
      </View>
      <View style={{ width: 50, height: 30, borderRadius: 999, backgroundColor: value ? theme.mint : theme.gridLine, justifyContent: 'center' }}>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: '#FFFFFF',
            marginLeft: value ? 23 : 3,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.15,
            shadowRadius: 3,
            elevation: 2,
          }}
        />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!s.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) }]}>
        <View style={[styles.topbar, leftHand && { justifyContent: 'flex-end' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'home' })} />
        </View>
        <Text style={[styles.title, { color: theme.ink }]}>Settings</Text>

        <Text style={[styles.section, { color: theme.mintDeep }]}>AUDIO & FEEDBACK</Text>
        <Card theme={theme} style={{ borderRadius: 24 }}>
          <Toggle ic="volume" label="Sound" value={s.audioEnabled} onToggle={() => set('audioEnabled', !s.audioEnabled)} />
          <Toggle ic="vibrate" label="Haptics" value={s.hapticsEnabled} onToggle={() => set('hapticsEnabled', !s.hapticsEnabled)} />
        </Card>

        <Text style={[styles.section, { color: theme.skyDeep }]}>ACCESSIBILITY</Text>
        <Card theme={theme} style={{ borderRadius: 24 }}>
          <Toggle ic="palette" label="Colorblind Mode" value={s.colorblindMode} onToggle={() => set('colorblindMode', !s.colorblindMode)} />
          <Toggle ic="contrast" label="High Contrast" value={s.highContrast} onToggle={() => set('highContrast', !s.highContrast)} />
          <Toggle ic="type" label="Large Text" value={s.largeText} onToggle={() => set('largeText', !s.largeText)} />
          <Toggle ic="turtle" label="Reduced Motion" value={s.reducedMotion} onToggle={() => set('reducedMotion', !s.reducedMotion)} />
          <Toggle ic="hand" label="Left-Hand Mode" value={s.leftHandMode} onToggle={() => set('leftHandMode', !s.leftHandMode)} />
        </Card>

        <Text style={[styles.section, { color: theme.coralDeep }]}>DATA</Text>
        <Card theme={theme} style={{ borderRadius: 24 }}>
          <Btn theme={theme} variant="coral" icon="alert" onPress={() => setConfirmReset(true)}>Reset Progress</Btn>
        </Card>
        <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 18, fontFamily: FONT.bodyBold }}>
          Shikaku Master v1.0 · made with ♥
        </Text>

        <Modal transparent visible={confirmReset} animationType="fade" onRequestClose={() => setConfirmReset(false)}>
          <View style={styles.overlay}>
            <View style={styles.overlayDim} />
            {confirmReset && (
              <Pop>
                <View style={[styles.dialog, { backgroundColor: theme.card, shadowColor: theme.coral }]}>
                  <View style={[styles.warnBadge, { backgroundColor: theme.coralPale }]}>
                    <Icon name="alert" size={32} color={theme.coralDeep} />
                  </View>
                  <Text style={[styles.dialogTitle, { color: theme.ink }]}>Reset Progress?</Text>
                  <Reveal delay={120}>
                    <Text style={[styles.dialogBody, { color: theme.muted }]}>
                      This will permanently erase <Text style={{ color: theme.coralDeep, fontFamily: FONT.bodyBlack }}>all your data</Text> — levels,
                      stars, coins, hints, streaks and achievements. This cannot be undone.
                    </Text>
                  </Reveal>
                  <View style={{ gap: 10, width: '100%', marginTop: 22 }}>
                    <Btn theme={theme} variant="coral" icon="trash" onPress={doReset}>Yes, erase everything</Btn>
                    <Btn theme={theme} variant="ghost" onPress={() => setConfirmReset(false)}>Cancel</Btn>
                  </View>
                </View>
              </Pop>
            )}
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 56, paddingBottom: 110 },
  topbar: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 30, fontFamily: FONT.display, marginBottom: 4 },
  section: { fontSize: 12, fontFamily: FONT.bodyBlack, letterSpacing: 1.5, marginTop: 20, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  overlayDim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,47,26,0.45)' },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 30,
    padding: 24,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 16,
  },
  warnBadge: { width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  dialogTitle: { fontSize: 24, fontFamily: FONT.display, marginBottom: 8 },
  dialogBody: { fontSize: 14, lineHeight: 20, textAlign: 'center', fontFamily: FONT.body },
});
