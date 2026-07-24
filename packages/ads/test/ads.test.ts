import { describe, it, expect, vi } from 'vitest';
import { shouldShowInterstitial, bannerAllowed, TestAdManager, AdMobAdManager } from '../src/index.js';

vi.mock('react-native-google-mobile-ads', () => {
  return {
    default: () => ({
      initialize: vi.fn().mockResolvedValue(undefined),
    }),
    InterstitialAd: {
      createForAdRequest: vi.fn().mockReturnValue({
        addAdEventListener: vi.fn().mockReturnValue(vi.fn()),
        load: vi.fn(),
        show: vi.fn(),
      }),
    },
    RewardedAd: {
      createForAdRequest: vi.fn().mockReturnValue({
        addAdEventListener: vi.fn().mockReturnValue(vi.fn()),
        load: vi.fn(),
        show: vi.fn(),
      }),
    },
    AdEventType: {
      LOADED: 'loaded',
      OPENED: 'opened',
      CLOSED: 'closed',
      ERROR: 'error',
    },
    RewardedAdEventType: {
      EARNED_REWARD: 'earned_reward',
    },
    TestIds: {
      INTERSTITIAL: 'ca-app-pub-3153882183922333/4613792725',
      REWARDED: 'ca-app-pub-3153882183922333/8361466049',
    },
  };
});

describe('ad policy', () => {
  it('shows an interstitial every 2 completed levels (PRD §22)', () => {
    expect(shouldShowInterstitial(0)).toBe(false);
    expect(shouldShowInterstitial(1)).toBe(false);
    expect(shouldShowInterstitial(2)).toBe(true);
    expect(shouldShowInterstitial(3)).toBe(false);
    expect(shouldShowInterstitial(4)).toBe(true);
    expect(shouldShowInterstitial(5)).toBe(false);
  });

  it('allows banners only on home, never on the game screen', () => {
    expect(bannerAllowed('home')).toBe(true);
    expect(bannerAllowed('game')).toBe(false);
    expect(bannerAllowed('play')).toBe(false);
  });

  it('TestAdManager grants rewarded by default', async () => {
    const ads = new TestAdManager();
    expect(await ads.showRewarded('double_coins')).toBe(true);
    await expect(ads.showInterstitial()).resolves.toBeUndefined();
  });

  it('AdMobAdManager initializes and conforms to AdManager interface', async () => {
    const admob = new AdMobAdManager({ onDemandTimeoutMs: 50 });
    await admob.initialize();
    expect(admob.bannerAllowed('home')).toBe(true);
    expect(admob.bannerAllowed('game')).toBe(false);
  });
});

