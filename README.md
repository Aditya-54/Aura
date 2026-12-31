# Aura 🌙

A calm, beat-reactive music visualizer for **Spotify**, made for late nights.

I've already built the core: scenes, lyrics, audio effects and focus tools. **If you like it and want to add something, you're welcome to.** Fork it, build your idea and open a pull request.

<table>
  <tr>
    <td><img src="screenshots/anime-run.jpg" alt="Anime Run with synced lyrics" width="100%" /></td>
    <td><img src="screenshots/twilight-meteor.jpg" alt="Twilight Meteor with Halo visualizer" width="100%" /></td>
    <td><img src="screenshots/hd-audio-fx.jpg" alt="Audio FX panel" width="100%" /></td>
  </tr>
</table>

## Features
- **11 animated scenes:** Aurora, Rainy Window, Galaxy, Fireflies, Ocean Waves, Neon Pulse, Starfield, Sakura Night, Twilight Meteor, Anime Run, Night Train
- **Beat visuals:** Bars, Halo, Wave, ripples, Goosebump FX, live BPM
- **Earphone enhancer:** sub-bass, vocal clarity, 3D space, 8D auto-pan
- **Synced lyrics:** from LRCLIB, with timing shift and album-art colors
- **Night tools:** clock, 25/5 focus timer, to-do list, ambient sounds

## Quick Start
Requires **Node.js 18+**.

```bash
git clone https://github.com/Aditya-54/Aura.git
cd Aura
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in Chrome or Edge.

## Connect Spotify
**Option 1: Extension (no API key, Free or Premium)**
1. Open `chrome://extensions` or `edge://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `extension/` folder
4. Refresh Spotify and Aura

**Option 2: Official login (optional)**
Needs Premium on the developer account; Development mode allows up to 5 users.
1. Create an app at https://developer.spotify.com/dashboard
2. Add the redirect URI `http://127.0.0.1:5173/callback` (not `localhost`)
3. Copy `.env.example` to `.env` and set `VITE_SPOTIFY_CLIENT_ID`, or paste it in **Music → Spotify**

## Live Audio
1. Play a song in your Spotify tab
2. Click **Audio** in Aura, select that tab and enable **Also share tab audio**
3. Optional: turn on **FX → Earphone HD Enhancer**, and mute the Spotify site to avoid echo

## Shortcuts
`H` clean screen · `F` fullscreen · `Esc` close panels

## Want to Contribute?
Ideas that are open to pick up:
- YouTube and YouTube Music auto-sync
- Listen Together rooms with live chat
- Public deployment
- Romanized lyrics for non-English and anime songs
- New scenes and visualizers

Have another idea? Open an issue and let's talk.
