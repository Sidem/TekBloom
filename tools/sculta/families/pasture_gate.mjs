// Pasture Gate (PASTURE_GATE, 1x1x1, every axis +-.5): a tubular steel gate on two square posts, and a feed trough of bent sheet in
// front. The stub rails at (+-.46, 0) meet a wood fence at z .20 and -.19.
// factory/process/model.rs draws the `feed` in the trough while there is some.
import {box, repeat, join} from '../components.mjs';
import {ends, plateX, rod, cone} from '../shapes.mjs';
import {lamp} from '../props.mjs';

export const block = 'PASTURE_GATE';
export const label = 'Pasture Gate';
export const tiers = 1;
export const budgetClass = 'common';

const TROUGH = [[-.350, -.410], [-.150, -.410], [-.088, -.330], [-.072, -.215], [-.104, -.215], [-.122, -.318], [-.166, -.372], [-.334, -.372], [-.378, -.318], [-.396, -.215], [-.428, -.215], [-.412, -.330]];

export const body = () => join(
  box('sill', [.94, .92, .060], [0, 0, -.470], 'cement', .04),
  ends((s, i) => join(
    box('post' + i, [.110, .110, .80], [s * .385, .06, -.04], 'timber_dark'),
    cone('postCap' + i, .085, .020, .050, [s * .385, .06, .385], 'steel', 4).replace(' | move', ' | rot(0,0,45) | move'),
    box('shoe' + i, [.140, .140, .080], [s * .385, .06, -.400], 'steel'),
    repeat(2, (k) => box('stub' + i + k, [.050, .090, .115], [s * .468, 0, k ? .20 : -.19], 'timber')),
    repeat(2, (k) => box('hinge' + i + k, [.050, .050, .040], [s * .315, .06, k ? .16 : -.22], 'steel')),
    plateX('troughEnd' + i, [[-.350, -.416], [-.150, -.416], [-.082, -.330], [-.062, -.205], [-.438, -.205], [-.418, -.330]], s * .300, .024, 'steel'),
  )),
  // The gate: a tube frame, four bars and a brace.
  ends((s, i) => rod('stile' + i, [s * .285, .060, -.300], [s * .285, .060, .260], .020, 'zinc', 8)),
  repeat(5, (k) => rod('bar' + k, [-.285, .060, -.290 + k * .135], [.285, .060, -.290 + k * .135], k === 4 ? .020 : .014, 'zinc', 6)),
  rod('brace', [-.275, .060, -.285], [.275, .060, .240], .012, 'zinc', 6),
  box('latch', [.070, .050, .050], [.300, .060, .020], 'poppy'),
  plateX('trough', TROUGH, 0, .60, 'zinc'),
);

export const parts = {lamp: lamp([.385, .002, .180], 'y', .028)};

export const attachments = {
  feed: {budgetClass: 'common', mesh: () => join(
    plateX('grain', [[-.345, -.350], [-.155, -.350], [-.128, -.245], [-.200, -.218], [-.300, -.222], [-.372, -.245]], 0, .565, 'grain'),
    repeat(5, (k) => rod('straw' + k, [-.20 + k * .10, -.30 + (k % 2) * .08, -.235], [-.14 + k * .10, -.22 - (k % 2) * .05, -.205], .008, 'straw', 4)),
  )},
};
