// The "Record 60 seconds" button of Settings > Picture > Performance and the countdown over the game while it records
// (`pill`). The recording and its file are diagnostics/diagnostics.ts; the file downloads by itself and can be saved again
// here, as a browser may refuse a download nobody clicked for.

import './diagnostics.css';
import './recorder.css'; // the button's look
import { triggerDownload } from '../capture/compositor';
import { type DiagnosticFile, type Diagnostics, RECORD_MS } from '../diagnostics/diagnostics';
import { button, h } from './dom';

export class DiagnosticsPanel {
  readonly el = h('div', 'diag');
  readonly pill = h('div', 'diag-pill hidden');
  private readonly action: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private readonly status = h('p', 'diag-status');
  private file: DiagnosticFile | null = null;
  private shown = '';

  /** `play` closes the menu and goes on playing; `ready`: the world has loaded; `notice` shows a line over the game. */
  constructor(private readonly diag: Diagnostics, private readonly play: () => void, private readonly ready: () => boolean, private readonly notice: (text: string) => void) {
    this.action = button('rec-primary', '', () => this.press());
    this.again = button('secondary-btn hidden', 'Save the file again', () => this.save());
    this.el.append(this.action, this.again, this.status);
    this.pill.title = 'Measuring how the game runs';
    diag.onChange = () => this.draw();
    diag.onFile = (file) => {
      this.file = file;
      this.save();
      this.notice(`Saved ${file.name} to your downloads`);
      this.status.textContent = `Saved ${file.name} to your downloads. Send us that file.`;
    };
    this.draw();
  }

  /** Once per drawn frame: the countdown. */
  update(): void {
    const text = this.diag.state === 'recording' ? `${this.diag.secondsLeft} s` : '';
    if (text === this.shown) return;
    this.shown = text;
    this.pill.textContent = text;
  }

  private press(): void {
    if (this.diag.state === 'recording') {
      void this.diag.finish();
    } else if (!this.ready()) {
      this.status.textContent = 'The world is still loading. Try again when it is done.';
    } else {
      this.status.textContent = '';
      this.play(); // first: grabbing the mouse needs this very click
      this.diag.start();
    }
  }

  private save(): void {
    if (this.file) triggerDownload(this.file.blob, this.file.name);
  }

  private draw(): void {
    const { state } = this.diag;
    this.action.textContent = state === 'recording' ? 'Stop and save' : state === 'building' ? 'Saving...' : `Record ${RECORD_MS / 1000} seconds of play`;
    this.action.disabled = state === 'building';
    this.again.classList.toggle('hidden', state !== 'idle' || !this.file);
    this.pill.classList.toggle('hidden', state !== 'recording');
  }
}
