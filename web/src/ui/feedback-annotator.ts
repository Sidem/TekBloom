// Interactive screenshot capture & markup widget for the Feedback page (ui/feedback.ts).
// Holds a captured in-game 3D canvas frame or pasted/uploaded image and lets the player quickly
// mark where an issue is using arrows, circles, or freehand strokes (with undo, clear, colors,
// and an expanded full-size view). Exports a compressed JPEG Blob for Telegram delivery.

import './feedback-annotator.css';
import { button, h } from './dom';

type Tool = 'arrow' | 'circle' | 'pen';

interface Mark {
  tool: Tool;
  color: string;
  /** Normalized 0..1 coordinates so annotations stay exact at any canvas display size. */
  pts: [number, number][];
}

const MAX_W = 1280;
const MAX_H = 720;
const JPEG_QUALITY = 0.84;

const TOOLS: readonly { id: Tool; icon: string; label: string }[] = [
  { id: 'arrow', icon: '↗', label: 'Arrow' },
  { id: 'circle', icon: '◯', label: 'Circle' },
  { id: 'pen', icon: '✎', label: 'Draw' },
];

const COLORS: readonly { hex: string; label: string }[] = [
  { hex: '#ff4d4f', label: 'Red' },
  { hex: '#fa9549', label: 'Orange' },
  { hex: '#ffd644', label: 'Yellow' },
];

export class ScreenshotAnnotator {
  readonly el = h('div', 'fba');
  private readonly toolbar = h('div', 'fba-bar');
  private readonly stage = h('div', 'fba-stage');
  private readonly canvas = h('canvas', 'fba-canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly hint = h('span', 'fba-hint', 'Drag on the screenshot to point at the issue');
  private readonly empty = h('div', 'fba-empty');
  private readonly fileInput = h('input', 'fba-file');
  private readonly toolBtns = new Map<Tool, HTMLButtonElement>();
  private readonly colorBtns = new Map<string, HTMLButtonElement>();
  private readonly undoBtn: HTMLButtonElement;
  private readonly clearBtn: HTMLButtonElement;
  private readonly expandBtn: HTMLButtonElement;
  private readonly pickBtn: HTMLButtonElement;
  private readonly emptyPickBtn: HTMLButtonElement;
  private readonly removeBtn: HTMLButtonElement;
  private readonly modal = h('div', 'fba-modal hidden');
  private readonly modalCard = h('div', 'fba-modal-card');
  private readonly modalHead = h('div', 'fba-modal-head');

  private base: HTMLCanvasElement | null = null;
  private marks: Mark[] = [];
  private active: Mark | null = null;
  private tool: Tool = 'arrow';
  private color: string = COLORS[0].hex;
  private expanded = false;
  /** Called when the player wants to navigate to any HUD, panel or menu and snap it. */
  onPickScreen: (() => void) | null = null;

  constructor() {
    this.fileInput.type = 'file';
    this.fileInput.accept = 'image/png,image/jpeg,image/webp';
    this.fileInput.addEventListener('change', () => {
      const f = this.fileInput.files?.[0];
      this.fileInput.value = '';
      if (f) void this.loadFile(f);
    });

    const toolGroup = h('div', 'fba-group');
    for (const t of TOOLS) {
      const b = button('fba-btn', `${t.icon} ${t.label}`, () => this.setTool(t.id));
      b.title = t.label;
      this.toolBtns.set(t.id, b);
      toolGroup.append(b);
    }

    const colorGroup = h('div', 'fba-group');
    for (const c of COLORS) {
      const b = button('fba-swatch', '', () => this.setColor(c.hex));
      b.style.background = c.hex;
      b.title = c.label;
      b.setAttribute('aria-label', c.label);
      this.colorBtns.set(c.hex, b);
      colorGroup.append(b);
    }

    this.undoBtn = button('fba-btn', 'Undo', () => this.undo());
    this.clearBtn = button('fba-btn', 'Clear', () => this.clearMarks());
    this.expandBtn = button('fba-btn', 'Expand', () => this.setExpanded(!this.expanded));
    this.pickBtn = button('fba-btn fba-pick', 'Capture screen / UI', () => this.onPickScreen?.());
    this.pickBtn.title = 'Hide this form so you can open any HUD, inventory, machine panel or menu and snap it';
    const uploadBtn = button('fba-btn', 'Upload', () => this.fileInput.click());
    this.removeBtn = button('fba-btn fba-danger', 'Remove', () => this.clearImage());

    const actions = h('div', 'fba-group fba-right');
    actions.append(this.undoBtn, this.clearBtn, this.expandBtn, this.pickBtn, uploadBtn, this.removeBtn);
    this.toolbar.append(toolGroup, colorGroup, actions);

    this.emptyPickBtn = button('secondary-btn', 'Capture screen / UI', () => this.onPickScreen?.());
    const emptyActions = h('div', 'fba-group');
    emptyActions.append(this.emptyPickBtn, button('secondary-btn', 'Choose image', () => this.fileInput.click()));
    this.empty.append(
      h('p', 'fba-empty-text', 'No screenshot yet. Capture any screen/UI, paste (Ctrl+V), or drop an image.'),
      emptyActions,
    );

    this.stage.append(this.canvas, this.hint);
    this.el.append(this.fileInput, this.toolbar, this.stage, this.empty);
    this.wireDrop();

    this.modalHead.append(
      h('strong', '', 'Mark where the issue is'),
      button('secondary-btn', 'Done', () => this.setExpanded(false)),
    );
    this.modalCard.append(this.modalHead);
    this.modal.append(this.modalCard);
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.setExpanded(false);
    });
    document.body.append(this.modal);

    this.wirePointer();
    window.addEventListener('keydown', (e) => this.onKey(e));
    this.setTool('arrow');
    this.setColor(COLORS[0].hex);
    this.syncState();
  }

  /** Whether a screenshot is currently attached. */
  get hasImage(): boolean {
    return this.base !== null;
  }

  /** Loads an already-composited 2D canvas screenshot (3D + HUD/UI). */
  setCanvas(src: HTMLCanvasElement): void {
    if (src.width === 0 || src.height === 0) return;
    this.setBaseFromSource(src, src.width, src.height);
  }

  /** Loads an image from a pasted clipboard item or file picker. */
  async loadFile(file: Blob): Promise<void> {
    if (!file.type.startsWith('image/')) return;
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return;
    this.setBaseFromSource(bmp, bmp.width, bmp.height);
    bmp.close();
  }

  /** Drops the current screenshot and marks. */
  clearImage(): void {
    this.base = null;
    this.marks = [];
    this.active = null;
    if (this.expanded) this.setExpanded(false);
    this.syncState();
  }

  /** Removes only the drawn marks, keeping the captured screenshot. */
  clearMarks(): void {
    this.marks = [];
    this.active = null;
    this.redraw();
    this.syncState();
  }

  /** Exports the annotated screenshot as a compressed JPEG Blob, or null if none is attached. */
  async exportBlob(): Promise<Blob | null> {
    if (!this.base) return null;
    this.redraw();
    return new Promise((resolve) => this.canvas.toBlob((b) => resolve(b), 'image/jpeg', JPEG_QUALITY));
  }

  private setBaseFromSource(src: CanvasImageSource, sw: number, sh: number): void {
    const scale = Math.min(1, MAX_W / sw, MAX_H / sh);
    const w = Math.max(1, Math.round(sw * scale));
    const hPx = Math.max(1, Math.round(sh * scale));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = hPx;
    off.getContext('2d', { alpha: false })!.drawImage(src, 0, 0, w, hPx);
    this.base = off;
    this.marks = [];
    this.active = null;
    this.canvas.width = w;
    this.canvas.height = hPx;
    this.redraw();
    this.syncState();
  }

  private setTool(tool: Tool): void {
    this.tool = tool;
    for (const [id, b] of this.toolBtns) b.classList.toggle('active', id === tool);
  }

  private setColor(hex: string): void {
    this.color = hex;
    for (const [k, b] of this.colorBtns) b.classList.toggle('active', k === hex);
  }

  private undo(): void {
    if (this.marks.length === 0) return;
    this.marks.pop();
    this.redraw();
    this.syncState();
  }

  private setExpanded(open: boolean): void {
    if (open && !this.base) return;
    this.expanded = open;
    this.modal.classList.toggle('hidden', !open);
    this.expandBtn.textContent = open ? 'Shrink' : 'Expand';
    if (open) this.modalCard.append(this.toolbar, this.stage);
    else this.el.insertBefore(this.toolbar, this.empty), this.el.insertBefore(this.stage, this.empty);
  }

  private syncState(): void {
    const has = this.base !== null;
    this.toolbar.classList.toggle('hidden', !has);
    this.stage.classList.toggle('hidden', !has);
    this.empty.classList.toggle('hidden', has);
    this.hint.classList.toggle('hidden', this.marks.length > 0 || this.active !== null);
    this.undoBtn.disabled = this.marks.length === 0;
    this.clearBtn.disabled = this.marks.length === 0;
  }

  private wireDrop(): void {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      this.el.classList.add('fba-drop');
    };
    this.el.addEventListener('dragenter', over);
    this.el.addEventListener('dragover', over);
    this.el.addEventListener('dragleave', () => this.el.classList.remove('fba-drop'));
    this.el.addEventListener('drop', (e) => {
      e.preventDefault();
      this.el.classList.remove('fba-drop');
      const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) void this.loadFile(file);
    });
  }

  private wirePointer(): void {
    const point = (e: PointerEvent): [number, number] => {
      const r = this.canvas.getBoundingClientRect();
      return [
        Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))),
        Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height))),
      ];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.base) return;
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const p = point(e);
      this.active = { tool: this.tool, color: this.color, pts: [p, p] };
      this.hint.classList.add('hidden');
      this.redraw();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const p = point(e);
      if (this.active.tool === 'pen') {
        const last = this.active.pts[this.active.pts.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.004) this.active.pts.push(p);
      } else {
        this.active.pts[1] = p;
      }
      this.redraw();
    });

    const finish = () => {
      if (!this.active) return;
      const m = this.active;
      this.active = null;
      const [a, b] = [m.pts[0], m.pts[m.pts.length - 1]];
      if (m.tool === 'pen' ? m.pts.length > 2 : Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.012) {
        this.marks.push(m);
      }
      this.redraw();
      this.syncState();
    };
    this.canvas.addEventListener('pointerup', finish);
    this.canvas.addEventListener('pointercancel', finish);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.expanded && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.setExpanded(false);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (this.expanded && this.marks.length > 0) {
        e.preventDefault();
        this.undo();
      }
    }
  }

  private redraw(): void {
    if (!this.base) return;
    const { width: w, height: hPx } = this.canvas;
    this.ctx.drawImage(this.base, 0, 0, w, hPx);
    const unit = Math.max(3, Math.round(Math.min(w, hPx) * 0.0075));
    for (const m of this.marks) drawMark(this.ctx, m, w, hPx, unit);
    if (this.active) drawMark(this.ctx, this.active, w, hPx, unit);
  }
}

function drawMark(ctx: CanvasRenderingContext2D, m: Mark, w: number, hPx: number, unit: number): void {
  const strokePass = (color: string, width: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (m.tool === 'pen') {
      ctx.beginPath();
      for (let i = 0; i < m.pts.length; i++) {
        const [x, y] = [m.pts[i][0] * w, m.pts[i][1] * hPx];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (m.tool === 'circle') {
      const [x0, y0] = [m.pts[0][0] * w, m.pts[0][1] * hPx];
      const [x1, y1] = [m.pts[1][0] * w, m.pts[1][1] * hPx];
      const rx = Math.abs(x1 - x0) / 2;
      const ry = Math.abs(y1 - y0) / 2;
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const [x0, y0] = [m.pts[0][0] * w, m.pts[0][1] * hPx];
      const [x1, y1] = [m.pts[1][0] * w, m.pts[1][1] * hPx];
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const head = Math.max(unit * 3.4, Math.min(unit * 5.2, Math.hypot(x1 - x0, y1 - y0) * 0.35));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(angle - 0.45), y1 - head * Math.sin(angle - 0.45));
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(angle + 0.45), y1 - head * Math.sin(angle + 0.45));
      ctx.stroke();
    }
    ctx.restore();
  };

  // Dark halo first so marks remain crystal clear on bright skies and dark underground terrain alike.
  strokePass('rgba(10, 12, 16, 0.85)', unit + 4);
  strokePass(m.color, unit);
}
