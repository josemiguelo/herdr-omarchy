// What the switcher (omarchy-switcher) goes to in the shown space. Everything is a terminal address.

// The space's agents, in tab and pane order, each followed by its helpers (sub-agents without a
// pane), and every other terminal that has a pane.
export function destinations(space, { agents, panes, terminals }) {
  const tabs = new Set(space.tabs.map((t) => t.id));
  const here = panes.filter((p) => p.terminal && tabs.has(p.tab));
  const shown = new Set(panes.map((p) => p.terminal));
  const reporting = new Set(agents.map((a) => a.address));
  const seen = new Set();
  const helpers = (address) => terminals
    .filter((t) => t.parent === address && t.state === "live" && !shown.has(t.address) && !seen.has(t.address))
    .flatMap((t) => {
      seen.add(t.address);
      // A plain job reports no status, but may have started an agent.
      return [...(t.status ? [t.address] : []), ...helpers(t.address)];
    });
  return {
    agents: here.flatMap((p) => [...(reporting.has(p.terminal) ? [p.terminal] : []), ...helpers(p.terminal)]),
    others: here.filter((p) => !reporting.has(p.terminal)).map((p) => p.terminal),
    panes: here.map((p) => p.terminal),
  };
}

// Numbers stay: a closed one leaves its place free, and a new one takes the first free place.
export function assign(slots, live) {
  const out = (slots ?? []).map((a) => (live.includes(a) ? a : null));
  for (const a of live) {
    if (out.includes(a)) continue;
    const free = out.indexOf(null);
    if (free < 0) out.push(a);
    else out[free] = a;
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

export const alive = (to, address) => to.panes.includes(address) || to.agents.includes(address);

// The space's trail after the focus is on `address`: now, before it, and the last of each kind.
export function visit(trail, address, to) {
  if (!address || !alive(to, address) || trail?.now === address) return trail ?? {};
  return {
    now: address,
    // A terminal that closed isn't a place to go back to.
    back: alive(to, trail?.now) ? trail.now : trail?.back === address ? undefined : trail?.back,
    agent: to.agents.includes(address) ? address : trail?.agent,
    other: to.others.includes(address) ? address : trail?.other,
  };
}
