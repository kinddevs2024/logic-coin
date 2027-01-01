package com.kinddevs.logiccoin;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.common.LifecycleState;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.InitializationListener;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.rewarded.Reward;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;
import com.yandex.mobile.ads.interstitial.InterstitialAd;
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoadListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoader;
import com.yandex.mobile.ads.appopenad.AppOpenAd;
import com.yandex.mobile.ads.appopenad.AppOpenAdEventListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoadListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoader;

import java.util.UUID;

public final class YandexAdsModule extends ReactContextBaseJavaModule {
  private static final String TAG = "YandexAds";
  private static final String EVENT = "YandexAdsRewardedEvent";
  private static final long REWARDED_SHOW_TIMEOUT_MS = 120_000L;
  private static final String INTERSTITIAL_AD_UNIT_ID = "R-M-19993046-4";
  private static final String APP_OPEN_AD_UNIT_ID = "R-M-19993046-5";

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private boolean initialized = false;
  private boolean loading = false;
  private boolean showing = false;
  private boolean rewardEarned = false;
  private int rewardAmount = 0;
  private String rewardCurrency = "";
  private String adUnitId = "";
  private RewardedAdLoader rewardedAdLoader;
  private RewardedAd rewardedAd;
  private Promise showPromise;
  private Runnable showTimeout;
  private String showProof = "";
  private InterstitialAdLoader interstitialAdLoader;
  private InterstitialAd interstitialAd;
  private boolean interstitialLoading = false;
  private AppOpenAdLoader appOpenAdLoader;
  private AppOpenAd appOpenAd;
  private boolean appOpenLoading = false;
  private long lastAppOpenShownAt = 0L;

  public YandexAdsModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @NonNull
  @Override
  public String getName() {
    return "YandexAds";
  }

  private static volatile String revenueAccount;
  private static android.content.SharedPreferences pending;
  @ReactMethod
  public void bindRevenueAccount(String account) {
    synchronized (YandexAdsModule.class) {
      pending = getReactApplicationContext().getSharedPreferences("lc-impressions-v1", 0);
      revenueAccount = account != null && account.matches("[a-f0-9]{24}") ? account : null;
    }
  }

  static final class Impression {
    private final String account = revenueAccount;
    private final String id = java.util.UUID.randomUUID().toString();
    private boolean saved;

    void record(String format, @Nullable com.yandex.mobile.ads.common.ImpressionData data) {
      if (account == null || data == null) return;
      try {
        org.json.JSONObject info = new org.json.JSONObject(data.getRawData());
        if (info.optString("ad_unit_id").startsWith("demo-") || BuildConfig.DEBUG) return;
        double usd = info.optDouble("revenueUSD", Double.NaN);
        if (!Double.isFinite(usd) || usd < 0 || usd > 10) return;
        String row = new org.json.JSONObject().put("id", id).put("format", format)
            .put("time", System.currentTimeMillis()).put("nanoUsd", Math.round(usd * 1e9))
            .put("precision", info.optString("precision", "unknown")).toString();
        synchronized (YandexAdsModule.class) {
          if (saved || !account.equals(revenueAccount) || pending == null) return;
          if (pending.getAll().size() >= 500) return;
          pending.edit().putString(account + "." + id, row).apply();
          saved = true;
        }
      } catch (Exception ignored) { Log.w(TAG, "Skipped invalid ad measurement"); }
    }
  }

  @ReactMethod
  public void readRevenue(String account, Promise promise) {
    org.json.JSONArray rows = new org.json.JSONArray();
    synchronized (YandexAdsModule.class) {
      if (pending != null && account != null && account.equals(revenueAccount)) {
        for (java.util.Map.Entry<String, ?> entry : pending.getAll().entrySet()) {
          if (entry.getKey().startsWith(account + ".")) rows.put(entry.getValue());
          if (rows.length() == 50) break;
        }
      }
    }
    promise.resolve(rows.toString());
  }

  @ReactMethod
  public void ackRevenue(String account, com.facebook.react.bridge.ReadableArray ids) {
    synchronized (YandexAdsModule.class) {
      if (pending == null || account == null || !account.equals(revenueAccount)) return;
      android.content.SharedPreferences.Editor edit = pending.edit();
      for (int i = 0; i < ids.size(); i++) edit.remove(account + "." + ids.getString(i));
      edit.apply();
    }
  }

  @ReactMethod
  public void initialize(String requestedAdUnitId, boolean enableLogging, Promise promise) {
    mainHandler.post(() -> {
      if (requestedAdUnitId == null || requestedAdUnitId.trim().isEmpty()) {
        promise.reject("invalid_ad_unit", "Yandex rewarded ad unit ID is empty");
        return;
      }
      adUnitId = requestedAdUnitId.trim();
      if (initialized) {
        promise.resolve(true);
        loadAppOpenInternal();
        return;
      }
      try {
        YandexAds.enableLogging(enableLogging);
        YandexAds.initialize(getReactApplicationContext().getApplicationContext(),
          new InitializationListener() {
            @Override
            public void onInitializationCompleted() {
              initialized = true;
              Log.d(TAG, "Yandex Ads SDK initialized");
              emit("initialized", null);
              loadAppOpenInternal();
              promise.resolve(true);
            }
          });
      } catch (Exception error) {
        Log.e(TAG, "Yandex Ads SDK initialization failed", error);
        promise.reject("initialization_failed", error.getMessage(), error);
      }
    });
  }

  @ReactMethod
  public void preloadInterstitial(Promise promise) {
    mainHandler.post(() -> {
      if (initialized) loadInterstitialInternal();
      promise.resolve(initialized);
    });
  }

  @ReactMethod
  public void loadRewarded(Promise promise) {
    mainHandler.post(() -> {
      if (!initialized) {
        promise.resolve(false);
        return;
      }
      loadRewardedInternal();
      promise.resolve(true);
    });
  }

  @ReactMethod
  public void showInterstitial(Promise promise) {
    final Impression measurement = new Impression();
    mainHandler.post(() -> {
      if (interstitialAd == null) {
        loadInterstitialInternal();
        promise.resolve(false);
        return;
      }

      Activity activity = usableActivity();
      if (activity == null) {
        promise.resolve(false);
        return;
      }
      InterstitialAd ad = interstitialAd;
      interstitialAd = null;
      ad.setAdEventListener(new InterstitialAdEventListener() {
        @Override
        public void onAdShown() {
          promise.resolve(true);
        }

        @Override
        public void onAdFailedToShow(@NonNull AdError adError) {
          promise.resolve(false);
          loadInterstitialInternal();
        }

        @Override
        public void onAdDismissed() {
          loadInterstitialInternal();
        }

        @Override
        public void onAdClicked() {}

        @Override
        public void onAdImpression(@Nullable com.yandex.mobile.ads.common.ImpressionData impressionData) {
          measurement.record("interstitial", impressionData);
        }
      });
      try {
        ad.show(activity);
      } catch (Exception error) {
        Log.e(TAG, "Interstitial ad failed to show", error);
        promise.resolve(false);
        loadInterstitialInternal();
      }
    });
  }

  @ReactMethod
  public void showAppOpen(Promise promise) {
    final Impression measurement = new Impression();
    mainHandler.post(() -> {
      // A failed preload must not leave this format unavailable for the rest
      // of the session. Prepare again at the next eligible foreground boundary.
      if (appOpenAd == null) {
        loadAppOpenInternal();
        promise.resolve(false);
        return;
      }
      if (System.currentTimeMillis() - lastAppOpenShownAt < 120_000L) {
        promise.resolve(false);
        return;
      }
      Activity activity = usableActivity();
      if (activity == null) {
        promise.resolve(false);
        return;
      }
      AppOpenAd ad = appOpenAd;
      appOpenAd = null;
      ad.setAdEventListener(new AppOpenAdEventListener() {
        @Override
        public void onAdShown() {
          lastAppOpenShownAt = System.currentTimeMillis();
        }

        @Override
        public void onAdFailedToShow(@NonNull AdError adError) {
          promise.resolve(false);
          loadAppOpenInternal();
        }

        @Override
        public void onAdDismissed() {
          // Keep the app's foreground reward clock paused until the user returns.
          promise.resolve(true);
          loadAppOpenInternal();
        }

        @Override
        public void onAdClicked() {}

        @Override
        public void onAdImpression(@Nullable com.yandex.mobile.ads.common.ImpressionData impressionData) {
          measurement.record("open", impressionData);
        }
      });
      try {
        ad.show(activity);
      } catch (Exception error) {
        Log.e(TAG, "App open ad failed to show", error);
        promise.resolve(false);
        loadAppOpenInternal();
      }
    });
  }

  @ReactMethod
  public void isRewardedLoaded(Promise promise) {
    mainHandler.post(() -> promise.resolve(rewardedAd != null && !showing));
  }

  @ReactMethod
  public void showRewarded(Promise promise) {
    final Impression measurement = new Impression();
    mainHandler.post(() -> {
      if (showing) {
        promise.reject("already_showing", "A Yandex rewarded ad is already showing");
        return;
      }
      if (rewardedAd == null) {
        promise.reject("not_ready", "Yandex rewarded ad is not loaded");
        return;
      }
      Activity activity = usableActivity();
      if (activity == null) {
        promise.reject("no_activity", "No foreground activity is available for Yandex rewarded ad");
        return;
      }
      showing = true;
      rewardEarned = false;
      rewardAmount = 0;
      rewardCurrency = "";
      showProof = "yandex-" + UUID.randomUUID();
      showPromise = promise;
      showTimeout = () -> {
        if (showPromise == promise) finishShow(false, "timeout", "Rewarded ad did not close in time");
      };
      mainHandler.postDelayed(showTimeout, REWARDED_SHOW_TIMEOUT_MS);
      RewardedAd ad = rewardedAd;
      RewardedAdEventListener listener = new RewardedAdEventListener() {
        @Override
        public void onAdShown() {
          if (showPromise != promise) return;
          Log.d(TAG, "Rewarded ad shown");
          emit("shown", null);
        }

        @Override
        public void onAdFailedToShow(@NonNull AdError adError) {
          if (showPromise != promise) return;
          String message = adError.getDescription();
          Log.e(TAG, "Rewarded ad failed: " + message);
          emitError("failed_to_show", message);
          finishShow(false, "failed", message);
        }

        @Override
        public void onAdDismissed() {
          if (showPromise != promise) return;
          Log.d(TAG, "Rewarded ad closed");
          emit("closed", null);
          finishShow(rewardEarned, rewardEarned ? "" : "dismissed", "");
        }

        @Override
        public void onAdClicked() {
        }

        @Override
        public void onAdImpression(@Nullable com.yandex.mobile.ads.common.ImpressionData impressionData) {
          measurement.record("rewarded", impressionData);
        }

        @Override
        public void onRewarded(@NonNull Reward reward) {
          if (showPromise != promise || rewardEarned) return;
          rewardEarned = true;
          rewardAmount = reward.getAmount();
          rewardCurrency = reward.getType();
          Log.d(TAG, "Reward earned");
          WritableMap payload = Arguments.createMap();
          payload.putInt("amount", rewardAmount);
          payload.putString("currency", rewardCurrency);
          emit("reward", payload);
        }
      };
      try {
        ad.setAdEventListener(listener);
        ad.show(activity);
      } catch (Exception error) {
        Log.e(TAG, "Rewarded ad failed to show", error);
        if (showPromise == promise) {
          String message = error.getMessage();
          emitError("failed_to_show", message);
          finishShow(false, "failed", message == null ? "" : message);
        }
      }
    });
  }

  @Nullable
  private Activity usableActivity() {
    Activity activity = getCurrentActivity();
    return activity != null && !activity.isFinishing() && !activity.isDestroyed()
      && getReactApplicationContext().getLifecycleState() == LifecycleState.RESUMED
      ? activity : null;
  }

  private void loadRewardedInternal() {
    if (!initialized || loading || rewardedAd != null || adUnitId.isEmpty()) return;
    loading = true;
    Log.d(TAG, "Rewarded ad loading");
    emit("loading", null);
    try {
      if (rewardedAdLoader == null) {
        rewardedAdLoader = new RewardedAdLoader(getReactApplicationContext().getApplicationContext());
      }
      rewardedAdLoader.loadAd(new AdRequest.Builder(adUnitId).build(), new RewardedAdLoadListener() {
        @Override
        public void onAdLoaded(@NonNull RewardedAd ad) {
          loading = false;
          rewardedAd = ad;
          Log.d(TAG, "Rewarded ad loaded");
          emit("loaded", null);
        }

        @Override
        public void onAdFailedToLoad(@NonNull AdRequestError error) {
          loading = false;
          String message = error.getDescription();
          Log.e(TAG, "Rewarded ad failed: " + message);
          emitError("failed", message);
        }
      });
    } catch (Exception error) {
      loading = false;
      Log.e(TAG, "Rewarded ad failed", error);
      emitError("failed", error.getMessage());
    }
  }

  private void loadInterstitialInternal() {
    if (!initialized || interstitialLoading || interstitialAd != null) return;
    if (interstitialAdLoader == null) {
      interstitialAdLoader = new InterstitialAdLoader(
        getReactApplicationContext().getApplicationContext()
      );
    }
    interstitialLoading = true;
    try {
      interstitialAdLoader.loadAd(
        new AdRequest.Builder(INTERSTITIAL_AD_UNIT_ID).build(),
        new InterstitialAdLoadListener() {
          @Override
          public void onAdLoaded(@NonNull InterstitialAd ad) {
            interstitialLoading = false;
            interstitialAd = ad;
          }

          @Override
          public void onAdFailedToLoad(@NonNull AdRequestError error) {
            interstitialLoading = false;
            Log.e(TAG, "Interstitial ad failed to load: " + error.getDescription());
          }
        }
      );
    } catch (Exception error) {
      interstitialLoading = false;
      Log.e(TAG, "Interstitial ad load failed", error);
    }
  }

  private void loadAppOpenInternal() {
    if (!initialized || appOpenLoading || appOpenAd != null) return;
    if (appOpenAdLoader == null) {
      appOpenAdLoader = new AppOpenAdLoader(
        getReactApplicationContext().getApplicationContext()
      );
    }
    appOpenLoading = true;
    try {
      appOpenAdLoader.loadAd(
        new AdRequest.Builder(APP_OPEN_AD_UNIT_ID).build(),
        new AppOpenAdLoadListener() {
          @Override
          public void onAdLoaded(@NonNull AppOpenAd ad) {
            appOpenLoading = false;
            appOpenAd = ad;
          }

          @Override
          public void onAdFailedToLoad(@NonNull AdRequestError error) {
            appOpenLoading = false;
            Log.e(TAG, "App open ad failed to load: " + error.getDescription());
          }
        }
      );
    } catch (Exception error) {
      appOpenLoading = false;
      Log.e(TAG, "App open ad load failed", error);
    }
  }

  private void finishShow(boolean completed, String reason, String error) {
    Promise promise = showPromise;
    showPromise = null;
    if (showTimeout != null) {
      mainHandler.removeCallbacks(showTimeout);
      showTimeout = null;
    }
    showing = false;
    RewardedAd ad = rewardedAd;
    rewardedAd = null;
    if (ad != null) {
      try {
        ad.setAdEventListener(null);
      } catch (Exception failure) {
        Log.w(TAG, "Could not clear rewarded ad listener", failure);
      }
    }
    if (promise != null) {
      WritableMap result = Arguments.createMap();
      result.putBoolean("completed", completed);
      result.putString("proof", completed ? showProof : "");
      result.putInt("amount", rewardAmount);
      result.putString("currency", rewardCurrency);
      if (!reason.isEmpty()) result.putString("reason", reason);
      if (!error.isEmpty()) result.putString("error", error);
      promise.resolve(result);
    }
    loadRewardedInternal();
  }

  private void emit(String type, @Nullable WritableMap payload) {
    if (!getReactApplicationContext().hasActiveCatalystInstance()) return;
    if (payload == null) payload = Arguments.createMap();
    payload.putString("type", type);
    getReactApplicationContext()
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
      .emit(EVENT, payload);
  }

  private void emitError(String type, @Nullable String message) {
    WritableMap payload = Arguments.createMap();
    payload.putString("error", message == null ? "Unknown error" : message);
    emit(type, payload);
  }
}
