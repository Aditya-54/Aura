# Aura

A calm, beat-reactive late-night music visualizer for **Spotify**.

<table>
  <tr>
    <td><img src="screenshots/anime-run.jpg" alt="Anime Run with synced lyrics and album-art colors" width="100%" /></td>
    <td><img src="screenshots/twilight-meteor.jpg" alt="Twilight Meteor scene with Halo visualizer" width="100%" /></td>
    <td><img src="screenshots/hd-audio-fx.jpg" alt="Beat and HD Earphone Audio FX panel" width="100%" /></td>
  </tr>
</table>

## What’s Inside
- **11 animated scenes** — Aurora, Rainy Window, Galaxy, Fireflies, Ocean Waves, Neon Pulse, Starfield, Sakura Night, Twilight Meteor, Anime Run, Night Train
- **Real-time beat & bass FX** — Bars, Halo, Wave, beat ripples, Goosebump FX, live BPM meters
- **HD Earphone Enhancer** — Sub-bass punch, vocal clarity, 3D hall space, **8D Orbit Auto-Pan**
- **Synced lyrics & colors** — LRCLIB synced lyrics with timing shift (`−0.5s` / `+0.5s`) + automatic album-art color matching
- **Night work tools** — Clock, 25/5 focus timer, to-do list, ambient Rain / Cafe / Fireplace / Vinyl sounds
- **Clean Screen (`H`)** & **Fullscreen (`F`)**

---

## Run Locally

Requires **Node.js 18+**.

```bash
git clone https://github.com/Aditya-54/Aura.git
cd Aura
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in Chrome or Edge.

---

## Auto-Detect Spotify Songs (No API Key)

Works with **Spotify Free & Premium** with zero Developer account setup:

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `extension/` folder
4. Refresh `open.spotify.com` and Aura

---

## Live Beat Visuals & HD Audio

1. Play music in your **Spotify** tab
2. Click **Audio** in Aura → select the Spotify tab → enable **Also share tab audio**
3. Optional: open **FX** → toggle **Earphone HD Enhancer** ON *(right-click the Spotify tab → **Mute site** to avoid echo)*

---

## Optional: Official Spotify PKCE Login

Spotify Developer apps require **Premium** and allow up to **5 allowlisted users** in Development mode.

1. Create an app at https://developer.spotify.com/dashboard
2. Add Redirect URI: `http://127.0.0.1:5173/callback` *(never `localhost`)*
3. Copy `.env.example` → `.env` and add `VITE_SPOTIFY_CLIENT_ID`, or paste it inside **Music → Spotify**

---

## Shortcuts
- `H` — Clean Screen (hide all UI & lyrics)
- `F` — Fullscreen
- `Esc` — Close panels / exit Clean Screen

---

## Future Plans
- YouTube & YouTube Music auto-sync, link paste, and autoplay controls
- Listen Together rooms & live chat (`VITE_ENABLE_ROOMS=true`)
- Public deployment (static web app + optional hosted room server)
- Romanized / sing-along lyrics for non-English & anime tracks
