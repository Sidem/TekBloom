// The loading bar's arithmetic (ui/loader.ts draws it), pure so web/test/load-progress.test.mjs can check it. Loading has
// three parts, each reporting 0 to 1; `WEIGHTS` says how much of the bar each fills, by how long they take (measured
// 2026-12-28: opening 5.9 s, mostly shaders and item icons, the land 1.4 s). The bar never runs backwards, and
// `restart` makes whatever is already done count as nothing: after the title screen, when most of the downloads are in, a
// world's bar still starts at the left.

export const WEIGHTS = { download: 50, open: 38, land: 12 };
export type LoadPart = keyof typeof WEIGHTS;

export class LoadProgress {
  private readonly parts: Record<LoadPart, number> = { download: 0, open: 0, land: 0 };
  private base = 0;
  private shown = 0;

  /** Records that `part` is `share` (0 to 1) done. */
  set(part: LoadPart, share: number): void {
    this.parts[part] = Math.max(this.parts[part], Math.min(1, share || 0));
  }

  /** The bar starts again at nothing for what is left. */
  restart(): void {
    this.base = this.total();
    this.shown = 0;
  }

  /** How full the bar is, 0 to 1. */
  get share(): number {
    const left = 1 - this.base;
    const now = left <= 0 ? 1 : (this.total() - this.base) / left;
    return (this.shown = Math.max(this.shown, now));
  }

  private total(): number {
    const keys = Object.keys(WEIGHTS) as LoadPart[];
    const all = keys.reduce((sum, k) => sum + WEIGHTS[k], 0);
    return keys.reduce((sum, k) => sum + WEIGHTS[k] * this.parts[k], 0) / all;
  }
}
