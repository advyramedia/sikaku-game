import mobileAds, {
  InterstitialAd,
  RewardedAd,
  AdEventType,
  RewardedAdEventType,
  TestIds,
  RequestOptions,
} from 'react-native-google-mobile-ads';
import { AdManager, RewardedPlacement, bannerAllowed } from './index.js';

export interface AdMobConfig {
  interstitialAdUnitId?: string;
  rewardedAdUnitId?: string;
  requestOptions?: RequestOptions;
  /** Timeout in milliseconds when waiting on-demand for an ad to load before skipping. Default 4000ms. */
  onDemandTimeoutMs?: number;
}

export class AdMobAdManager implements AdManager {
  private initPromise: Promise<void> | null = null;
  private isInitialized = false;

  // Interstitial State
  private interstitialAd: InterstitialAd | null = null;
  private isInterstitialLoaded = false;
  private isInterstitialLoading = false;
  private interstitialRetryCount = 0;
  private interstitialUnsubscribers: Array<() => void> = [];
  private pendingInterstitialResolve: (() => void) | null = null;

  // Rewarded State
  private rewardedAd: RewardedAd | null = null;
  private isRewardedLoaded = false;
  private isRewardedLoading = false;
  private rewardEarned = false;
  private rewardedRetryCount = 0;
  private rewardedUnsubscribers: Array<() => void> = [];
  private pendingRewardedResolve: ((granted: boolean) => void) | null = null;

  private readonly interstitialUnitId: string;
  private readonly rewardedUnitId: string;
  private readonly requestOptions?: RequestOptions;
  private readonly onDemandTimeoutMs: number;

  constructor(config: AdMobConfig = {}) {
    this.interstitialUnitId = config.interstitialAdUnitId ?? process.env.INTERSTITIAL_ID ?? TestIds.INTERSTITIAL;
    this.rewardedUnitId = config.rewardedAdUnitId ?? process.env.REWARDED_ID ?? TestIds.REWARDED;

    this.requestOptions = config.requestOptions;
    this.onDemandTimeoutMs = config.onDemandTimeoutMs ?? 4000;
  }

  /**
   * Initializes Mobile Ads SDK (once only) and starts background preloading.
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        await mobileAds().initialize();
        this.isInitialized = true;
        // Start background preloading after successful initialization
        this.preloadInterstitial();
        this.preloadRewarded();
      } catch (err) {
        console.warn('[AdMobAdManager] Failed to initialize Mobile Ads SDK:', err);
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /**
   * Background preload Interstitial ad with event listeners.
   */
  private preloadInterstitial(): void {
    if (this.isInterstitialLoaded || this.isInterstitialLoading) {
      return;
    }

    this.cleanupInterstitialListeners();
    this.isInterstitialLoading = true;
    this.isInterstitialLoaded = false;

    try {
      const ad = InterstitialAd.createForAdRequest(this.interstitialUnitId, this.requestOptions);
      this.interstitialAd = ad;

      const unsubLoaded = ad.addAdEventListener(AdEventType.LOADED, () => {
        this.isInterstitialLoaded = true;
        this.isInterstitialLoading = false;
        this.interstitialRetryCount = 0;
        console.log('[AdMobAdManager] Interstitial ad loaded.');
      });

      const unsubOpened = ad.addAdEventListener(AdEventType.OPENED, () => {
        this.isInterstitialLoaded = false;
      });

      const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        this.isInterstitialLoaded = false;
        this.isInterstitialLoading = false;
        console.log('[AdMobAdManager] Interstitial ad closed.');

        if (this.pendingInterstitialResolve) {
          const resolve = this.pendingInterstitialResolve;
          this.pendingInterstitialResolve = null;
          resolve();
        }

        // Auto reload after close
        this.preloadInterstitial();
      });

      const unsubError = ad.addAdEventListener(AdEventType.ERROR, (error) => {
        this.isInterstitialLoaded = false;
        this.isInterstitialLoading = false;
        console.warn('[AdMobAdManager] Interstitial ad load error:', error);

        if (this.pendingInterstitialResolve) {
          const resolve = this.pendingInterstitialResolve;
          this.pendingInterstitialResolve = null;
          resolve();
        }

        // Retry with exponential backoff
        const retryDelay = Math.min(30000, 2000 * Math.pow(2, Math.min(this.interstitialRetryCount++, 4)));
        setTimeout(() => {
          this.preloadInterstitial();
        }, retryDelay);
      });

      this.interstitialUnsubscribers = [unsubLoaded, unsubOpened, unsubClosed, unsubError];
      ad.load();
    } catch (err) {
      this.isInterstitialLoading = false;
      this.isInterstitialLoaded = false;
      console.warn('[AdMobAdManager] Interstitial creation error:', err);
    }
  }

  /**
   * Background preload Rewarded ad with event listeners.
   */
  private preloadRewarded(): void {
    if (this.isRewardedLoaded || this.isRewardedLoading) {
      return;
    }

    this.cleanupRewardedListeners();
    this.isRewardedLoading = true;
    this.isRewardedLoaded = false;
    this.rewardEarned = false;

    try {
      const ad = RewardedAd.createForAdRequest(this.rewardedUnitId, this.requestOptions);
      this.rewardedAd = ad;

      const unsubLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        this.isRewardedLoaded = true;
        this.isRewardedLoading = false;
        this.rewardedRetryCount = 0;
        console.log('[AdMobAdManager] Rewarded ad loaded.');
      });

      const unsubOpened = ad.addAdEventListener(AdEventType.OPENED, () => {
        this.isRewardedLoaded = false;
        this.rewardEarned = false;
      });

      const unsubEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, (reward) => {
        console.log('[AdMobAdManager] Rewarded ad earned reward:', reward);
        // Step 7 Requirement: Set flag, but do NOT grant reward yet!
        this.rewardEarned = true;
      });

      const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        this.isRewardedLoaded = false;
        this.isRewardedLoading = false;
        console.log('[AdMobAdManager] Rewarded ad closed. Reward earned:', this.rewardEarned);

        if (this.pendingRewardedResolve) {
          const resolve = this.pendingRewardedResolve;
          this.pendingRewardedResolve = null;
          resolve(this.rewardEarned);
        }

        // Reset reward earned flag and auto reload
        this.rewardEarned = false;
        this.preloadRewarded();
      });

      const unsubError = ad.addAdEventListener(AdEventType.ERROR, (error) => {
        this.isRewardedLoaded = false;
        this.isRewardedLoading = false;
        console.warn('[AdMobAdManager] Rewarded ad load error:', error);

        if (this.pendingRewardedResolve) {
          const resolve = this.pendingRewardedResolve;
          this.pendingRewardedResolve = null;
          resolve(false);
        }

        // Exponential backoff retry
        const retryDelay = Math.min(30000, 2000 * Math.pow(2, Math.min(this.rewardedRetryCount++, 4)));
        setTimeout(() => {
          this.preloadRewarded();
        }, retryDelay);
      });

      this.rewardedUnsubscribers = [unsubLoaded, unsubOpened, unsubEarned, unsubClosed, unsubError];
      ad.load();
    } catch (err) {
      this.isRewardedLoading = false;
      this.isRewardedLoaded = false;
      console.warn('[AdMobAdManager] Rewarded creation error:', err);
    }
  }

  /**
   * Show Interstitial ad (between levels).
   * Resolves when dismissed, or immediately if ad fails/times out.
   */
  public async showInterstitial(): Promise<void> {
    await this.initialize();

    if (this.isInterstitialLoaded && this.interstitialAd) {
      return new Promise<void>((resolve) => {
        this.pendingInterstitialResolve = resolve;
        try {
          this.interstitialAd!.show();
        } catch (err) {
          console.warn('[AdMobAdManager] Failed to show Interstitial:', err);
          this.pendingInterstitialResolve = null;
          resolve();
        }
      });
    }

    // On-demand load with timeout fallback if ad is not ready yet
    console.log('[AdMobAdManager] Interstitial not loaded. Attempting on-demand load...');
    if (!this.isInterstitialLoading) {
      this.preloadInterstitial();
    }

    return new Promise<void>((resolve) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let resolved = false;

      const finish = () => {
        if (resolved) return;
        resolved = true;
        if (timeoutId) clearTimeout(timeoutId);
        resolve();
      };

      timeoutId = setTimeout(() => {
        console.warn('[AdMobAdManager] Interstitial on-demand load timed out. Skipping ad to avoid blocking gameplay.');
        finish();
      }, this.onDemandTimeoutMs);

      // Check periodically for loaded state until timeout
      const checkInterval = setInterval(() => {
        if (resolved) {
          clearInterval(checkInterval);
          return;
        }
        if (this.isInterstitialLoaded && this.interstitialAd) {
          clearInterval(checkInterval);
          if (timeoutId) clearTimeout(timeoutId);
          this.pendingInterstitialResolve = finish;
          try {
            this.interstitialAd.show();
          } catch (err) {
            console.warn('[AdMobAdManager] Failed to show on-demand Interstitial:', err);
            this.pendingInterstitialResolve = null;
            finish();
          }
        }
      }, 200);
    });
  }

  /**
   * Show Rewarded ad for a placement.
   * Resolves true ONLY IF the user watched the ad completely and earned the reward.
   */
  public async showRewarded(_placement: RewardedPlacement): Promise<boolean> {
    await this.initialize();

    if (this.isRewardedLoaded && this.rewardedAd) {
      return new Promise<boolean>((resolve) => {
        this.pendingRewardedResolve = resolve;
        this.rewardEarned = false;
        try {
          this.rewardedAd!.show();
        } catch (err) {
          console.warn('[AdMobAdManager] Failed to show Rewarded ad:', err);
          this.pendingRewardedResolve = null;
          resolve(false);
        }
      });
    }

    // On-demand load with timeout fallback
    console.log('[AdMobAdManager] Rewarded ad not loaded. Attempting on-demand load...');
    if (!this.isRewardedLoading) {
      this.preloadRewarded();
    }

    return new Promise<boolean>((resolve) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let resolved = false;

      const finish = (granted: boolean) => {
        if (resolved) return;
        resolved = true;
        if (timeoutId) clearTimeout(timeoutId);
        resolve(granted);
      };

      timeoutId = setTimeout(() => {
        console.warn('[AdMobAdManager] Rewarded ad on-demand load timed out.');
        finish(false);
      }, this.onDemandTimeoutMs);

      const checkInterval = setInterval(() => {
        if (resolved) {
          clearInterval(checkInterval);
          return;
        }
        if (this.isRewardedLoaded && this.rewardedAd) {
          clearInterval(checkInterval);
          if (timeoutId) clearTimeout(timeoutId);
          this.pendingRewardedResolve = finish;
          this.rewardEarned = false;
          try {
            this.rewardedAd.show();
          } catch (err) {
            console.warn('[AdMobAdManager] Failed to show on-demand Rewarded ad:', err);
            this.pendingRewardedResolve = null;
            finish(false);
          }
        }
      }, 200);
    });
  }

  public bannerAllowed(screen: string): boolean {
    return bannerAllowed(screen);
  }

  private cleanupInterstitialListeners(): void {
    for (const unsub of this.interstitialUnsubscribers) {
      try {
        unsub();
      } catch {}
    }
    this.interstitialUnsubscribers = [];
  }

  private cleanupRewardedListeners(): void {
    for (const unsub of this.rewardedUnsubscribers) {
      try {
        unsub();
      } catch {}
    }
    this.rewardedUnsubscribers = [];
  }
}
