// Which card is highlighted. Rows are [agents, worktrees], each a list of { address, number }, and an agent's status.

const has = (row, address) => row.some((c) => c.address === address);

// Opens on the terminal the person was in before, so Enter goes back to it. Without one, on the
// other kind than the current terminal. `at` keeps each row's own place.
export function start(rows, { now, back, agent, worktree }) {
  const at = rows.map((row, i) => [back, [agent, worktree][i], row[0]?.address].find((a) => a && has(row, a)) ?? null);
  const other = has(rows[0], now) ? 1 : 0;
  const was = back === now ? -1 : rows.findIndex((row) => has(row, back));
  const row = was >= 0 ? was : rows[other].length ? other : 1 - other;
  // The current terminal is no place to go: its row starts beside it.
  if (at[row] === now) at[row] = step(rows[row], now, 1);
  return { row, at };
}

function step(row, address, by) {
  const i = row.findIndex((c) => c.address === address);
  return row[(Math.max(i, 0) + by + row.length) % row.length]?.address ?? null;
}

// A card that went away gives its highlight to the row's first, and an empty row to the other one.
export function settle(state, rows) {
  const at = rows.map((row, i) => (has(row, state.at[i]) ? state.at[i] : row[0]?.address ?? null));
  return { row: rows[state.row].length || !rows[1 - state.row].length ? state.row : 1 - state.row, at };
}

// The next agent that needs the person, after the highlighted one; from the worktrees, that one counts too.
function waiting(state, agents) {
  const from = Math.max(0, agents.findIndex((c) => c.address === state.at[0])) + (state.row === 0 ? 1 : 0);
  return [...agents.slice(from), ...agents.slice(0, from)].find((c) => c.status === "blocked");
}

const MOVES = { left: -1, h: -1, right: 1, l: 1 };
const ROWS = { up: 0, k: 0, down: 1, j: 1 };

// What a key does: { state }, { go: address }, { close: true }, or null for a key that isn't the switcher's.
export function press(state, rows, key) {
  if (key === "escape") return { close: true };
  if (key === "enter") return state.at[state.row] ? { go: state.at[state.row] } : null;
  if (key in ROWS) return { state: rows[ROWS[key]].length ? { ...state, row: ROWS[key] } : state };
  if (key === "tab") return { state: rows[1 - state.row].length ? { ...state, row: 1 - state.row } : state };
  if (key === "n") {
    const card = waiting(state, rows[0]);
    return { state: card ? { row: 0, at: [card.address, state.at[1]] } : state };
  }
  if (key in MOVES) return { state: { ...state, at: state.at.map((a, i) => (i === state.row ? step(rows[i], a, MOVES[key]) : a)) } };
  if (/^[1-9]$/.test(key)) {
    const card = rows[state.row].find((c) => c.number === Number(key));
    return card ? { go: card.address } : { state };
  }
  return null;
}

// "loadouts my-change" in the space "my-change" is "loadouts".
export function repoName(tab, space) {
  return tab.endsWith(` ${space}`) ? tab.slice(0, -space.length - 1) : tab;
}

// Two letters: "herdr-omarchy" is HO, "loadouts" LO.
export function initials(name) {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return ((words.length > 1 ? words[0][0] + words[1][0] : words[0]?.slice(0, 2)) ?? "?").toUpperCase();
}
