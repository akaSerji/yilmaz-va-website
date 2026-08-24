# Yılmaz VA — Scroll-Driven Marketing Site

A single-page marketing site for an e-commerce operations consultancy, built with **vanilla HTML, CSS and JavaScript** — no framework, no build step, no dependencies.

The centrepiece is a **scroll-scrubbed hero video**: the page pins a 15-second film and drives its playhead directly from scroll position, so the viewer physically controls the narrative rather than watching it autoplay.

![Hero sequence](docs/screenshots/hero-sequence.png)

---

## Why this exists

A solo consultant serving Turkish e-commerce sellers in US/EU markets needed a site that would not look like the dozens of templated VA sites in the same space. The brief was explicitly *anti-hype*: no countdown timers, no fabricated testimonials, no invented client logos. Everything on the page has to be defensible in a sales call.

---

## Technical highlights

### Scroll-scrubbed video

Rather than autoplaying, the hero video's `currentTime` is driven from the scroll offset inside a tall sticky track:

```js
const videoProgress = Math.min(progress / VIDEO_END, 1);
const targetTime = videoProgress * heroVideo.duration;
if (Math.abs(heroVideo.currentTime - targetTime) > 0.03) {
  heroVideo.currentTime = targetTime;
}
```

Two details make this feel smooth rather than janky:

- **Dense keyframes.** The delivered MP4 is encoded with a GOP of 5 frames instead of the usual 250. Arbitrary seeking only has to decode a handful of frames instead of several seconds' worth. This inflates file size but is the difference between fluid scrubbing and stutter.
- **Redundant-seek guard.** Some browsers re-decode on every `currentTime` assignment, even to an unchanged value, so writes below a threshold are skipped.

### Timing derived from the footage, not guessed

The four narrative beats are keyed to **measured timestamps** in the video rather than arbitrary scroll fractions. The source film was analysed frame-by-frame (brightness + inter-frame difference) to locate the gesture peaks, the whiteout, and the final held frame:

```js
const BEAT_TIMES = [0.00, 2.40, 5.80, 8.40];  // seconds into hero.mp4
const BADGE_REVEAL_TIME = 13.30;
const NAV_FLIP_TIME = 13.00;
```

Every derived value — beat boundaries, badge reveal, navigation colour inversion — recomputes from these constants, so re-timing the sequence means editing one array.

### Context-aware fixed navigation

The side navigation is `position: fixed`, so whatever sits behind it dictates whether its text must be light or dark. While the hero is on screen this is driven by the *footage brightness* (something CSS cannot know). Past the hero, it samples which section sits behind the nav's own vertical centre:

```js
const navRect = sideNav.getBoundingClientRect();
const probeY = navRect.top + navRect.height / 2;
const overDark = themedSections.some(sec => {
  const r = sec.getBoundingClientRect();
  return r.top <= probeY && r.bottom >= probeY;
});
sideNav.classList.toggle('on-light', !overDark);
```

Sections opt in with `data-theme="dark"`, so adding another dark section requires no JavaScript changes.

### Per-target scroll offsets

A single universal scroll rule doesn't work for in-page navigation. A `<section>` carries its own top padding, so any added offset just drags the *previous* section into view; an inner block has no such padding and needs breathing room. Targets therefore declare explicit offsets, with a balanced fallback:

```js
const SCROLL_OFFSETS = {
  booking: 0, about: 0, services: 0, process: 0, faq: 0,  // section heads: flush
  aboutIntro: 40, expertise: 0, packages: 60              // inner blocks
};
```

### Reduced-motion support

`prefers-reduced-motion` collapses the sticky track, disables scrubbing, renders the resolution beat statically, and stops the capacity indicator's pulse — with a separate code path so the nav's colour inversion still works when the scroll handler is bypassed.

---

## Design system

| Token | Value | Role |
|---|---|---|
| `--bg-warm` | `#F7F5F2` | Page background |
| `--text-ink` | `#211F1D` | Body text |
| `--accent-brass` | `#A9772F` | Primary accent |
| `--structural-slate` | `#37414C` | Dark sections, footer |
| `--highlight-gold` | `#E8C77E` | Reserved for dark-background accents |

Typography: **Big Shoulders Display** (headlines) · **Faculty Glyphic** (labels) · **IBM Plex Sans** (body) · **Asimovian** (navigation). All verified for Turkish diacritic coverage — ç, ğ, ı, İ, ö, ş, ü.

Spacing runs on an eight-step token scale (`--space-2xs` … `--space-section`) rather than ad-hoc values.

![Pricing](docs/screenshots/pricing.png)

![Process section](docs/screenshots/process-dark.png)

---

## Asset pipeline

Marketplace logos ship in two variants because raw brand assets don't survive arbitrary backgrounds. Pixel analysis showed Amazon's logo is ~79% near-black and TikTok Shop's ~85% — both would have been invisible on the dark hero chips. Reversed variants were generated programmatically, preserving brand accent colours:

- Amazon → white wordmark, orange swoosh retained (matches Amazon's official reversed lockup)
- TikTok Shop → luminance-inverted greyscale, cyan/magenta accents untouched
- Shopify → dark-wordmark variant for light cards (its stock wordmark is white)

The hero video is delivered as WebM (VP9) with an MP4 (H.264) fallback, both audio-stripped and `faststart`-flagged, at ~4.4 MB for 15 seconds.

![About section](docs/screenshots/about.png)

---

## Running it

No build step. Clone and open:

```bash
git clone https://github.com/<user>/yilmaz-va-website.git
cd yilmaz-va-website
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Opening `index.html` directly over `file://` mostly works, but a local server is recommended so video range-requests behave correctly.

---

## Project status

The front end is complete. Known remaining work:

- [ ] Form submissions are simulated client-side — needs wiring to a real endpoint / calendar booking flow
- [ ] Copy is Turkish-only; an English version is planned
- [ ] Logo assets are raster; vector tracing pending for print use

---

## Notes

Third-party marketplace logos (Amazon, Walmart, Etsy, TikTok Shop, Shopify) are the trademarks of their respective owners and appear here solely to indicate platform support.

Built by **Sercan Yılmaz** — Ankara, Türkiye.
