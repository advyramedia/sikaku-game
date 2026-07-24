import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useApp } from '../ctx';
import { BackButton, Doodles, RAISED, SOFT, BOTTOM_NAV_CLEARANCE } from '../ui';
import { FONT } from '../fonts';
import { Icon } from '../Icon';
import { THEMES } from '../theme';
import { Reveal, Pop } from '../anim';

const PRICE = 500;
const HINT_PACKS: Array<{ n: number; cost: number }> = [
  { n: 3, cost: 150 },
  { n: 10, cost: 400 },
  { n: 25, cost: 800 },
];

export function Themes() {
  const { profile, update, theme, go, leftHand, insets } = useApp();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  };
  function selectOrBuy(id: string, free: boolean) {
    const owned = profile.unlockedThemes.includes(id);
    if (owned) { update((p) => void (p.activeTheme = id)); return; }
    if (free) { update((p) => { p.unlockedThemes.push(id); p.activeTheme = id; }); return; }
    if (profile.coins >= PRICE) {
      update((p) => { p.coins -= PRICE; p.unlockedThemes.push(id); p.activeTheme = id; });
    } else {
      showToast(`Need ${PRICE - profile.coins} more coins`);
    }
  }
  function buyHints(n: number, cost: number) {
    if (profile.coins < cost) { showToast(`Need ${cost - profile.coins} more coins`); return; }
    update((p) => { p.coins -= cost; p.hints += n; });
  }
  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) }]}>
        <View style={[styles.topbar, leftHand && { flexDirection: 'row-reverse' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'home' })} />
          <View style={[styles.balanceChip, { backgroundColor: theme.card }, SOFT]}>
            <Icon name="coins" size={16} color={theme.gold} />
            <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 16 }}>{profile.coins}</Text>
            <Text style={{ color: theme.muted, fontFamily: FONT.bodyHeavy, fontSize: 12 }}>coins</Text>
          </View>
        </View>
        <Text style={[styles.title, { color: theme.ink }]}>Store</Text>

        {/* Hint packs */}
        <Reveal delay={40}>
          <View style={[styles.hintCard, { backgroundColor: theme.card }, RAISED]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <View style={[styles.hintGlyph, { backgroundColor: theme.primaryPale }]}>
                <Icon name="bulb" size={19} color={theme.accent} />
              </View>
              <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 17, marginLeft: 10 }}>Hints</Text>
              <View style={{ flex: 1 }} />
              <Text style={{ color: theme.muted, fontFamily: FONT.bodyHeavy }}>{profile.hints} owned</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {HINT_PACKS.map((p, i) => {
                const afford = profile.coins >= p.cost;
                const tint = [
                  { bg: theme.mintPale, deep: theme.mintDeep },
                  { bg: theme.skyPale, deep: theme.skyDeep },
                  { bg: theme.lavenderPale, deep: theme.lavenderDeep },
                ][i]!;
                return (
                  <TouchableOpacity
                    key={p.n}
                    activeOpacity={0.85}
                    disabled={!afford}
                    onPress={() => buyHints(p.n, p.cost)}
                    style={[styles.hintPack, { backgroundColor: tint.bg, opacity: afford ? 1 : 0.45 }]}
                  >
                    <Icon name="bulb" size={22} color={tint.deep} />
                    <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 17, marginTop: 2 }}>+{p.n}</Text>
                    <View style={{ backgroundColor: theme.card, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Icon name="coins" size={11} color={theme.gold} />
                      <Text style={{ color: tint.deep, fontFamily: FONT.bodyBlack, fontSize: 12 }}>{p.cost}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Reveal>

        <Text style={[styles.subhead, { color: theme.muted }]}>THEMES</Text>
        <View style={styles.grid}>
          {THEMES.map((t, i) => {
            const owned = profile.unlockedThemes.includes(t.id);
            const active = profile.activeTheme === t.id;
            return (
              <Reveal key={t.id} delay={100 + i * 70} style={{ width: '47%' }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[styles.card, { width: '100%', backgroundColor: theme.card }, RAISED, active && { borderColor: theme.primary, borderWidth: 3 }]}
                  onPress={() => selectOrBuy(t.id, t.free)}
                >
                  {/* mini preview: theme bg + its candy dots */}
                  <View style={{ height: 54, borderRadius: 16, backgroundColor: t.bg, flexDirection: 'row', alignItems: 'flex-end', padding: 8, gap: 5 }}>
                    <View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: t.primary }} />
                    <View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: t.mint }} />
                    <View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: t.coral }} />
                    <View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: t.sky }} />
                  </View>
                  <Text style={{ color: theme.ink, fontFamily: FONT.displayBold, fontSize: 15, marginTop: 8 }}>{t.name}</Text>
                  <Text style={{ color: active ? theme.mintDeep : theme.muted, fontSize: 12, fontFamily: FONT.bodyHeavy }}>
                    {active ? '✓ Active' : owned ? 'Tap to apply' : t.free ? 'Free' : `${PRICE} coins`}
                  </Text>
                </TouchableOpacity>
              </Reveal>
            );
          })}
        </View>
      </ScrollView>

      {/* Transient "not enough coins" toast so purchases don't fail silently. */}
      {toast && (
        <View pointerEvents="none" style={styles.toastWrap}>
          <Pop>
            <View style={[styles.toast, { backgroundColor: theme.coral }, SOFT]}>
              <Icon name="coins" size={15} color="#FFFFFF" />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          </Pop>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 56, paddingBottom: 110 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  balanceChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  title: { fontSize: 30, fontFamily: FONT.display, marginBottom: 12 },
  subhead: { fontSize: 12, fontFamily: FONT.bodyBlack, letterSpacing: 2, marginTop: 22, marginBottom: 10 },
  hintCard: { borderRadius: 26, padding: 16 },
  hintGlyph: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hintPack: { flex: 1, borderRadius: 20, alignItems: 'center', paddingVertical: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  card: { borderRadius: 22, padding: 12 },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 40, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
  toastText: { color: '#FFFFFF', fontFamily: FONT.bodyBlack, fontSize: 14 },
});
