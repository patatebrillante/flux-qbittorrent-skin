# Flux

A bold, fast alternative WebUI for [qBittorrent](https://www.qbittorrent.org/). It's one layout that works on a phone and on a 4K monitor. Plain HTML, CSS and JavaScript: no build step, no dependencies, and nothing is loaded from the internet.

![Flux on desktop](docs/screenshots/desktop.png)

<p>
  <img src="docs/screenshots/mobile.png" width="260" alt="Flux on a phone">
  <img src="docs/screenshots/mobile-details.png" width="260" alt="Torrent details on a phone">
</p>

**Live demo:** open `docs/index.html` (it runs against a fake in-browser API), or the GitHub Pages link in the repo sidebar if it's enabled.

## Features

- **Live list:** incremental `sync/maindata` updates, and every row fills up like its own progress bar. Choose cards or a compact table that drops columns gracefully on narrow screens.
- **Filters:** status, category, tag and tracker, each with counts. Plus full-text search and 12 sort keys.
- **Details:** overview, piece map, files with priorities, trackers (add or remove) and peers with country flags.
- **Adding torrents:** magnets or URLs, .torrent files from a file picker, dropped anywhere on the page, or a magnet link pasted anywhere. You can set category, tags, save path, sequential download and first/last pieces first.
- **Actions:** start, stop, force start, delete (with or without files), category, tags, move, rename, speed and ratio limits, sequential download, first/last pieces first, automatic management, super seeding, recheck, reannounce, queue order, and copy magnet link or hash.
- **Multi-select:** Cmd/Ctrl-click, Shift-click for ranges, or long-press on touch screens, with a floating bar for bulk actions.
- **Settings:** turtle mode (alternative speed limits) with its schedule, global limits, downloads, queueing, connection, and the Web UI's address, HTTPS, login, allowed networks and security options.
- **Look:** dark and light themes with 5 accent colours. On phones there are bottom tabs and sheets, and you can add it to your home screen (PWA manifest).
- **Keyboard:** `/` search · `n` add · `j`/`k` move · `Enter` details · `Space` start/stop · `x` select · `Del` delete · `d` density · `t` turtle mode · `,` settings · `?` help.

Works with qBittorrent 4.1+ (WebUI API v2), including 5.x's new start/stop endpoints, which are detected automatically.

<img src="docs/screenshots/desktop-light-compact.png" alt="Light theme, compact density">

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
