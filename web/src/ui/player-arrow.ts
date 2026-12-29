// The player arrow of both maps: a wide arrowhead in a colour no ground or ore has, edged in white and then in black so
// that it stands out on snow, forest and ore marks alike, over a faint cone that shows where the player looks. `playerArrow`
// makes it for the minimap (an SVG, turned with CSS), `drawArrow` draws the same shape on the large map's canvas.
// To change the look: the constants here, both maps follow.

/** The local player's arrow, and other players'. */
export const ME = '#12c8ff';
export const OTHER = '#ff8a2b';

/** The arrowhead around (0, 0), its tip up (north), in CSS px at scale 1. */
const HEAD = 'M0 -11 L8.5 9 L0 4.5 L-8.5 9 Z';
/** The cone: how far it reaches and half its angle. */
const CONE = 34, HALF = 0.5;
const cone = (): string => {
  const x = Math.sin(HALF) * CONE, y = -Math.cos(HALF) * CONE;
  return `M0 0 L${-x} ${y} A${CONE} ${CONE} 0 0 1 ${x} ${y} Z`;
};
const EDGE = '#0b0f14', RIM = '#ffffff';
const EDGE_WIDTH = 7, RIM_WIDTH = 4;

/** An arrow of `scale` for the DOM, its middle at the element's own middle; `sight` adds the cone. */
export function playerArrow(cls: string, color: string, scale: number, sight: boolean): SVGSVGElement {
  const box = document.createElement('div');
  const r = CONE + 2;
  const looks = sight ? `<path d="${cone()}" fill="${color}" fill-opacity="0.3"/>` : '';
  box.innerHTML = `<svg class="${cls}" width="${2 * r * scale}" height="${2 * r * scale}" viewBox="${-r} ${-r} ${2 * r} ${2 * r}">${looks}
    <g stroke-linejoin="round"><path d="${HEAD}" fill="${EDGE}" stroke="${EDGE}" stroke-width="${EDGE_WIDTH}"/>
    <path d="${HEAD}" fill="${color}" stroke="${RIM}" stroke-width="${RIM_WIDTH}" paint-order="stroke"/></g></svg>`;
  return box.firstElementChild as SVGSVGElement;
}

/** The same arrow at canvas point (x, y), turned by `yaw` (0 faces north, up the map); `scale` is canvas px a CSS px. */
export function drawArrow(
  c: CanvasRenderingContext2D, x: number, y: number, yaw: number, scale: number, color: string, sight: boolean,
): void {
  const head = new Path2D(HEAD);
  c.save();
  c.translate(x, y);
  c.rotate(yaw);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.fillStyle = color;
  if (sight) {
    c.globalAlpha = 0.3;
    c.fill(new Path2D(cone()));
    c.globalAlpha = 1;
  }
  c.strokeStyle = EDGE;
  c.lineWidth = EDGE_WIDTH;
  c.stroke(head);
  c.strokeStyle = RIM;
  c.lineWidth = RIM_WIDTH;
  c.stroke(head);
  c.fill(head);
  c.restore();
}
