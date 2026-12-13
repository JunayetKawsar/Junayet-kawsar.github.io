# Junayet Kawsar (`JunayetKawsar`)

Personal static website built with a red-and-black arcade brutalist collage aesthetic, an animated canvas vector bloom, and modular vanilla HTML, CSS, and JavaScript.

## Structure

- `index.html` — Semantic page markup (Hero, Workspace Banner, Interactive Dossier, Direct Channels)
- `styles.css` — Red (#FF3038) / near-black (#101010) design tokens, responsive layout, and GPU-composited animations
- `script.js` — Dynamic `<canvas>` bloom, live pointer/clock telemetry, tab switching, and clipboard copy
- `assets/portrait.jpg` — Workspace banner portrait

## Local Preview

Open `index.html` directly or serve the folder with any static server:

```bash
python3 -m http.server 8080
# or
npx serve .
```

## Terminal CTF easter egg

Click `>_` (bottom-left) to open the terminal. Hidden hunt:

```
ls            list files (ls -a shows hidden)
cat <file>    read a fragment
decode --b64|--hex|--rev <text>   decode a fragment
answer <word> submit a fragment
ctf           start / hint / reset
```

3 fragments → final flag.

## GitHub Pages

Push to `JunayetKawsar/Junayet-kawsar.github.io` on the `main` branch (`/` root) to publish via GitHub Pages.

Once the repository is renamed to `JunayetKawsar.github.io`, the site is served at `https://junayetkawsar.github.io/`.
