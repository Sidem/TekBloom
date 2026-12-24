// Outlet (OUTLET, 1x1x1): a petrol valve body whose blue neck and elbow turn down into a flared copper spout.
// The spout pours towards Sculta -Y (game +Z), turned to the outlet's facing by pipe_model.rs, which also draws the
// live lamp on the gauge (game [0, 0.34, 0]) and the water jet from the spout's mouth. Pipe arms come from pipe.mjs.
import {cyl, pipe, preview, join} from '../components.mjs';

export const block = 'OUTLET';
export const label = 'Outlet';
export const tiers = 1;
export const budgetClass = 'common';

const mtag = (key) => ` | mat("${key}",color=(${preview(key).map((v) => +v.toFixed(5)).join(',')}))`;
/** Tilt of the spout from straight down, in degrees: 0.57 forward for 0.82 down. */
const TILT = -34.8;

export function body() {
  return join(
    cyl('valve', .20, .36, [0, 0, 0], 'petrol', 16),
    cyl('foot', .165, .05, [0, 0, -.20], 'steel', 16),
    pipe('hoopLo', .215, .19, .035, [0, 0, -.13], 'copper', 16),
    pipe('hoopHi', .215, .19, .035, [0, 0, .13], 'copper', 16),
    // Pressure gauge under the live lamp.
    cyl('gauge', .14, .13, [0, 0, .235], 'ivory', 16),
    pipe('gaugeRim', .16, .13, .035, [0, 0, .27], 'copper', 16),

    // Neck, bolted collar, elbow and flared spout with a dark mouth.
    cyl('neck', .12, .32, [0, -.16, 0], 'port_in', 12, 'y'),
    cyl('collar', .165, .05, [0, -.235, 0], 'steel', 12, 'y'),
    `elbow = sphere(.142,segs=12,rings=8) | move(0,-.32,-.01)${mtag('port_in')}`,
    `spout = cone(.13,.105,.20) | rot(${TILT},0,0) | move(0,-.345,-.14)${mtag('copper')}`,
    `mouth = cyl(.10,.02,segs=12) | rot(${TILT},0,0) | move(0,-.3995,-.2185)${mtag('graphite')}`,
  );
}
