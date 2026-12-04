# Flux

Alternative WebUI for [qBittorrent](https://www.qbittorrent.org/). Works both on a phone and on a desktop. Plain HTML, CSS and JavaScript.

![Flux on desktop](docs/screenshots/desktop.png)

<p>
  <img src="docs/screenshots/mobile.png" width="260" alt="Flux on a phone">
  <img src="docs/screenshots/mobile-details.png" width="260" alt="Torrent details on a phone">
</p>

**Live demo:** open `docs/index.html` (it runs against a fake in-browser API) locally, or on the GitHub Pages [link](https://patatebrillante.github.io/flux-qbittorrent-skin/).

## AI Disclosure

This is a vibe-coded project.

## Features

- **Live list:** incremental `sync/maindata` updates, and every row fills up like its own progress bar. Choose cards or a compact table that drops columns gracefully on narrow screens.
- **Look:** dark and light themes with 5 accent colours. On phones there are bottom tabs and sheets, and you can add it to your home screen (PWA manifest).
- **Keyboard:** `/` search · `n` add · `j`/`k` move · `Enter` details · `Space` start/stop · `x` select · `Del` delete · `d` density · `t` turtle mode · `,` settings · `?` help.

Works with qBittorrent 4.1+ (WebUI API v2), including 5.x's new start/stop endpoints, which are detected automatically.

## Install

1. Download `flux-vX.Y.Z.zip` from [Releases](../../releases) and unzip it on the machine that runs qBittorrent. You get a `flux/` folder that contains `public/`.
   - Docker (linuxserver, hotio): put it inside the mounted config folder, e.g. `/config/flux`.
   - Bare metal: anywhere qBittorrent can read, e.g. `/opt/flux`.
2. In qBittorrent, go to **Options → Web UI → Use alternative WebUI** and set the files location to the **`flux` folder** (the parent of `public/`, not `public/` itself).
3. Reload the Web UI.

**Updating:** replace the folder's contents with the new release.
**Going back:** in Flux, open **Settings → Web UI** and switch off "Use this alternative Web UI". Or stop qBittorrent and set `WebUI\AlternativeUIEnabled=false` in `qBittorrent.conf`.

## Development

There's nothing to build. Serve `flux/public/` with any static server and open `index.html?demo` to use the built-in mock API:

```sh
cd flux/public && python3 -m http.server 8000
# open http://localhost:8000/?demo
```

`python3 scripts/build-demo.py` regenerates the single-file demo in `docs/`. Pushing a `v*` tag builds the release zip.

## License

[MIT](LICENSE)
