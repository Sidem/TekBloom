// The engine's map marks (`minimap_marks`, `world_map_marks`) as both maps and the map key draw them: the shape numbers
// (mirrors of the engine's `minimap/marks.rs`, held together by web/test/map-key.test.mjs) and `drawMark`. The player's own
// pins are pins.ts and pin-art.ts. To add a mark: its number and its branch in `drawMark` here, a category in map-filter.ts
// and a row in map-key-rows.ts.

/** Engine mark shapes (`minimap_marks`): a prospected deposit, a machine, ore seen at the surface, a site; the AI survey's guesses are `MARK_GUESS` plus 0 to 2 for how strong. */
export const MARK_DEPOSIT = 0;
export const MARK_MACHINE = 1;
export const MARK_ORE = 2;
export const MARK_SITE = 3;
export const MARK_GUESS = 4;
/** A satellite's footprint is `MARK_COVER` plus its kind; the colour field holds its reach in blocks. */
export const MARK_COVER = 8;
/** The footprints' colours by kind of satellite: survey, comms, power, science. */
export const COVER_TINTS = ['#f2c230', '#5ad1e0', '#f472b6', '#9be7ff'];
/** A long-distance pole's reach, shown while one is held; the colour field holds the reach in blocks. */
export const MARK_RANGE = 12;
/** A landing pad is `MARK_CHANNEL` and a pod launcher the next shape, both in their channel's colour; a launch site is
 * `MARK_LAUNCH`. */
export const MARK_CHANNEL = 16;
export const MARK_LAUNCH = 20;
/** A town is `MARK_TOWN` plus its state (`town_states`: 0 supplied, 1 stalled, 2 dormant), in its kind's colour. */
export const MARK_TOWN = 24;
/** A deposit with no ore left (a dark ring in the ore's colour, crossed out), and a miner whose deposit that is. */
export const MARK_DRY = 28;
export const MARK_DRY_MINER = 29;
/** The patch the first-steps tips send the player to: a flag on a ring, in the ore's colour. */
export const MARK_GOAL = 30;
/** A ruin seen through the telescope (engine `telescope.rs`): broken walls on a slab. */
export const MARK_RUIN = 31;
const TOWN_STALLED = 1;
const TOWN_DORMANT = 2;

/** `0xRRGGBB` as a CSS colour. */
export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** One engine mark at canvas point (x, y): a ringed dot, a square, a diamond, a hollow square or a house (a town); `px` is one map pixel,
 * `perBlock` the canvas pixels in one block (for a satellite's footprint, whose size is in blocks). */
export function drawMark(
  c: CanvasRenderingContext2D, x: number, y: number, color: number, shape: number, px: number, perBlock = px,
): void {
  c.fillStyle = hex(color);
  c.beginPath();
  if (shape === MARK_DRY || shape === MARK_DRY_MINER) {
    drawDry(c, x, y, color, shape === MARK_DRY_MINER, px);
    return;
  }
  if (shape === MARK_GOAL) {
    drawGoal(c, x, y, color, px);
    return;
  }
  if (shape === MARK_RUIN) {
    drawRuin(c, x, y, color, px);
    return;
  }
  if (shape >= MARK_TOWN) {
    drawTown(c, x, y, shape - MARK_TOWN, px);
    return;
  }
  if (shape >= MARK_CHANNEL) {
    drawSpaceMark(c, x, y, shape, px);
    return;
  }
  if (shape === MARK_RANGE) {
    // A dashed ring: where the next long-distance pole can stand and still link to this one.
    c.arc(x, y, color * perBlock, 0, 2 * Math.PI);
    c.setLineDash([6 * px, 4 * px]);
    c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    c.lineWidth = Math.max(1.5, px);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(x, y, 2.5 * px, 0, 2 * Math.PI);
    c.fillStyle = '#fff';
    c.fill();
    return;
  }
  if (shape >= MARK_COVER) {
    // A satellite's footprint (the colour field is its reach in blocks): a faint disc and ring.
    const tint = COVER_TINTS[shape - MARK_COVER] ?? '#ffffff';
    c.arc(x, y, color * perBlock, 0, 2 * Math.PI);
    c.globalAlpha = 0.07;
    c.fillStyle = tint;
    c.fill();
    c.globalAlpha = 0.5;
    c.strokeStyle = tint;
    c.lineWidth = Math.max(1.5, px);
    c.stroke();
    c.globalAlpha = 1;
    return;
  }
  if (shape >= MARK_GUESS) {
    // A faint ring, wider over more stained ground: a guess, not a find.
    c.arc(x, y, (4 + 2 * (shape - MARK_GUESS)) * px, 0, 2 * Math.PI);
    c.strokeStyle = hex(color);
    c.lineWidth = Math.max(1.5, px);
    c.globalAlpha = 0.55;
    c.stroke();
    c.globalAlpha = 1;
    return;
  }
  if (shape === MARK_SITE) {
    // A hollow square: the area, not a thing standing in it.
    c.rect(x - 3 * px, y - 3 * px, 6 * px, 6 * px);
    c.strokeStyle = hex(color);
    c.lineWidth = Math.max(2, 1.5 * px);
    c.stroke();
    return;
  }
  if (shape === MARK_DEPOSIT) {
    c.arc(x, y, 3.5 * px, 0, 2 * Math.PI);
    c.strokeStyle = '#fff';
  } else if (shape === MARK_MACHINE) {
    c.rect(x - 2 * px, y - 2 * px, 4 * px, 4 * px);
    c.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  } else {
    const r = 3.5 * px;
    c.moveTo(x, y - r);
    c.lineTo(x + r, y);
    c.lineTo(x, y + r);
    c.lineTo(x - r, y);
    c.closePath();
    c.strokeStyle = '#fff';
  }
  c.fill();
  c.stroke();
}

/** A ruin: three broken wall stubs of uneven height on a slab, dark-edged so they read on any ground. */
function drawRuin(c: CanvasRenderingContext2D, x: number, y: number, color: number, px: number): void {
  const base = y + 3 * px;
  for (const [dx, tall] of [[-4, 6], [-1, 3.5], [2, 5]]) c.rect(x + dx * px, base - tall * px, 2 * px, tall * px);
  c.rect(x - 5 * px, base, 10 * px, 1.5 * px);
  c.fillStyle = hex(color);
  c.fill();
  c.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  c.lineWidth = Math.max(1, 0.8 * px);
  c.stroke();
}

/** Where the tips send the player: a white-edged ring in the ore's colour with a flag standing in it, big enough to
 * find at a glance. */
function drawGoal(c: CanvasRenderingContext2D, x: number, y: number, color: number, px: number): void {
  const r = 6 * px;
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.lineWidth = Math.max(3, 2.5 * px);
  c.strokeStyle = '#fff';
  c.stroke();
  c.lineWidth = Math.max(1.5, 1.2 * px);
  c.strokeStyle = hex(color);
  c.stroke();
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 2.4 * r);
  c.lineWidth = Math.max(1.5, px);
  c.strokeStyle = '#fff';
  c.stroke();
  c.beginPath();
  c.moveTo(x, y - 2.4 * r);
  c.lineTo(x + 1.4 * r, y - 1.95 * r);
  c.lineTo(x, y - 1.5 * r);
  c.closePath();
  c.fillStyle = hex(color);
  c.fill();
  c.strokeStyle = '#fff';
  c.stroke();
}

/** A worked-out deposit (a dark disc ringed in the ore's colour) or a stopped miner (its square), crossed out in red. */
function drawDry(c: CanvasRenderingContext2D, x: number, y: number, color: number, miner: boolean, px: number): void {
  const r = (miner ? 2.5 : 4) * px;
  if (miner) c.rect(x - r, y - r, 2 * r, 2 * r);
  else c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = miner ? hex(color) : 'rgba(20, 20, 24, 0.85)';
  c.fill();
  c.strokeStyle = miner ? '#ef4444' : hex(color);
  c.lineWidth = Math.max(1.5, px);
  c.stroke();
  const k = r * 0.8;
  c.beginPath();
  c.moveTo(x - k, y - k);
  c.lineTo(x + k, y + k);
  c.moveTo(x + k, y - k);
  c.lineTo(x - k, y + k);
  c.strokeStyle = '#ef4444';
  c.lineWidth = Math.max(1.5, 1.2 * px);
  c.stroke();
}

/** A town as a house in its kind's colour (already set): ringed red while stalled, faded while dormant. */
function drawTown(c: CanvasRenderingContext2D, x: number, y: number, state: number, px: number): void {
  const w = 4 * px, wall = 3 * px, roof = 4 * px;
  c.moveTo(x - w, y + wall);
  c.lineTo(x - w, y - wall / 2);
  c.lineTo(x, y - wall / 2 - roof);
  c.lineTo(x + w, y - wall / 2);
  c.lineTo(x + w, y + wall);
  c.closePath();
  c.globalAlpha = state === TOWN_DORMANT ? 0.45 : 1;
  c.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  c.lineWidth = Math.max(1, px);
  c.fill();
  c.stroke();
  c.globalAlpha = 1;
  if (state !== TOWN_STALLED) return;
  c.beginPath();
  c.arc(x, y - px, 7.5 * px, 0, 2 * Math.PI);
  c.strokeStyle = '#ff4a3d';
  c.lineWidth = Math.max(2, 1.5 * px);
  c.stroke();
}

/** A launch site as a rocket (a tall triangle), a landing pad as a square and a pod launcher as a square with an arrow
 * up out of it. The fill colour (the channel's) is already set, so matching pads and launchers are easy to pick out. */
function drawSpaceMark(c: CanvasRenderingContext2D, x: number, y: number, shape: number, px: number): void {
  c.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  c.lineWidth = Math.max(1, px);
  if (shape === MARK_LAUNCH) {
    c.moveTo(x, y - 5 * px);
    c.lineTo(x + 3 * px, y + 4 * px);
    c.lineTo(x - 3 * px, y + 4 * px);
    c.closePath();
  } else {
    const s = 2.5 * px;
    c.rect(x - s, y - s, 2 * s, 2 * s);
    if (shape > MARK_CHANNEL) {
      c.moveTo(x, y - 6 * px);
      c.lineTo(x + s, y - s);
      c.lineTo(x - s, y - s);
      c.closePath();
    }
  }
  c.fill();
  c.stroke();
}
