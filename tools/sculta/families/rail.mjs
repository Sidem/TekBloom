// Rail (RAIL, 1x1x1, every axis +-.5): a node's steel table, and the attachments factory/rail/curve.rs lays along a track
// that runs along y: `track`, one stretch .75 long with its bed and a sleeper (stretched to fit), `stub`, the short rails
// of a node without a track, and `signal`, a colour-light signal on a mast that stands a block to the side (+x), its foot at z -.45,
// clear of the cars (they need x within .56 of the track).
// Rails: top at z -.34, .36 apart. The bed's foot is as deep as the ground may drop under a track (z -1.52).
import {box, cyl, join, repeat} from '../components.mjs';
import {ends, corners, plateY, shell} from '../shapes.mjs';
import {ladder} from '../plant.mjs';

export const block = 'RAIL';
export const label = 'Rail';
export const tiers = 1;
export const budgetClass = 'common';

const GAUGE = .18;
/** A rail along y: a foot, a waist and a head. */
const rail = (n, x, long, mat = 'steel') => plateY(n, [[-.050, -.425], [.050, -.425], [.014, -.405], [.014, -.375], [.030, -.365], [.030, -.340], [-.030, -.340], [-.030, -.365], [-.014, -.375], [-.014, -.405]].map(([a, z]) => [x + a, z]), 0, long, mat);
const sleeper = (n, y) => join(
  shell(n, [[-.480, .64, .155, .015], [-.440, .64, .155, .015], [-.424, .62, .130, .015]], 'cement', [0, y, 0]),
  ends((s, i) => box(n + 'Chair' + i, [.130, .096, .018], [s * GAUGE, y, -.416], 'graphite')),
);

export const body = () => join(
  cyl('table', .42, .050, [0, 0, -.470], 'steel', 24),
  cyl('ring', .438, .024, [0, 0, -.480], 'graphite', 24),
  corners((x, y, i) => cyl('bolt' + i, .030, .018, [x * .265, y * .265, -.438], 'petrol', 8)),
);

export const attachments = {
  track: {budgetClass: 'common', mesh: () => join(
    plateY('bed', [[-.40, -.470], [-.50, -.570], [-.50, -1.520], [.50, -1.520], [.50, -.570], [.40, -.470]], 0, .86, 'cement'),
    ends((s, i) => rail('rail' + i, s * GAUGE, .77)),
    sleeper('sleeper', 0),
  )},
  stub: {budgetClass: 'common', mesh: () => join(
    ends((s, i) => rail('rail' + i, s * GAUGE, 1.20)),
    ends((s, i) => sleeper('sleeper' + i, s * .36)),
  )},
  signal: {budgetClass: 'common', mesh: () => join(
    box('foot', [.28, .28, .080], [0, 0, -.410], 'cement', .03),
    box('plate', [.18, .18, .024], [0, 0, -.360], 'steel'),
    cyl('mast', .036, 1.10, [0, 0, .19], 'zinc', 10),
    ladder('steps', [.075, 0], -.34, .60, 'y', 'steel', .20),
    cyl('mark', .042, .10, [0, 0, .10], 'poppy', 10),
    // The head: a backing plate, a lens under a hood both ways down the line, and a cable box.
    box('head', [.20, .10, .34], [0, 0, .840], 'graphite', .03),
    box('board', [.27, .024, .42], [0, 0, .840], 'petrol', .06),
    ends((s, i) => join(
      cyl('lens' + i, .066, .020, [0, s * .058, .860], 'lamp_warm', 14, 'y'),
      plateY('hood' + i, [[-.085, .850], [-.085, .920], [-.050, .955], [.050, .955], [.085, .920], [.085, .850], [.072, .850], [.072, .914], [.044, .941], [-.044, .941], [-.072, .914], [-.072, .850]], s * .105, .11, 'graphite'),
    )),
    box('case', [.10, .12, .16], [0, -.075, -.16], 'petrol', .01),
  )},
};
