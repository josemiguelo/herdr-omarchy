import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, theme, run, window, props, layout, shared, setShared, focused, home, nextCommand, settings, watchFolder, agents, panes, terminals, openOverlay, closeOverlay, notify } from "herdr";
import { matchWallpaper, nextWallpaper, desktopDirectory, setZoomBorder, ZOOM_BORDER } from "./wallpaper.js";
import { alive, assign, destinations, visit } from "./go.js";

// space id -> { agents, worktrees }: the address of each number in the switcher.
const SLOTS = "omarchy-bar.slots";

const own = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// Same toggle as omarchy-chrome's header: the rail goes by width.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  const narrow = (width ?? Infinity) < 160;
  if (!narrow) setShared("sidebar.width", width);
  setShared("sidebar.collapsed", !narrow);
  run("layout.resize", { id: "sidebar", px: narrow ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

export default class OmarchyBar extends View {
  init(_props, cx) {
    // The bar is in the layout twice; one copy takes the key.
    if (props()?.part !== "left") return;
    // space id -> where the person has been in it (go.js).
    this.trails = {};
    // Each step touches cx, so a reloaded bar's old loop ends instead of eating the key.
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "next-wallpaper") await nextWallpaper();
        // Settings sends this when "Desktop wallpaper" is switched.
        if (command === "match-wallpaper") await matchWallpaper(settings().theme);
        this.go(command);
        cx.notify();
      }
    });
    cx.spawn(async (cx) => {
      for (;;) {
        await watchFolder(desktopDirectory()).catch(() => cx.sleep(60000));
        await cx.sleep(300);
        await matchWallpaper(settings().theme);
        cx.notify();
      }
    });
    cx.spawn(async (cx) => {
      for (;;) {
        await cx.sleep(60000);
        await matchWallpaper(settings().theme);
        cx.notify();
      }
    });
  }

  render() {
    const t = theme();
    const part = props()?.part;
    const row = h_flex().id(`omarchy-${part}`).size_full().items_center().bg(t.chrome).text_size(12).text_color(t.muted).overflow_hidden();
    if (part === "right") return this.right(row, t);
    return this.left(row, t);
  }

  // Numbers the shown space's agents and worktrees, and notes where the focus is.
  track(list) {
    const space = list.find((s) => s.active);
    if (!space) return null;
    const to = destinations(space, { agents: agents(), panes: panes(), terminals: terminals() });
    const saved = shared(SLOTS) ?? {};
    const slots = { agents: assign(saved[space.id]?.agents, to.agents), worktrees: assign(saved[space.id]?.worktrees, to.worktrees) };
    const open = new Set(list.map((s) => s.id));
    const next = { ...Object.fromEntries(Object.entries(saved).filter(([id]) => open.has(id))), [space.id]: slots };
    if (JSON.stringify(next) !== JSON.stringify(saved)) setShared(SLOTS, next);
    this.trails[space.id] = visit(this.trails[space.id], focused()?.terminal, to);
    return { trail: this.trails[space.id], slots, to };
  }

  // The switcher (omarchy-switcher), over the whole window; the same key closes it.
  openSwitcher(here) {
    if (this.switcher) return void closeOverlay(this.switcher);
    if (![...here.slots.agents, ...here.slots.worktrees].some(Boolean)) return void notify({ title: "No agents or worktrees in this space" });
    this.switcher = openOverlay({ mod: "omarchy-switcher", kind: "dialog", frame: "none", width: 1, height: 1, props: { ...here.trail } });
  }

  go(command) {
    if (command === "switch-closed") return void (this.switcher = null);
    const here = this.track(spaces());
    if (!here) return;
    if (command === "switch") return this.openSwitcher(here);
    // The switcher's pick.
    if (!command.startsWith("go-")) return;
    const address = command.slice(3);
    if (!alive(here.to, address)) return void notify({ title: "That terminal has closed" });
    if (this.switcher) closeOverlay(this.switcher);
    if (this.peek) closeOverlay(this.peek);
    this.peek = null;
    const pane = panes().find((p) => p.terminal === address)?.pane;
    if (pane) return void run("pane.focus", { pane });
    // A helper has no pane: the agents list's peek (omarchy-agents), over the tab.
    this.peek = openOverlay({ kind: "dialog", frame: "none", width: 0.8, height: 0.8, layout: {
      type: "column", border: { width: 2, color: "accent" }, background: "background", children: [
        { type: "block", size: { px: 34 }, content: { mod: "peek", props: { terminal: address } } },
        { type: "block", content: { terminal: address } },
      ],
    } });
  }

  fit(narrow, buttons) {
    this.narrow = narrow;
    this.buttons = buttons;
    const sizes = narrow
      ? [["bar-left", { weight: 1 }], ["ai-usage", { weight: 2 }], ["bar-right", { px: buttons ? 90 : 0 }]]
      : [["bar-left", { weight: 3 }], ["ai-usage", { weight: 2.5 }], ["bar-right", { px: buttons ? 90 : 0 }]];
    for (const [id, size] of sizes) {
      const current = find(layout(), id)?.size;
      if (current && (current.px !== size.px || current.weight !== size.weight)) run("layout.resize", { id, ...size });
    }
  }

  left(row, t) {
    const name = settings().theme;
    if (name !== this.theme) {
      this.theme = name;
      matchWallpaper(name);
    }
    const list = spaces();
    this.track(list);
    const zoomed = Boolean(list.find((s) => s.active)?.tabs.find((tab) => tab.active)?.zoomed);
    if (zoomed !== this.zoomed) {
      // First render only fixes a thick frame left over from a zoom when the app quit.
      if (zoomed || this.zoomed !== undefined || find(layout(), "main")?.content?.pane?.focus?.width === ZOOM_BORDER) setZoomBorder(zoomed);
      this.zoomed = zoomed;
    }
    const space = list.find((s) => s.active);
    const cwd = focused()?.cwd;
    const here = cwd ? (cwd === home() ? "~" : cwd.split("/").filter(Boolean).pop()) : null;
    const sep = () => div().flex_none().mx(10).text_color(t.border).child("│");
    // macOS draws its window buttons over this corner; leave them room.
    const w = window();
    // Toggling the system title bar adds or removes the bar's window buttons.
    const buttons = Boolean(w?.buttons);
    if (this.narrow !== undefined && buttons !== this.buttons) this.fit(this.narrow, buttons);
    return row.pl(w?.platform === "macos" && !w.fullscreen ? 76 : 4)
      .on_size_change((_size, cx) => {
        const narrow = globalThis.window.viewport_size().width < 1024;
        if (narrow !== this.narrow) {
          this.fit(narrow, buttons);
          cx.notify();
        }
      })
      .child(own(div().id("menu").flex_none().size(24).mr(6).flex().items_center().justify_center().cursor_pointer()
        .hover((s) => s.bg(t.hover)).on_click(() => run("mod.open", { name: "omarchy-palette" }))
        .text_color(t.accent).child(svg("mods/omarchy-bar/omarchy.svg").size(14))))
      .child(own(div().id("sidebar-toggle").flex_none().w(30).h_full().flex().items_center().justify_center().cursor_pointer().text_color(t.dim)
        .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(toggleSidebar)
        .child(svg("mods/omarchy-chrome/sidebar.svg").size(14))))
      .child(own(div().id("search").flex_none().w(30).h_full().flex().items_center().justify_center().cursor_pointer().text_color(t.dim)
        .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => run("mod.open", { name: "omarchy-picker" }))
        .child(svg("mods/omarchy-chrome/search.svg").size(14))))
      .when(Boolean(space), (el) => el.child(sep())
        .child(div().flex_none().text_size(14.5).font_semibold().text_color(t.foreground).child(space.name))
        // The focused terminal may have moved away from the folder its space was named after.
        .when(Boolean(here) && here !== space.name, (e) => e.child(div().flex_none().ml(8).text_size(13).text_color(t.muted).child(here)))
        .when(Boolean(space.branch), (e) => e.child(div().flex_none().ml(8).text_size(13).text_color(t.dim).child(space.branch)))
        .when(Boolean(space.machine), (e) => e.child(div().flex_none().ml(8).text_size(13).text_color(t.dim).child(`@${space.machine}`))));
  }

  right(row, t) {
    const w = window();
    const btn = (id, icon, cmd, danger) => own(
      div().id(id).flex_none().w(30).h_full().flex().items_center().justify_center().cursor_pointer().text_color(t.dim)
        .hover((s) => s.bg(danger ? t.blocked : t.hover).text_color(danger ? t.background : t.foreground))
        .on_click(() => run(cmd))
        .child(svg(`mods/omarchy-bar/${icon}.svg`).size(14)));
    return row.justify_end()
      .when(Boolean(w?.buttons), (el) => el
        .child(btn("wb-min", "win-min", "window.minimize"))
        .child(btn("wb-max", w.maximized ? "win-restore" : "win-max", "window.maximize"))
        .child(btn("wb-close", "win-close", "window.close", true)));
  }
}
