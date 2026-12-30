<p align="center">
  <img src="public/foxman-icon.png" alt="Foxman" width="120" height="120" />
</p>

<h1 align="center">Foxman</h1>

<p align="center">
  <em>Mock &amp; publish APIs.</em>
</p>

<p align="center">
  Local-first desktop mock server.<br />
  Projects stay on your machine — no account, no cloud sync.
</p>

<p align="center">
  <a href="https://github.com/foxman-team/foxman-app/releases/latest"><img src="https://img.shields.io/github/v/release/foxman-team/foxman-app?style=for-the-badge&color=2563eb&label=Download" alt="Download" /></a>
  &nbsp;
  <img src="https://img.shields.io/badge/macOS-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS" />
  <img src="https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Linux" />
</p>

<p align="center">
  <a href="https://github.com/foxman-team/foxman-app/releases/latest"><b>Download</b></a>
  ·
  <a href="#install">Install</a>
  ·
  <a href="#build-from-source">Build from source</a>
</p>

---

Desktop app under [foxman-team](https://github.com/foxman-team). Same stack as [Foxinal](https://github.com/foxinal-team/foxinal-app): Tauri 2, React 19, TypeScript, Next.js 16 static export, Tailwind v4, shadcn/ui. Foxman keeps a **blue** theme.

The shell includes theme, settings, app lock, projects with request collections, an HTTP and WebSocket client, and a local Mock Server. See [`ROADMAP.md`](ROADMAP.md) and [`docs/mock-server.md`](docs/mock-server.md).

Production ships as native Tauri installers on GitHub Releases. There is no Docker image.

---

## Install

Pick the build for your machine from the [latest release](https://github.com/foxman-team/foxman-app/releases/latest).

<table>
  <tr>
    <th align="left">Platform</th>
    <th align="left">Download</th>
  </tr>
  <tr>
    <td><b>macOS</b> · Apple Silicon</td>
    <td><code>foxman_*_aarch64.dmg</code></td>
  </tr>
  <tr>
    <td><b>macOS</b> · Intel</td>
    <td><code>foxman_*_x64.dmg</code></td>
  </tr>
  <tr>
    <td><b>Linux</b> · portable</td>
    <td><code>foxman_*_amd64.AppImage</code></td>
  </tr>
  <tr>
    <td><b>Linux</b> · Debian / Ubuntu</td>
    <td><code>foxman_*_amd64.deb</code></td>
  </tr>
  <tr>
    <td><b>Linux</b> · Fedora / RHEL</td>
    <td><code>foxman_*-*.x86_64.rpm</code></td>
  </tr>
</table>

### macOS

1. Download the DMG for your chip and open it.
2. Drag **foxman** into **Applications**.
3. Run once in Terminal (unsigned builds need this step):

```bash
xattr -cr /Applications/foxman.app
```

4. Open Foxman from Applications. If macOS still warns you, right-click → **Open** → **Open**.

### Linux

**AppImage**

```bash
chmod +x foxman_*_amd64.AppImage
./foxman_*_amd64.AppImage
```

**Package**

```bash
# Debian / Ubuntu
sudo dpkg -i foxman_*_amd64.deb

# Fedora / RHEL
sudo rpm -i foxman_*-*.x86_64.rpm
```

---

## Build from source

```bash
git clone https://github.com/foxman-team/foxman-app.git
cd foxman-app
pnpm install
pnpm typecheck
pnpm test
./dev.sh             # full app (or pnpm tauri dev)
pnpm tauri build     # installers under src-tauri/target/release/bundle/
```

You’ll need Node.js (LTS), [pnpm](https://pnpm.io/), Rust, and [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

Releases: `pnpm version:patch` (or `version:minor` / `version:major`) runs tests, bumps the version, tags `v*`, and pushes. CI then builds the installers.

---

## Stack

| | |
|---|---|
| Shell | Tauri 2 · Rust |
| Interface | React 19 · TypeScript · Next.js 16 · Tailwind · shadcn/ui |

In-app **Check for updates** points you at the GitHub release when a newer version is out.

---

<p align="center">
  <sub>Foxteam</sub>
</p>
