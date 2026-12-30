// The lit scan (ui/scan-echo.ts): what is read from the engine's records, what glows when, and what U marks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIT, perOre, readDeposits, ScanEcho, tagRise } from '../src/ui/scan-echo.ts';

const IRON = 8, COAL = 7;
const RIM = 24;
/** A deposit as the engine lists it: ore, tier, dx, dz, depth, band, units, minutes, rank, nth. */
const record = (ore, tier, dx, dz, nth) => [ore, tier, dx, dz, 20, 1, 1000 * (nth + 1), 5, 3, nth];
const shape = () => [6, 2, 3, 70, 0xd0703a, ...Array(RIM).fill(70)];

/** A stand-in for the engine: `list` is the latest scan. */
function fakeGame(list, { advanced = false, filter = 0 } = {}) {
  const g = {
    seq: 0, pings: 0, filter, list,
    ping() { g.seq++; g.pings++; },
    kept: () => g.list.filter((r) => !g.filter || r[0] === g.filter),
    scan_pings: () => g.pings,
    prospect_kind: () => (g.seq ? 1 : 0),
    prospect_seq: () => g.seq,
    scan_filter: () => g.filter,
    scan_range: () => 48,
    scan_detailed: () => advanced,
    prospect_origin: () => [100, 70, 100],
    prospect_records: () => Int32Array.from(g.kept().flat()),
    prospect_fields: () => 10,
    scan_shapes: () => Float32Array.from(g.kept().flatMap(shape)),
    scan_shape_fields: () => 5 + RIM,
    scan_wave: () => new Float32Array(48 * 13),
    scan_wave_spokes: () => 48,
    scan_blocks: (nth) => Int32Array.from([nth, 0, 0, 63]),
    scan_block_fields: () => 4,
    deposit_label: (ore, tier) => `${ore}/${tier}`,
  };
  return g;
}

const LIST = [record(COAL, 0, 40, 0, 0), record(IRON, 1, 10, 0, 1), record(IRON, 1, 0, 30, 2), record(COAL, 2, 3, 0, 3)];
const EYE = [100, 71, 100];

function scanned(options, list = LIST) {
  const g = fakeGame(list, options), echo = new ScanEcho(g);
  assert.equal(echo.update(0), false, 'nothing before the first scan');
  g.ping();
  assert.equal(echo.update(1000), true);
  return { g, echo };
}

test('records and shapes become deposits in the world', () => {
  const [d] = readDeposits(Int32Array.from(LIST[1]), 10, Float32Array.from(shape()), 5 + RIM, [100, 70, 100], () => 'Iron vein');
  assert.deepEqual([d.x, d.y, d.z], [110.5, 50.5, 100.5]);
  assert.deepEqual([d.radii, d.ground, d.colour, d.rim.length], [[6, 2, 3], 70, 0xd0703a, RIM]);
  assert.deepEqual([d.name, d.rank, d.nth, d.dist], ['Iron vein', 3, 1, 10]);
});

test('the card has one row an ore, its nearest vein or lode, never a nearer outcrop', () => {
  const rows = perOre(scanned().echo.deposits);
  assert.deepEqual(rows.map((r) => [r.best.ore, r.best.tier, r.best.dist, r.count]), [[IRON, 1, 10, 2], [COAL, 0, 40, 1]]);
  assert.equal(rows[0].units, 5000);
});

test('deposits light up as the wave reaches them, and fade at the end', () => {
  const { echo } = scanned();
  const [far, near] = echo.deposits;
  assert.equal(echo.glow(far, 1000, 40), 0);
  assert.ok(echo.glow(near, 1500, 10) > 0 && echo.glow(far, 1500, 40) === 0, 'the near one first');
  assert.equal(echo.glow(far, 4500, 40), 1);
  assert.ok(echo.glow(far, 6000, 40) < 1);
  assert.ok(LIT <= 6, 'dark within 6 seconds of the ping, so it is not in the way');
  for (const d of [far, near]) assert.equal(echo.glow(d, 7000, 10), 0);
  assert.ok(echo.frame(1100, EYE).wave, 'the wave runs');
  assert.equal(echo.frame(5000, EYE).wave, null);
  assert.equal(echo.frame(7000, EYE), null, 'nothing is drawn once it is out');
});

test('an outcrop only glows faintly, near by, without a beam', () => {
  const { echo } = scanned();
  const outcrop = echo.deposits[3];
  assert.ok(echo.glow(outcrop, 5000, 3) < 0.6);
  assert.equal(echo.glow(outcrop, 5000, 40), 0);
  assert.equal(echo.frame(5000, EYE).items.find((i) => i.deposit === outcrop).beam, false);
  assert.ok(!echo.candidates.includes(outcrop));
});

test('a second ping keeps what glows lit, and a late one starts over', () => {
  const { g, echo } = scanned();
  g.pings++; // G held: the same deposits, no new reading
  assert.equal(echo.update(6000), true);
  assert.equal(echo.glow(echo.deposits[0], 6000, 40), 1, 'still lit, not reborn');
  assert.ok(echo.lit(11_000), 'and lit for longer');
  g.ping();
  echo.update(60_000);
  assert.equal(echo.glow(echo.deposits[0], 60_000, 40), 0, 'dark until the new wave arrives');
});

test('Shift+U steps through veins and lodes, nearest first, round and round', () => {
  const { echo } = scanned();
  assert.equal(echo.tracked, null, 'nothing is marked by itself');
  const seen = [];
  for (let i = 0; i < 4; i++) {
    echo.next();
    seen.push(echo.tracked?.deposit.dist ?? null);
  }
  assert.deepEqual(seen, [10, 30, 40, 10]);
});

test('U takes a mark away again, looking at the deposit or at nothing', () => {
  const { echo } = scanned();
  for (const focus of [null, echo.deposits[0]]) {
    echo.focus = focus;
    echo.toggle();
    assert.equal(echo.tracked.deposit.dist, focus ? 40 : 10, 'with nothing looked at, the nearest');
    assert.ok(echo.chosen);
    echo.toggle();
    assert.deepEqual([echo.tracked, echo.chosen], [null, false]);
  }
});

test('U on another deposit moves the mark there in one press', () => {
  const { echo } = scanned();
  echo.toggle();
  echo.focus = echo.deposits[0];
  echo.toggle();
  assert.deepEqual([echo.tracked.deposit.dist, echo.chosen], [40, true]);
});

test('unmarking while looking for one ore goes back to the nearest by itself', () => {
  const { echo } = scanned({ filter: IRON });
  echo.next();
  echo.next();
  assert.deepEqual([echo.tracked.deposit.dist, echo.chosen], [30, true]);
  echo.toggle();
  assert.deepEqual([echo.tracked.deposit.dist, echo.chosen], [10, false]);
});

test('U marks the deposit looked at, which stays lit and marked through later scans', () => {
  const { g, echo } = scanned();
  echo.focus = echo.deposits[0];
  echo.toggle();
  assert.ok(echo.chosen && echo.tracked.deposit.dist === 40);
  assert.equal(echo.glow(echo.deposits[0], 90_000, 40), 1);
  assert.ok(echo.frame(90_000, EYE), 'it is drawn after the scan went out');
  g.ping();
  echo.update(100_000);
  assert.ok(echo.chosen && echo.tracked.deposit.dist === 40);
});

test('hidden, nothing is drawn or looked at, not even the marked one, but U and the pointer still work', () => {
  const { echo } = scanned();
  echo.hidden = true;
  echo.toggle();
  assert.equal(echo.tracked.deposit.dist, 10);
  assert.equal(echo.frame(1100, EYE), null, 'no wave either');
  assert.equal(echo.glow(echo.tracked.deposit, 4000, 10), 0);
  echo.look(4000, EYE, () => [400, 300], 800, 600);
  assert.equal(echo.focus, null);
  echo.hidden = false;
  assert.ok(echo.frame(4000, EYE), 'and it comes back when shown again');
});

test('looking for one ore points to the nearest by itself, an outcrop when there is nothing better', () => {
  const { echo } = scanned({ filter: IRON });
  assert.deepEqual([echo.tracked.deposit.dist, echo.chosen], [10, false]);
  const only = scanned({ filter: COAL }, [LIST[3]]).echo;
  assert.equal(only.tracked.deposit.tier, 2);
  assert.equal(only.frame(5000, EYE).items[0].beam, true);
});

test('the deposit nearest the crosshair is looked at; only an advanced scan opens its blocks', () => {
  for (const advanced of [false, true]) {
    const { echo } = scanned({ advanced });
    // A camera that sees the world along +x: 10 px a block sideways.
    const project = (x, y, z) => (x > 0 ? [400 + z * 10, 300 - y] : null);
    echo.look(5000, EYE, project, 800, 600);
    assert.equal(echo.focus.dist, 10);
    assert.equal(!!echo.frame(5000, EYE).blocks, advanced);
    echo.look(5000, EYE, () => [0, 0], 800, 600);
    assert.equal(echo.focus, null);
  }
});

test('tags stand higher over far deposits, within limits', () => {
  assert.ok(tagRise(0) > 1 && tagRise(30) > tagRise(12) && tagRise(500) === tagRise(100));
});
