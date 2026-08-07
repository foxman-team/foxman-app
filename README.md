<p align="center">
  <img src="public/foxman-icon.png" alt="Foxman" width="120" height="120" />
</p>

<h1 align="center">Foxman</h1>

<p align="center">
  <em>Mock &amp; publish APIs.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS" />
  <img src="https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Linux" />
</p>

---

Desktop app scaffold under [foxman-team](https://github.com/foxman-team). Same stack as [Foxinal](https://github.com/foxinal-team/foxinal-app): Tauri 2, React 19, TypeScript, Vite, Tailwind v4, shadcn/ui.

Product features are not implemented yet — this repo is the empty shell with shared theme, UI primitives, scripts, and release CI.

---

## Build from source

```bash
git clone https://github.com/foxman-team/foxman-app.git
cd foxman-app
pnpm install
pnpm check           # TypeScript
pnpm tauri dev       # full app
pnpm tauri build     # installers under src-tauri/target/release/bundle/
```

You’ll need Node.js (LTS), [pnpm](https://pnpm.io/), Rust, and [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

---

## Stack

| | |
|---|---|
| Shell | Tauri 2 · Rust |
| Interface | React 19 · TypeScript · Vite · Tailwind · shadcn/ui |

---

<p align="center">
  <sub>Foxteam</sub>
</p>
