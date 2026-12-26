// Pure logic for index.html. Plain script (not a module): file:// pages can't load ES modules.

// polymarket.com event URL (any locale prefix, query, trailing market part) or bare slug -> event slug, else null.
function slugFromInput(text) {
  const s = String(text).trim().toLowerCase();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?polymarket\.com\/(?:[^/?#]+\/)?event\/([a-z0-9-]+)(?=[/?#]|$)/);
  if (m) return m[1];
  return /^[a-z0-9-]+$/.test(s) ? s : null;
}

// Open markets with a price. Shown: Yes >= 1%. Hidden: the rest.
// ladder = markets end on different dates (e.g. "ceasefire through X?") -> sort by date, else by price.
function pickMarkets(event) {
  const open = [];
  for (const m of event.markets || []) {
    if (!m.active || m.closed || !m.outcomePrices || !m.clobTokenIds) continue;
    open.push({
      label: m.groupItemTitle || m.question,
      price: Number(JSON.parse(m.outcomePrices)[0]),
      token: JSON.parse(m.clobTokenIds)[0],
      endDate: m.endDate,
      opened: Date.parse(m.startDate) / 1000, // unix seconds; NaN when missing
    });
  }
  const shown = open.filter((m) => m.price >= 0.01);
  const hidden = open.filter((m) => m.price < 0.01).sort((a, b) => b.price - a.price);
  const ladder = new Set(shown.map((m) => m.endDate)).size > 1;
  shown.sort(ladder ? (a, b) => a.endDate.localeCompare(b.endDate) : (a, b) => b.price - a.price);
  return { shown, hidden, ladder };
}

// history = [{t: unix seconds, p: price}], non-empty. The point closest to time t.
function nearest(history, t) {
  let best = history[0];
  for (const h of history) if (Math.abs(h.t - t) < Math.abs(best.t - t)) best = h;
  return best;
}

// Current minus the price 24h before nowSec. Quiet markets have gaps, so that is the last point at or before then
// (the price still in effect); else the first point if it is within 3h after; else null (history too short).
function change24h(history, current, nowSec) {
  const target = nowSec - 86400;
  const best = history.filter((h) => h.t <= target).pop() || history[0];
  return !best || best.t - target > 3 * 3600 ? null : current - best.p;
}

// Price at the start of a range: the point nearest fromSec. Null when the market opened after fromSec
// (no price then; its first point is the 50/50 launch quote, not a trade) or there is no history.
function startPoint(history, fromSec, openedSec) {
  return !history.length || openedSec > fromSec ? null : nearest(history, fromSec);
}

if (typeof module !== 'undefined') module.exports = { slugFromInput, pickMarkets, change24h, startPoint };
