<div align="center">

# Omarchy for Herdr

**A [Herdr](https://herdr.dev) layout that looks like the [Omarchy](https://github.com/basecamp/omarchy) desktop.**

[View on Herdr](https://herdr.dev/layouts/shafiqimtiaz/herdr-omarchy/) · [Features](#features) · [Install](#install) · [Keys](#keys) · [What is inside](#what-is-inside) · [Development](#development)

![Omarchy layout in Herdr](preview.png)

</div>

The Omarchy desktop, rebuilt inside Herdr. Your terminals and coding agents sit in flat, square, bordered tiles that float over a wallpaper. Everything you need while agents work is on one screen: which spaces and agents are busy, how much AI quota is left, your files, your Git changes and the whole commit graph. It follows Omarchy closely, down to the themes, the wallpapers, the theme switcher and the keys.

> [!NOTE]
> A personal version of [shafiqimtiaz/herdr-omarchy](https://github.com/shafiqimtiaz/herdr-omarchy), from its commit `f07d103`. It has no mod manager and never looks for updates. It uses the fonts in Herdr's settings, and the Herdr theme Omarchy writes (`omarchy`) in light and dark. A `settings.json` with a mistake in it is never overwritten, and Ctrl+D in the picker doesn't close a tab. Its Git actions are more careful:
>
> - **Commit** takes what you staged, or every change when nothing is staged, and refuses while there are unresolved conflicts. A message you're typing stays with its folder.
> - **Pop** takes the latest stash only if it was made on the branch you're on: worktrees share their stashes.
> - **Remove worktree** closes the space once git has removed the worktree (on Windows, before), and never removes the repo's own checkout or, in a bare repo, its default branch's worktree.

## Highlights

- **Agents at a glance.** The sidebar lists every agent with its live status: working, needs you, done or idle. Tabs show each agent's icon, what it works on and a spinner while it runs. `alt-shift-up` and `alt-shift-down` step through every agent, and `alt-shift-left` and `alt-shift-right` jump to the next tab where one is working or waiting on you.
- **AI usage in the top bar.** The 5-hour and 7-day quotas of the agents on screen sit at the right of the bar, each with a small pie in its provider's color and the time left until it resets (`2h 30m`, `3d 4h`), as in Omarchy's agents panel; the 5-hour one comes first. Hover one for its name and when that is. The bar never shows an account's name or plan; the popup names each Claude profile. Antigravity shows the 5-hour and weekly limits of the model group `agy` is set to. Claude, Codex and Antigravity are always there, on screen or not (Claude and Codex once you have signed in): the `always` list in the `ai-usage` block's `content.props` in `layouts/omarchy.json` (`claude`, `codex`, `antigravity`). Click for every window.
- **Closed a tab by mistake? Bring it back.** `ctrl-alt-shift-t` reopens the last closed tab in the same place, with the same splits and sizes. Claude, Codex and pi come back in their own conversations, with their flags and profiles.
- **Git without leaving the window.** The side panel shows your changes with a diff (wrap long lines, drag the split), commits, pushes, pulls, stashes and switches or creates branches. One click opens the full commit graph, with branch lanes, labels and right-click menus for checkout, merge, rebase, reset and tags.
- **Omarchy's themes and wallpapers.** Every Omarchy theme ships with all of its wallpapers. The theme switcher is Omarchy 4's: big desktop previews, left and right to choose. A theme brings its own wallpaper, and `super-ctrl-w` cycles them. Light themes switch Herdr to light mode, dark ones back to dark. On Omarchy, Herdr follows the desktop wallpaper instead, including custom backgrounds; the wallpaper keys advance the desktop too. On Ubuntu (GNOME) and Windows, turn on Settings > Look > Desktop wallpaper to do the same; the wallpaper keys then leave your desktop alone. macOS keeps the theme wallpapers. Without an available desktop wallpaper, bundled theme wallpapers still work.
- **Omarchy's keys.** The layout uses Omarchy's own keys wherever GNOME leaves them free. `super-k` lists every key in plain English, grouped by type (spaces, tabs, panes, agents and more). Click a group to fold it, and the fold stays. The keys that came with the layout are set apart.
- **Made to be changed.** Settings > Layout sets the spacing, bar height, borders, corners and which parts show; **More room** shrinks everything around your terminals at once. Settings > Terminal sets line height, letter spacing, scroll speed, contrast and more. Click any key in the Keybindings list to change it, switch it off or undo.
- **Square dialogs that match.** The command palette, Settings, the go-to picker, notifications, right-click menus and a Keybindings list all share the same look.

For live Pi model usage, install the [Pi extension](extensions/herdr-ai-usage.ts) into `~/.pi/agent/extensions/` (or the profile’s `extensions/` directory), then run `/reload` in Pi. It tells Herdr which model is active in each pane. The bar shows the model and, where supported on the local default Pi profile, the provider account’s quota. It does not show per-model token spend.

OpenCode uses its original model-based OAuth route by default. To opt into Omarchy agents' cached Codex quota for an OpenAI OpenCode provider, add `usage_source: "omarchy"` to the `ai-usage` block's `content.props` in an existing `layouts/omarchy.json`, keeping `compact: true`:

```json
"props": { "compact": true, "usage_source": "omarchy" }
```

This reads only `~/.local/state/omarchy/agents/usage/codex.json`, maintained by Omarchy agents. It accepts a ready, non-stale cache fetched within 12 minutes and does not read OpenCode credentials, make a quota request, log in, or refresh the cache. It shows Omarchy's ChatGPT subscription; the account is not verified against OpenCode. Without the property, the original routing remains active.

## Features

- **Top bar**: the menu, sidebar, browser and search buttons and the current space on the left; AI usage and the window buttons on the right. The browser button opens [terminal-browser](https://terminal-browser.com/) on DuckDuckGo in a new Ghostty window, or your default browser if terminal-browser or Ghostty isn't installed.
- **Sidebar**: spaces and agents with their status. Hover a space or an agent to close it with its × button. One with an agent working or waiting on you asks for a second click. Resize the sidebar, or fold it into an icon rail. A space with a working agent moves to the top; turn off Auto-pin sessions under Settings > Look to keep the list stable. The footer opens Settings, Keybindings and Add machine.
- **Tabs**: agent icons, what each one works on, its status, and a close button on hover.
- **Side panel**: Files with colored icons, and Changes with the commit graph inside it.
- **Themes**: every Omarchy color theme, each with its wallpapers.

## Install

With Herdr open, from the repo:

```sh
npm run install-layout
```

It copies the layout, mods, themes and wallpapers to `~/.config/herdr-app`, removes files this repo no longer has from its own mods, and adds the keys you don't have yet. Run it again after a change. On Omarchy the layout uses the `omarchy` theme, which follows the desktop's; anywhere else, Catppuccin Latte in light mode and Catppuccin in dark. The layout file is copied only the first time, because Herdr writes your wallpaper and sizes to it: `npm run install-layout -- --layout` replaces it. `-- --check` only says whether an install would change something. Then `herdr-app do layout.switch --name omarchy` shows it; `ctrl-shift-l` changes between layouts.

> [!NOTE]
> Some mods use the network or run programs:
> - `omarchy-ai-usage` reads local login files for direct provider usage (Claude, Codex, Copilot, Kimi Code, OpenCode and Pi). For Antigravity it runs `agy usage --json` through your login shell, on the machine the pane runs on, and reads `agy`'s `settings.json` there for the selected model. With the explicit `usage_source: "omarchy"` option, OpenCode/OpenAI instead uses Omarchy agents' Codex quota cache; that subscription may differ from OpenCode's account. This cache route reads no credentials and makes no network request.
> - `omarchy-spaces`, `omarchy-files` and `omarchy-changes` run `git` in your folders. The commit graph in `omarchy-changes` also runs `find` to look for repos in a folder that is not one.
> - `omarchy-bar` starts Ghostty with `terminal-browser` through your shell for its browser button, or `xdg-open` if either is missing.

## Keys

`ctrl-shift-s` (`cmd-shift-s` on macOS) opens or closes the scratch terminal, in every layout. The keys below work only in the Omarchy layout. They follow Omarchy: its Herdr keymap and its desktop keys. Keys that GNOME already uses are left out. `super-k` lists every key.

| Key | Action |
| --- | --- |
| `alt-1` … `alt-9` | Go to tab 1 to 9 |
| `alt-left` / `alt-right` | Previous / next tab |
| `alt-up` / `alt-down` | Previous / next space |
| `alt-shift-left` / `alt-shift-right` | Previous / next tab with a working or blocked agent; every tab when no other has one |
| `alt-shift-up` / `alt-shift-down` | Previous / next agent |
| `ctrl-left` / `ctrl-right` / `ctrl-up` / `ctrl-down` | Move between panes |
| `super-return` | New terminal |
| `ctrl-alt-shift-t` | Reopen the last closed tab, with its agents resumed |
| `super-w` | Close the pane |
| `super-f` | Zoom the pane |
| `super-c` / `super-v` | Copy / paste |
| `super-alt-space` | Open the command palette (also `ctrl-shift-p`) |
| `super-shift-space` | Show or hide the top bar |
| `super-k` | Show every key binding |
| `super-ctrl-t` or `super-ctrl-shift-space` | Pick a theme |
| `super-ctrl-w` or `super-ctrl-space` | Change to the theme's next wallpaper |
| `ctrl-,` or `cmd-,` | Open Settings |
| `ctrl-shift-l` | Change to a different layout |

To change a key, open the Keybindings list, click the key and press the new one. Herdr tells you when another action already uses it. Installing again keeps your keys.

Left out because GNOME uses them: Omarchy Herdr's `ctrl-space` prefix (input method), `alt-esc` (cycle windows), `ctrl-alt-arrows` and `ctrl-alt-shift-arrows` (workspaces). Herdr's own `alt-h/j/k/l` still move between panes.

## What is inside

The repo has the same structure as a Herdr home folder:

| Path | Contents |
| --- | --- |
| `layouts/omarchy.json` | The layout: tile tree, sizes and spacing |
| `mods/` | One folder for each mod. Each mod installs on its own, with its own icons. It includes the layout's own notifications, terminal menu, go-to picker and add-machine dialog. |
| `themes/` | The Omarchy color themes |
| `backgrounds/omarchy/` | The wallpapers of each theme |
| `keys.json` | The layout keys |
| `RECIPE.md` | The full brief. An agent can build the layout again from it. |

## Development

Run the tests from the repo root. They use the Node test runner and need no install step:

```sh
npm test
```

Check each mod that you change:

```sh
herdr-app check mods/omarchy-settings
```

[`DEVELOPMENT.md`](DEVELOPMENT.md) shows which file to change for each part of the layout.

> [!TIP]
> Your edits in this repo do not change the copy in `~/.config/herdr-app`. Copy the changed files there to see them in Herdr.

Closing the final tab or pane through Omarchy controls keeps its space open with a replacement shell in its latest folder. Explicit Close space still removes it. Typing `exit` and external terminal kills bypass this guard.
