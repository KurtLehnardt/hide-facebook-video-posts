# Hide Facebook Video Posts

A Chrome extension that hides every Facebook feed post containing a video. The whole post is hidden, not just the video. Photo and text posts are left alone.

A post is hidden when it contains:

- a video player
- a link to a Facebook video (`/watch`, `/videos/`, `/reel/`, `fb.watch`)
- a shared YouTube, Vimeo, TikTok, Dailymotion or Twitch link. Set `HIDE_EXTERNAL_VIDEO_LINKS` to `false` in `content.js` to keep these.

A video posted in a **comment** does not hide the post.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.

## How it works

Videos are found by the `<video>` element and by link URLs, not by Facebook's generated class names, so it works in any language.
