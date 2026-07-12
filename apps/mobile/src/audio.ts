import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import {
  SoundManager,
  type AudioBackend,
  type AudioSettings,
  type MusicStage,
  type MusicTheme,
  type SoundEvent,
  type ToneSpec,
} from '@shikaku/audio';

/**
 * Mobile audio backend (expo-audio — replaces the deprecated expo-av).
 *
 * Plays clips mapped from sound events / music themes. The bundled assets are
 * synthesized from the @shikaku/audio ToneSpecs — regenerate them with
 * `node scripts/generate-audio.mjs`, or drop replacement recordings into the
 * maps below and they light up automatically. An unmapped event/theme is a
 * safe no-op, so partial asset sets never crash the game.
 */
const SFX_ASSETS: Partial<Record<SoundEvent, number>> = {
  cellSelect: require('../assets/sfx/cellSelect.wav'),
  rectangleDraw: require('../assets/sfx/rectangleDraw.wav'),
  correct: require('../assets/sfx/correct.wav'),
  wrong: require('../assets/sfx/wrong.wav'),
  undo: require('../assets/sfx/undo.wav'),
  retry: require('../assets/sfx/retry.wav'),
  hint: require('../assets/sfx/hint.wav'),
  coin: require('../assets/sfx/coin.wav'),
  xp: require('../assets/sfx/xp.wav'),
  achievement: require('../assets/sfx/achievement.wav'),
  complete: require('../assets/sfx/complete.wav'),
  uiTap: require('../assets/sfx/uiTap.wav'),
  clockTick: require('../assets/sfx/clockTick.wav'),
  clockTock: require('../assets/sfx/clockTock.wav'),
  victory: require('../assets/sfx/victory.wav'),
  defeat: require('../assets/sfx/defeat.wav'),
};
const MUSIC_ASSETS: Partial<Record<MusicTheme, number>> = {
  'lofi-focus': require('../assets/music/lofi-focus.wav'),
  'relaxing-piano': require('../assets/music/relaxing-piano.wav'),
  'forest-ambient': require('../assets/music/forest-ambient.wav'),
  'ocean-ambient': require('../assets/music/ocean-ambient.wav'),
  'galaxy-synth': require('../assets/music/galaxy-synth.wav'),
};

/** Per-stage music loudness multiplier (more intensity → fuller mix). */
const STAGE_GAIN: Record<MusicStage, number> = {
  calm: 0.85,
  energy: 0.92,
  anticipation: 0.96,
  victory: 1,
};

class ExpoAudioBackend implements AudioBackend {
  private music: AudioPlayer | null = null;
  private musicTheme: MusicTheme | null = null;
  // One persistent player per SFX, rewound on replay. Creating/removing a
  // throwaway player per shot caused remove() calls to cut off other sounds
  // still playing (e.g. the victory/defeat jingles).
  private sfx = new Map<SoundEvent, AudioPlayer>();
  private ready = false;

  async resume(): Promise<void> {
    if (this.ready) return;
    try {
      await setAudioModeAsync({ playsInSilentMode: true, shouldRouteThroughEarpiece: false });
      this.ready = true;
    } catch {
      /* audio mode unavailable — stay silent */
    }
  }

  playTone(event: SoundEvent, _spec: ToneSpec, gain: number): void {
    const asset = SFX_ASSETS[event];
    if (asset == null) return; // no recorded clip yet
    try {
      let player = this.sfx.get(event);
      if (!player) {
        player = createAudioPlayer(asset);
        this.sfx.set(event, player);
      }
      player.volume = gain;
      void player.seekTo(0);
      player.play();
    } catch {
      /* ignore playback errors */
    }
  }

  setMusic(theme: MusicTheme, stage: MusicStage, gain: number): void {
    const asset = MUSIC_ASSETS[theme];
    const volume = gain * STAGE_GAIN[stage];
    if (asset == null) return; // no music track yet

    if (this.musicTheme !== theme) {
      try {
        this.music?.pause();
        this.music?.remove();
      } catch {
        /* already released */
      }
      try {
        const player = createAudioPlayer(asset);
        player.loop = true;
        player.volume = volume;
        player.play();
        this.music = player;
        this.musicTheme = theme;
      } catch {
        /* ignore */
      }
    } else if (this.music) {
      this.music.volume = volume;
      // Resume if stopMusic() paused it (players are kept, not destroyed —
      // remove() on a playing looped player doesn't reliably stop it on Android).
      if (!this.music.playing) {
        try {
          this.music.play();
        } catch {
          /* ignore */
        }
      }
    }
  }

  stopMusic(): void {
    try {
      this.music?.pause();
    } catch {
      /* ignore */
    }
  }
}

let singleton: SoundManager | null = null;

/** Shared SoundManager wired to the expo-audio backend. */
export function getSoundManager(settings: AudioSettings): SoundManager {
  if (!singleton) singleton = new SoundManager(new ExpoAudioBackend(), settings);
  else singleton.setSettings(settings);
  return singleton;
}

/** Map persisted profile settings → audio channel settings. */
export function toAudioSettings(s: {
  musicVolume: number;
  effectsVolume: number;
  uiVolume: number;
  ambientVolume: number;
  audioEnabled: boolean;
}): AudioSettings {
  return {
    music: s.musicVolume,
    effects: s.effectsVolume,
    ui: s.uiVolume,
    ambient: s.ambientVolume,
    audioEnabled: s.audioEnabled,
  };
}
