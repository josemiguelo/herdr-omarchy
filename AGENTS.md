# Agent notes

A personal version of [shafiqimtiaz/herdr-omarchy](https://github.com/shafiqimtiaz/herdr-omarchy) (the remote `upstream`), a Herdr layout. Where things live and how to test them: `DEVELOPMENT.md`. Before changing Herdr itself (layout, keys, mods), read `~/.config/herdr-app/AGENTS.md`.

- **What this version leaves out:** the mod manager, and every check for updates. When bringing in changes from `upstream`, leave them out again and read what the rest does before installing it.
- **Git:** commit or push only when the user asks for it in that turn. Edit in a worktree of its own under `all_worktrees/`, never in `all_worktrees/main`.
- **To see a change in Herdr:** `npm test`, `herdr-app check mods/<name>` for each changed mod, then `npm run install-layout`. Herdr reloads a mod when its files change.
- `gpui-kit.d.ts` and `jsconfig.json` under `mods/` are Herdr's, and git-ignored.
