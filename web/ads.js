/* Ads for the web-portal builds (roadmap 112): one small interface, one adapter per portal.

   The gentle-ad rules, enforced here and in the game:
   - Reward ads only when the player presses a "📺 Watch an ad" button. Nothing in the game calls ADS.reward() on its own;
     there are no interstitials / commercial breaks, no ads at start-up, after a fight, a dungeon or a pull.
   - The reward is given only when the portal says the ad finished; a failed, skipped or blocked ad gives nothing and costs
     nothing. The daily caps live in the game (Game.ad_reward), so a page reload cannot get around them.
   - Banners (only where the portal allows our own): a thin strip at the bottom, below the time buttons, whose space is
     reserved so it never covers a button, and on wide desktops a slot in the empty top-right margin. Both are removed during
     a fight led by hand, while a window or a slime card is open, and during the tutorial.
   - Sound is paused while an ad plays.

   The portal comes from window.SLIME_PORTAL (set by the portal build, tools/build_web.py --portal ...), or from ?ads=test
   for trying the buttons locally with a pretend ad. Anything else, including the GitHub Pages and offline editions, is "none":
   no ad buttons and no banners. */
const ADS = (() => {
  const q = (() => { try { return new URLSearchParams(location.search).get('ads'); } catch (e) { return null; } })();
  const want = window.SLIME_PORTAL || (q === 'test' ? 'test' : 'none');
  const wide = () => window.innerWidth >= 1640;                 // room for a 160 px column beside the 1280 px page
  const phone = () => window.innerWidth < 760;
  const bottomSize = () => phone() ? [320, 50] : [728, 90];
  let hooks = { mute() {}, unmute() {} };                        // the game's sound, set by ADS.init
  const quiet = (f) => (...a) => { try { return f(...a); } catch (e) { return undefined; } };

  /* Each adapter: init() -> Promise, rewardOK() -> bool, reward() -> Promise<bool>, banners: 'none' | 'bottom' | 'both',
     showBanner(slot, el, [w, h]), hideBanner(slot), loadingDone(), gameplay(on). banners may be a function, read after init. Every call is wrapped so a portal error
     can never break the game. */
  const adapters = {
    none: { init: async () => {}, rewardOK: () => false, reward: async () => false, banners: 'none' },

    /* A pretend portal for checking by hand: a 2-second "ad" with a Close button (closing early = a failed ad). */
    test: {
      init: async () => {}, rewardOK: () => true, banners: 'both',
      reward: () => new Promise((done) => {
        const d = document.createElement('div'); d.className = 'adtest';
        d.innerHTML = '<div><b>📺 Test ad</b><p>A real portal would show its ad here.</p><button class="btn small">Close early (no reward)</button></div>';
        document.body.appendChild(d);
        const end = (ok) => { clearTimeout(t); d.remove(); done(ok); };
        const t = setTimeout(() => end(true), 2000);
        d.querySelector('button').onclick = () => end(false);
      }),
      showBanner: (slot, el, [w, h]) => { el.innerHTML = `<div class="adtestbanner" style="width:${w}px;height:${h}px">test banner ${w}×${h}</div>`; },
      hideBanner: (slot, el) => { el.innerHTML = ''; },
    },

    /* CrazyGames HTML5 SDK v3 (the build adds https://sdk.crazygames.com/crazygames-sdk-v3.js). */
    crazygames: (() => {
      const sdk = () => window.CrazyGames && window.CrazyGames.SDK;
      return {
        init: async () => { await sdk().init(); },
        rewardOK: () => !!sdk() && sdk().environment === 'crazygames',
        reward: () => new Promise((done) => sdk().ad.requestAd('rewarded', {
          adStarted: () => {}, adFinished: () => done(true), adError: () => done(false),
        })),
        banners: () => sdk().environment === 'crazygames' ? 'both' : 'none',
        showBanner: (slot, el, [w, h]) => slot === 'side' ? sdk().banner.requestResponsiveBanner(el.id)
          : sdk().banner.requestBanner({ id: el.id, width: w, height: h }),
        hideBanner: (slot, el) => sdk().banner.clearBanner(el.id),
        loadingDone: () => sdk().game.loadingStop(),
        gameplay: (on) => on ? sdk().game.gameplayStart() : sdk().game.gameplayStop(),
      };
    })(),

    /* Poki: reward ads only (their rules forbid other ads inside the game). The build adds their v2 SDK script. */
    poki: {
      init: async () => { await window.PokiSDK.init(); },
      rewardOK: () => !!window.PokiSDK,
      reward: () => window.PokiSDK.rewardedBreak(() => {}).then((ok) => ok === true),
      banners: 'none',
      loadingDone: () => window.PokiSDK.gameLoadingFinished(),
      gameplay: (on) => on ? window.PokiSDK.gameplayStart() : window.PokiSDK.gameplayStop(),
    },

    /* Playgama Bridge (MSN Games and other sites through one SDK); its banners sit at the bottom only. */
    playgama: (() => {
      const ad = () => window.bridge.advertisement;
      let pending = null;
      return {
        init: async () => {
          await window.bridge.initialize();
          ad().on(window.bridge.EVENT_NAME.REWARDED_STATE_CHANGED, (state) => {
            if (!pending) return;
            if (state === 'rewarded') { pending.got = true; }
            if (state === 'closed' || state === 'failed') { const p = pending; pending = null; p.done(p.got && state === 'closed'); }
          });
        },
        rewardOK: () => !!window.bridge && ad().isRewardedSupported,
        reward: () => new Promise((done) => { pending = { done, got: false }; ad().showRewarded(); }),
        banners: () => ad().isBannerSupported ? 'bottom' : 'none',
        showBanner: () => ad().showBanner('bottom'),
        hideBanner: () => ad().hideBanner(),
        loadingDone: () => window.bridge.platform.sendMessage('game_ready'),
        gameplay: () => {},
      };
    })(),
  };

  const portal = adapters[want] ? want : 'none';
  let a = adapters[portal], ready = false, busy = false;
  const shown = { bottom: false, side: false };
  let wantT = null;
  const mode = () => { try { return ready ? (typeof a.banners === 'function' ? a.banners() : a.banners) || 'none' : 'none'; } catch (e) { return 'none'; } };

  const api = {
    portal,
    async init(h) {
      hooks = { ...hooks, ...(h || {}) };
      try { await a.init(); ready = true; } catch (e) { a = adapters.none; }   // no SDK, a blocker or an error: no ads at all
      document.documentElement.classList.toggle('ads-banner', mode() !== 'none');
    },
    /* Reward ads can be offered (the buttons show only then). */
    canReward: () => ready && !busy && !!quiet(a.rewardOK)(),
    busy: () => busy,
    /* Play one reward ad the player asked for. Resolves true only if the portal says it finished. */
    async reward() {
      if (!api.canReward()) return false;
      busy = true; api.banners(false); quiet(a.gameplay || (() => {}))(false); hooks.mute();
      let ok = false;
      try { ok = (await a.reward()) === true; } catch (e) { ok = false; }
      busy = false; hooks.unmute(); quiet(a.gameplay || (() => {}))(true);
      return ok;
    },
    loadingDone() { if (ready) quiet(a.loadingDone || (() => {}))(); if (ready) quiet(a.gameplay || (() => {}))(true); },
    /* Called after every render with whether banners may show now. Showing waits 1.5 s of calm, so opening and closing a
       window does not re-request a banner each time; hiding is at once. */
    banners(allowed) {
      if (mode() === 'none') return;
      const slots = [['bottom', true], ['side', mode() === 'both' && wide()]];
      clearTimeout(wantT);
      const hide = (slot) => { const el = document.getElementById('ad-' + slot); if (shown[slot] && el) { quiet(a.hideBanner)(slot, el); shown[slot] = false; el.hidden = true; } };
      if (!allowed || busy) { slots.forEach(([slot]) => hide(slot)); return; }
      wantT = setTimeout(() => slots.forEach(([slot, ok]) => {
        const el = document.getElementById('ad-' + slot);
        if (!el) return;
        if (!ok) return hide(slot);
        if (shown[slot]) return;
        el.hidden = false; shown[slot] = true;
        const r = quiet(a.showBanner)(slot, el, slot === 'side' ? [160, 600] : bottomSize());
        if (r && r.catch) r.catch(() => {});
      }), 1500);
    },
  };
  return api;
})();
