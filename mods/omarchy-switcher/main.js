// The shown space's terminals as two rows of big cards: agents, then everything else. omarchy-bar opens it
// (its switch command), with where the person has been in `props()`, and goes to the card
// picked here. The numbers are the bar's, and stay when another card goes.
// Nothing here waits: Herdr's live data draws the cards, and the changed files, the one
// thing git has to say, fill in after.

import { surface } from "./ui.js";
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { agents, closeOverlay, exec, panes, props, run, shared, spaces, terminals, theme } from "herdr";
import { initials, press, repoName, settle, start } from "./pick.js";

const CARD = { width: 172, height: 164 }, GAP = 12, PAD = 20;
const BARS = ["▂▅▃", "▃▇▅", "▅▄▇", "▇▂▅", "▅▃▂", "▃▅▃"];
const WORDS = { working: "working", blocked: "needs you", done: "done", idle: "idle" };
const TILES = ["ansi4", "ansi5", "ansi6", "ansi2", "ansi3", "ansi1"];

// Herdr draws an image at the size its file says and then scales that, and these say 1em: a blur
// on a card. Copies of them that say 64, the size they show at (Antigravity's is blank at 256);
// any other agent has Herdr's own.
const LARGE = new Set(["claude", "codex", "antigravity"]);
const large = (icon) => {
  const name = icon.match(/^icons\/(.+)\.svg$/)?.[1];
  return LARGE.has(name) ? `mods/omarchy-switcher/icons/${name}.svg` : icon;
};

export default class Switcher extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.scrolls = [ScrollHandle.new(), ScrollHandle.new()];
    // Git folder -> how many files changed; null when git couldn't say.
    this.changed = {};
    this.state = start(this.rows(), props() ?? {});
    this.reveal();
    this.handle.focus();
    const machine = spaces().find((s) => s.active)?.machine ?? null;
    for (const folder of new Set(this.rows()[1].filter((c) => c.git).map((c) => c.folder))) {
      cx.spawn(async (cx) => {
        const r = await exec("git", ["--no-optional-locks", "status", "--porcelain"], { cwd: folder, on: machine, timeout: 5000 }).catch(() => null);
        this.changed[folder] = r?.code === 0 ? r.stdout.split("\n").filter(Boolean).length : null;
        cx.notify();
      });
    }
  }

  // The bar may open another only once this one is gone.
  close() {
    run("omarchy-bar.switch-closed");
  }

  rows() {
    const space = spaces().find((s) => s.active);
    const slots = shared("omarchy-bar.slots")?.[space?.id];
    if (!slots) return [[], []];
    const byAddress = new Map(terminals().map((t) => [t.address, t]));
    const reported = new Map(agents().map((a) => [a.address, a.status]));
    const paneOf = new Map(panes().map((p) => [p.terminal, p]));
    const cards = (list) => list.flatMap((address, i) => (address && byAddress.has(address) ? [{ address, number: i + 1, terminal: byAddress.get(address), pane: paneOf.get(address) }] : []));
    return [
      cards(slots.agents).map((c) => {
        const status = reported.get(c.address) ?? c.terminal.status;
        const program = c.pane?.program ?? c.terminal.program;
        // Claude Code's title starts with a spinner.
        const title = (c.pane?.title ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
        return { ...c, program, status: status === "error" ? "blocked" : status, name: c.pane ? program?.name ?? c.address : `↳ ${c.terminal.name ?? program?.name ?? c.address}`, about: !title || title === program?.name || title === c.address ? space.tabs.find((t) => t.id === c.pane?.tab)?.name ?? "" : title };
      }),
      cards(slots.others).map((c) => {
        const tab = space.tabs.find((t) => t.id === c.pane?.tab);
        const label = c.pane?.name || repoName(tab?.name || c.address, space.name);
        const program = c.pane?.program;
        const name = program?.name || label;
        // A tab nobody named is called after its program: its folder says more.
        const about = label === name ? c.pane?.cwd?.split("/").filter(Boolean).pop() ?? "" : label;
        return { ...c, program, name, about, folder: c.pane?.cwd, git: Boolean(c.pane?.cwd && c.pane.branch) };
      }),
    ];
  }

  // Scrolls a row that doesn't fit to its highlighted card.
  reveal() {
    this.rows().forEach((row, i) => {
      const at = row.findIndex((c) => c.address === this.state.at[i]);
      if (at >= 0) this.scrolls[i].scroll_to_item(at);
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  go(address) {
    this.dismiss();
    run(`omarchy-bar.go-${address}`);
  }

  status(t, status) {
    const color = status === "working" ? t.ansi14 ?? t.working : t[status] ?? t.dim;
    return h_flex().h(18).gap(6).items_center().text_size(12).text_color(status === "idle" ? t.dim : color)
      .when(status === "working", (el) => el.child(div().font_family("JetBrains Mono").text_size(11).frames(BARS, 160)))
      .when(status === "blocked" || status === "done", (el) => el.child(div().size(7).bg(color)))
      .child(WORDS[status] ?? "");
  }

  files(t, { folder, git }) {
    const n = git ? this.changed[folder] : undefined;
    const text = n === undefined ? "" : n === null ? "git failed" : n === 0 ? "clean" : `${n} changed`;
    return div().h(18).text_size(12).text_color(n ? t.foreground : t.dim).child(text);
  }

  card(t, c, row, i) {
    const on = this.state.row === row && this.state.at[row] === c.address;
    const waits = c.status === "blocked";
    const tile = t[TILES[(c.number - 1) % TILES.length]];
    // A program without an icon has its initials; an agent, an empty square.
    const picture = row === 1 && !c.program?.icon
      ? div().size(64).flex().items_center().justify_center().bg(tile).text_color(t.background).text_size(24).font_bold().child(initials(c.name))
      : !c.program?.icon ? div().size(64)
        : c.program.tint ? svg(c.program.icon).size(64).text_color(t.foreground) : image(large(c.program.icon)).size(64);
    return v_flex().id(`card-${c.address}`).relative().flex_none().w(CARD.width).h(CARD.height).items_center().cursor_pointer()
      // The thicker frame of the highlight takes its room from the padding, so nothing moves.
      .px(on ? 8 : 10).pt(on ? 16 : 18)
      .border(on ? 3 : 1).border_color(on ? t.accent : waits ? t.blocked : t.border)
      .bg(on ? t.selected : t.background)
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => this.go(c.address))
      .child(div().absolute().top(on ? 4 : 6).left(on ? 7 : 9).text_size(12).font_bold().text_color(on ? t.accent : t.dim).child(c.number <= 9 ? `${c.number}` : ""))
      .when(c.address === props()?.now, (el) => el.child(div().absolute().top(on ? 4 : 6).right(on ? 7 : 9).text_size(10.5).text_color(t.dim).child("here")))
      .child(picture)
      .child(div().mt(8).max_w(CARD.width - 24).truncate().text_size(14).font_semibold().text_color(t.foreground).child(c.name))
      .child(div().h(16).max_w(CARD.width - 24).truncate().text_size(11).text_color(t.muted).child(c.about))
      .child(row === 0 ? this.status(t, c.status) : this.files(t, c));
  }

  row(t, title, cards, row, none) {
    // A row can be wider than the window: its title counts what's out of sight.
    const waits = cards.filter((c) => c.status === "blocked").length;
    return v_flex().w_full().gap(8)
      .child(h_flex().gap(8).items_center().text_size(12)
        .child(div().font_semibold().text_color(this.state.row === row ? t.accent : t.dim).child(title))
        .when(cards.length > 0, (el) => el.child(div().text_color(t.muted).child(`${cards.length}`)))
        .when(waits > 0, (el) => el.child(h_flex().ml(8).gap(6).items_center().text_color(t.blocked)
          .child(div().size(7).bg(t.blocked)).child(`${waits} need${waits === 1 ? "s" : ""} you`)
          .child(div().px(4).border_1().border_color(t.border).text_size(10.5).text_color(t.dim).child("n")))))
      .child(h_flex().id(`row-${row}`).w_full().h(CARD.height).gap(GAP).overflow_x_scroll().track_scroll(this.scrolls[row])
        .children(cards.length ? cards.map((c, i) => this.card(t, c, row, i)) : [div().text_size(13).text_color(t.dim).child(none)]));
  }

  render() {
    const t = theme();
    const rows = this.rows();
    this.state = settle(this.state, rows);
    const most = Math.max(3, rows[0].length, rows[1].length);
    // The overlay is the whole window: the space around the cards closes it.
    return div().id("switcher").track_focus(this.handle).size_full().flex().items_center().justify_center().px(24)
      .on_mouse_down("left", () => this.dismiss())
      .on_key_down((e, cx) => {
        const did = press(this.state, this.rows(), e.key);
        if (!did) return;
        cx.stop_propagation();
        if (did.close) return this.dismiss();
        if (did.go) return this.go(did.go);
        this.state = did.state;
        this.reveal();
        cx.notify();
      })
      .child(surface(t, v_flex()).id("switcher-cards").w(most * CARD.width + (most - 1) * GAP + 2 * PAD + 4).max_w_full().p(PAD).gap(18)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .child(this.row(t, "AGENTS", rows[0], 0, "No agents in this space"))
        .child(this.row(t, "EVERYTHING ELSE", rows[1], 1, "Nothing else in this space")));
  }
}
