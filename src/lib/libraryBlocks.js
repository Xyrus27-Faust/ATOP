// How many of a bracket's "Other entries" one tap on "Show more" reveals.
export const OTHERS_STEP = 10

/**
 * The e-library list as brackets (one LGU level of one category). `rows` arrive sorted by category, level,
 * standing and rank, so a bracket is a contiguous run. Each block splits into `tops` (winners and finalists,
 * always shown) and `others` (the rest who took part, collapsed behind a button).
 *
 * `weight` is what the block costs on a page: its top cards, plus one row for the collapsed button, or
 * every other card when they are all open (a search is active, so a hit is never hidden).
 */
export function buildBlocks(rows, expandAll = false) {
  const blocks = []
  for (const e of rows) {
    let b = blocks.at(-1)
    if (b?.number !== e.categoryNumber || b.bracket !== e.bracket) {
      b = { number: e.categoryNumber, name: e.categoryName, bracket: e.bracket, size: e.bracketSize, tops: [], others: [], weight: 0 }
      blocks.push(b)
    }
    ;(e.placement ? b.tops : b.others).push(e)
  }
  for (const b of blocks) {
    b.weight = Math.max(1, b.tops.length + (b.others.length ? (expandAll ? b.others.length : 1) : 0))
  }
  return blocks
}

/** One page of blocks: filled in order up to `limit` weight, never splitting a bracket across pages. */
export function pageBlocks(blocks, page, limit) {
  const pages = []
  let cur = []
  let used = 0
  for (const b of blocks) {
    if (cur.length && used + b.weight > limit) {
      pages.push(cur)
      cur = []
      used = 0
    }
    cur.push(b)
    used += b.weight
  }
  if (cur.length) pages.push(cur)
  const count = Math.max(1, pages.length)
  const at = Math.min(Math.max(1, page), count)
  return { page: at, pages: count, blocks: pages[at - 1] ?? [] }
}

/** Blocks of one page back into category groups, in order, for the category header. */
export function byCategory(blocks) {
  const cats = []
  for (const b of blocks) {
    let c = cats.at(-1)
    if (c?.number !== b.number) {
      c = { number: b.number, name: b.name, blocks: [] }
      cats.push(c)
    }
    c.blocks.push(b)
  }
  return cats
}
