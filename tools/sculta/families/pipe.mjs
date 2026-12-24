// Pipe (PIPE): a round tube in its fluid's colour (water blue, steam orange) with a petrol joint collar.
// `body` is a straight length; a bend or junction is the `hub` ball with one `arm` per joined face, which pumps and
// outlets use too. Everything runs along Sculta Z (game +Y) and pipe_model.rs turns it onto its axis.
// Each piece stays within 72 triangles, so a distant run is drawn in full, not simplified (mesh-lod.ts).
// Water and steam on one network is a fault: the tube shows both colours and its collar lights red (status_lamp).
import {box, cyl, preview, join} from '../components.mjs';

export const block = 'PIPE';
export const label = 'Pipe';
export const tiers = 1;
export const budgetClass = 'belt';

/** A tube from `lo` to `hi` along Z with its collar centred at `at`. */
function length(fluid, lo, hi, at) {
  const mid = (lo + hi) / 2;
  if (fluid === 'mixed') return join(
    cyl('water', .12, mid - lo, [0, 0, (lo + mid) / 2], 'port_in', 8),
    cyl('steam', .12, hi - mid, [0, 0, (mid + hi) / 2], 'port_out', 8),
    box('fault', [.29, .29, .08], [0, 0, at], 'status_lamp'),
  );
  return join(
    cyl('tube', .12, hi - lo, [0, 0, mid], fluid, 12),
    cyl('collar', .16, .08, [0, 0, at], 'petrol', 8),
  );
}
const run = (fluid) => () => length(fluid, -.5, .5, 0);
// From the cell's centre to its face; the collar stops short of the neighbour's.
const arm = (fluid) => () => length(fluid, 0, .5, .455);

export const body = run('port_in');
export const variants = {
  steam: run('port_out'),
  mixed: run('mixed'),
  arm: arm('port_in'),
  arm_steam: arm('port_out'),
  arm_mixed: arm('mixed'),
  hub: () => `hub = sphere(.19,segs=8,rings=5) | mat("petrol",color=(${preview('petrol').map((v) => +v.toFixed(5)).join(',')}))`,
};
