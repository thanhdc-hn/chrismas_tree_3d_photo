<div align="center">

# 🎄 Grand Luxury Tree

**Wave your hand and watch a Christmas tree made of thousands of particles burst into a nebula.**

[![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/three.js-r160-000000?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-hand%20tracking-00897b?style=flat-square)](https://developers.google.com/mediapipe)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

<img src="public/assets/og-image.png" alt="Grand Luxury Tree" width="820">

</div>

---

An interactive 3D Christmas tree that you control with your hands through a webcam. Hang your own photos on it, spin it with a wave, and save a picture with a V sign.

This is a React and TypeScript version of [gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo) by Timo8848, with extra gestures.

## 🚀 Run locally

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```bash
git clone https://github.com/thanhdc-hn/chrismas_tree_3d_photo.git
cd chrismas_tree_3d_photo
npm install
npm run dev
```

Then open `http://localhost:5173`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run dev:mobile` | Serves over HTTPS on your local network, so you can test on a phone. The certificate is self-signed, so the browser shows a warning first. |
| `npm run build` | Checks types and builds into `dist/` |
| `npm run preview` | Serves the built version |
| `npm test` | Runs the tests |

The hand model is downloaded from a CDN the first time, so gestures need an internet connection.

## 🎮 Controls

### 🖐️ Gestures

Press **Start** and allow camera access. The video is processed in your browser and never uploaded.

| Gesture | Effect |
| --- | --- |
| **Closed fist ✊** | Gathers the particles into a tree |
| **Open palm 🖐️** | Bursts into a nebula. Move your hand to turn the view. |
| **Index finger up ☝️** | Brings a random photo up close. Tilt the finger right for the next photo or left for the previous one, and keep it tilted to go on. A pinch 🤏 also opens a photo. |
| **Wave left or right 👋** | Spins the tree |
| **V sign ✌️** | Saves a picture after a 3-second countdown. <kbd>Esc</kbd> cancels it. |
| **Two hands 🤲** | Move them apart to zoom in, together to zoom out. Computers only; on a phone, pinch the screen. |

Hold a shape until the ring around your hand is full. Waves work with any hand shape.

### 🖱️ Mouse and keyboard

| Input | Effect |
| --- | --- |
| Drag | Rotate the view |
| Scroll | Zoom |
| <kbd>T</kbd> / <kbd>S</kbd> | Tree / scattered |
| <kbd>P</kbd> | Open or close a random photo |
| <kbd>←</kbd> / <kbd>→</kbd> | Previous / next photo while viewing one |
| <kbd>H</kbd> | Hide or show the interface |
| <kbd>C</kbd> | Hide or show the camera preview |
| <kbd>D</kbd> | Show hand-tracking numbers |
| <kbd>Esc</kbd> | Cancel the countdown or close the guide |

The camera is optional. Without it, the mouse and keyboard still work.

**Camera preview:** drag the **Size** slider to resize it, or press **Hide Camera**. Gestures keep working while it is hidden. The browser remembers both settings.

On iPhone and iPad, Safari may block the picture that a V sign saves. Press **Save Image** instead.

## 🖼️ Use your own photos

**In the page:** click **Select Files** or **Select Folder**. They replace the sample images, stay in your browser and are gone after a reload.

**In the project:** put them in `public/images/` and list the file names in `public/images/manifest.json`. You can copy `manifest.example.json` to start.

```json
["photo-01.jpg", "photo-02.jpg", "photo-03.png"]
```

Without a manifest, the app shows sample images. The tree holds up to 120 photos.

> ⚠️ Git ignores the photos in `public/images/`, but `npm run build` copies them into `dist/`. If you upload a `dist/` built on your computer, those photos become public.

## 🎉 Other occasions

| Address | What you see |
| --- | --- |
| `?year=2027` | **New Year:** the particles form the number |
| `?lunar=2027` | **Lunar New Year:** the number in red and gold, with falling apricot and peach blossoms |
| `?age=25` | **Birthday:** a cake with the age as candles. With `?age=` and no number, the candles are plain. |

In all of them an open palm sets off fireworks.

**New Year and Lunar New Year** show a countdown to midnight in the visitor's time zone. The last 10 seconds fill the screen, then the fireworks start by themselves. The date of Lunar New Year follows the Vietnamese calendar, for years from 1900 to 2199.

**On a birthday,** wave your hand to blow out the candles, or press **Blow Out**. Fireworks follow. Close your fist after an open palm, or press **Light Again**, to light them again.

## 💌 Greeting links

Click **Create Card**, or open [`/create/`](https://chrismas-tree-3d.netlify.app/create/). Pick an occasion, write a name and a message, then copy the link. Fields left empty do not appear on the card.

You can also write the link yourself:

```
https://chrismas-tree-3d.netlify.app/?year=2027&to=Lan&msg=Happy%20New%20Year!
```

The greeting also appears on saved pictures. Names are cut at 40 characters and messages at 200. Both are part of the link, so do not put anything private in them.

## ⚙️ Settings

| URL parameter | Effect |
| --- | --- |
| `?year=…`, `?lunar=…`, `?age=…` | Another occasion instead of Christmas |
| `?to=…&msg=…` | Shows a greeting; either one is enough |
| `?demo=1` | Cycles through tree, nebula and photo by itself, with no interface or camera |
| `?debug=1` | Shows hand-tracking numbers and errors, useful on phones |
| `?delegate=cpu\|gpu` | Where hand tracking runs. Phones default to `cpu`, computers to `gpu`. |
| `?quality=high\|medium\|low` | Forces a quality level instead of detecting one |

Colors, particle counts, zoom speed and gesture sensitivity are all in [`src/config.ts`](src/config.ts).

## 🌐 Deploy to Netlify

Import the repository in Netlify and choose the `main` branch. `netlify.toml` holds the build settings, so leave the rest as it is.

Every push to `main` then runs the tests, builds and publishes the site. If a test or the build fails, the previous version stays online.

## 📁 Project structure

```
index.html        main page and metadata
create/           the page that makes greeting links
public/           photos and static files, copied as they are
src/
  config.ts       all settings
  components/     React interface
  hooks/          keyboard shortcuts, guide, UI state
  state/          state shared by the interface and the scene
  three/          Three.js scene: tree, snow, photos, camera, image export
  services/       webcam, hand tracking, countdown capture
  core/           logic with no browser or Three.js code: hand shapes, waves, zoom
```

React handles only the interface. The scene and hand tracking run in their own loops, so they do not re-render React every frame.

## 📄 License

MIT, see [LICENSE](LICENSE). Based on the original work by [Timo8848](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo).
