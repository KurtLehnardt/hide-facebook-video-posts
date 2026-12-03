// content.js
// Hides every Facebook feed post that contains a video. Photo and text posts are left alone.
// Uses FBCore from core.js (loaded first, see manifest.json).
(function () {
  // Also hide posts that share a YouTube / Vimeo / etc. link (these play inline too).
  const HIDE_EXTERNAL_VIDEO_LINKS = true;

  // Video players, matched by tag, data attribute and aria-label rather than
  // Facebook's generated class names. Add translations of the labels if needed.
  const PLAYER_SELECTOR = [
    'video',
    '[data-video-id]',
    '[role="group"][aria-label="Video player"]',
    '[role="button"][aria-label="Play video"]',
  ].join(',');

  // Links that point at a Facebook video. Matched on the URL path, not class names.
  function isFacebookVideoUrl(url) {
    if (url.hostname === 'fb.watch') return true;
    if (!/(^|\.)facebook\.com$/.test(url.hostname)) return false;
    const p = url.pathname;
    return (/^\/watch\/?$/.test(p) && url.searchParams.has('v')) ||
           /^\/[^/]+\/videos\/(vb\.\d+\/)?\d+/.test(p) ||  // /<page>/videos/<id>
           /^\/videos\/\d+/.test(p) ||
           /^\/reel\/\d+/.test(p) ||
           /^\/share\/[vr]\//.test(p) ||                   // newer share links
           /^\/watch\/live\b/.test(p);
  }

  function isExternalVideoUrl(url) {
    const host = url.hostname.replace(/^www\.|^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' || host === 'vimeo.com' ||
           host === 'tiktok.com' || host === 'dailymotion.com' || host === 'twitch.tv';
  }

  // Facebook wraps outbound links as l.facebook.com/l.php?u=<real url>
  function realUrl(a) {
    try {
      let url = new URL(a.getAttribute('href'), location.origin);
      if (/^lm?\.facebook\.com$/.test(url.hostname) && url.searchParams.get('u')) {
        url = new URL(url.searchParams.get('u'));
      }
      return url;
    } catch (e) {
      return null;
    }
  }

  function isVideoLink(a) {
    const url = realUrl(a);
    if (!url) return false;
    return isFacebookVideoUrl(url) || (HIDE_EXTERNAL_VIDEO_LINKS && isExternalVideoUrl(url));
  }

  const players = FBCore.tracker(20);
  const links = FBCore.tracker(20);
  const checkedHref = new WeakMap(); // link -> href already found not to be a video

  // Returns true when finished with `el` (hidden its post, or out of scope).
  function handle(el) {
    if (FBCore.commentOf(el)) return true; // a video in a comment doesn't hide the post
    const r = FBCore.findFeedUnit(el);
    if (!r.done) return false;
    if (r.node) FBCore.hide(r.node);
    return true;
  }

  function run() {
    document.querySelectorAll(PLAYER_SELECTOR).forEach(el => {
      if (players.isDone(el)) return;
      if (handle(el)) players.markDone(el); else players.fail(el);
    });

    document.querySelectorAll('[role="main"] a[href]').forEach(a => {
      if (links.isDone(a)) return;
      // Facebook sometimes fills in or rewrites hrefs later, so re-check when it changes.
      const href = a.getAttribute('href');
      if (checkedHref.get(a) === href) return;
      if (!isVideoLink(a)) { checkedHref.set(a, href); return; }
      if (handle(a)) links.markDone(a); else links.fail(a);
    });
  }

  FBCore.watch(run);
})();
