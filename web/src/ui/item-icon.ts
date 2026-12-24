// Paints one item's icon onto a new canvas from the texture layers (one canvas per layer): the same box assembly as
// the loose item (blocks keep their single box; Sculta assets use the packed triangles in `icon-mesh.ts`),
// painted once in the engine's frame (`item_models::icon_frame`), then again so that its visible pixels fill the box
// (an authored machine's bounds are wider than what it shows); a plant-drawn block is its flat picture (`icon-sprite.ts`). Tier chip, food strip and left-hand mark on top. `Hud.itemIcon`
// caches these for the game's panels; anything else that shows item icons (the local wiki) calls it too.

import type { Game } from '../wasm/engine.js';
import { paintFoodStrip, paintLeftMark, paintTierChip } from './icon-marks';
import { paintBox, paintParts, type IconView } from './icon-paint';
import { paintMeshIcon } from './icon-mesh';
export { prepareMeshIcons } from './icon-mesh';
import { drawSprite, opaqueBounds } from './icon-sprite';

/** The share of the icon its picture's longer side fills: all but a thin margin. */
const FILL = 0.97;

export function paintItemIcon(game: Game, layers: HTMLCanvasElement[], item: number, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high'; // layers are 64 px and drawn at about 16: filter them down
  const info = game.item_icon(item);
  if (info.length < 10) return c;
  if (info[9]) {
    drawSprite(ctx, layers[info[1]], px, FILL);
    return c;
  }
  const model = game.item_model(item), stride = game.item_model_floats();
  const paint = (view: IconView) => {
    if (!model.length) paintBox(ctx, layers, view, 0, 0, 0, info[3], info[4], info[5], 0, info[0], info[1]);
    else if (!paintMeshIcon(ctx, layers, view, model, stride, game.item_tier_colour(item))) paintParts(ctx, layers, view, model, stride);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  const first = { px, S: px * info[6], cx: info[7], cy: info[8] };
  paint(first);
  const seen = opaqueBounds(ctx.getImageData(0, 0, px, px).data, px, px);
  if (seen) {
    const [x, y, w, h] = seen;
    ctx.clearRect(0, 0, px, px);
    paint({
      px, S: (first.S * px * FILL) / Math.max(w, h),
      cx: first.cx + (x + w / 2 - px / 2) / first.S, cy: first.cy + (y + h / 2 - px / 2) / first.S,
    });
  }
  const tier = game.item_tier(item), mk = game.tier_numbers_shown() ? tier + 1 : undefined;
  if (tier >= 0) paintTierChip(ctx, px, game.item_tier_colour(item), mk);
  else paintFoodStrip(ctx, px, game.food_shares(item));
  if (game.item_left_hand(item)) paintLeftMark(ctx, px);
  return c;
}

/** One canvas per texture layer from the packed RGBA array (`texSize` square layers back to back). */
export function layerCanvases(texPixels: Uint8Array, texSize: number): HTMLCanvasElement[] {
  const layers: HTMLCanvasElement[] = [];
  const layerBytes = texSize * texSize * 4;
  for (let i = 0; i * layerBytes < texPixels.length; i++) {
    const c = document.createElement('canvas');
    c.width = c.height = texSize;
    const data = new ImageData(new Uint8ClampedArray(texPixels.slice(i * layerBytes, (i + 1) * layerBytes)), texSize, texSize);
    c.getContext('2d')!.putImageData(data, 0, 0);
    layers.push(c);
  }
  return layers;
}
