// content.js
// Hides every Facebook feed post that contains a video. Photo and text posts are left alone.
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

  // Every post has a "..." menu: "Actions for this post by <name>" on normal posts,
  // "Open menu for <advertiser> sponsored content" on ads. A post is the largest block
  // that contains exactly one of these. Add translations here if needed.
  const POST_MENU_SELECTOR = [
    '[aria-haspopup="menu"][aria-label^="Actions for this post"]',
    '[aria-haspopup="menu"][aria-label^="Open menu for"][aria-label$="sponsored content"]',
  ].join(',');

  // Links that point at a Facebook video. Matched on the URL, not class names.
  function isFacebookVideoUrl(url) {
    if (url.hostname === 'fb.watch') return true;
    if (!/(^|\.)facebook\.com$/.test(url.hostname)) return false;
    const p = url.pathname;
    return (/^\/watch\/?$/.test(p) && url.searchParams.has('v')) ||
           /\/videos\//.test(p) ||
           /^\/reel\/\d+/.test(p) ||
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

  // Comments are role="article" nested inside another role="article".
  // A video inside a comment should not hide the whole post.
  function isInsideComment(el) {
    const article = el.closest('[role="article"]');
    return !!(article && article.parentElement && article.parentElement.closest('[role="article"]'));
  }

  // Climb from `el` until the next block up holds two or more post menus:
  // that block is the list of posts, so the block below it is exactly one post.
  // Returns null (hide nothing) if no such edge is found.
  function findPost(el) {
    let node = el;
    for (let depth = 0; node && node.parentElement && depth < 60; depth++) {
      const parent = node.parentElement;
      if (parent === document.body || parent.getAttribute('role') === 'main') return null;
      if (parent.querySelectorAll(POST_MENU_SELECTOR).length >= 2) {
        // Safety: never hide something that itself holds more than one post
        return node.querySelectorAll(POST_MENU_SELECTOR).length <= 1 ? node : null;
      }
      node = parent;
    }
    return null;
  }

  // Returns true when finished with this element (hidden, or deliberately skipped).
  function hidePostOf(el) {
    if (isInsideComment(el)) return true;
    const post = findPost(el);
    if (!post) return false; // feed not loaded far enough yet: try again on the next pass
    post.style.setProperty('display', 'none', 'important');
    // Pause anything that already started playing
    post.querySelectorAll('video').forEach(v => { try { v.pause(); v.muted = true; } catch (e) {} });
    return true;
  }

  function hideVideoPosts() {
    document.querySelectorAll(PLAYER_SELECTOR).forEach(el => {
      if (el.dataset.videoDone) return;
      if (hidePostOf(el)) el.dataset.videoDone = '1';
    });

    document.querySelectorAll('a[href]').forEach(a => {
      if (a.dataset.videoDone) return;
      // Remember the href we checked: Facebook sometimes fills in or rewrites hrefs later.
      const href = a.getAttribute('href');
      if (a.dataset.videoHref === href) return;
      if (!isVideoLink(a)) { a.dataset.videoHref = href; return; }
      if (hidePostOf(a)) a.dataset.videoDone = '1';
    });
  }

  // Debounce: Facebook mutates the DOM constantly
  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(hideVideoPosts, 150);
  }

  hideVideoPosts();
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
})();
