/**
 * Persistent global kill switch for in-game feedback (`FeedbackControl` Durable Object, SQLite-backed
 * on the Cloudflare Workers Free plan). Lets the developer toggle feedback OFF/ON from Telegram
 * (`/off`, `/on`, `/status`) with immediate global consistency across every Worker isolate and PoP.
 * Also exports `MemorySwitch` so unit tests can exercise the exact same interface without Wrangler.
 */

import { DurableObject } from 'cloudflare:workers';

export interface SwitchState {
  disabled: boolean;
  updatedAt: number | null;
}

export interface FeedbackSwitch {
  getState(): Promise<SwitchState>;
  setDisabled(disabled: boolean, now?: number): Promise<SwitchState>;
}

const KEY_DISABLED = 'disabled';
const KEY_UPDATED = 'updatedAt';

export class FeedbackControl extends DurableObject {
  async getState(): Promise<SwitchState> {
    const [disabled, updatedAt] = await Promise.all([
      this.ctx.storage.get<boolean>(KEY_DISABLED),
      this.ctx.storage.get<number>(KEY_UPDATED),
    ]);
    return { disabled: Boolean(disabled), updatedAt: typeof updatedAt === 'number' ? updatedAt : null };
  }

  async setDisabled(disabled: boolean, now = Date.now()): Promise<SwitchState> {
    await this.ctx.storage.put({ [KEY_DISABLED]: disabled, [KEY_UPDATED]: now });
    return { disabled, updatedAt: now };
  }
}

/** In-memory switch for unit tests (`web/test/feedback.test.mjs`). */
export class MemorySwitch implements FeedbackSwitch {
  private disabled: boolean;
  private updatedAt: number | null = null;

  constructor(initial = false) {
    this.disabled = initial;
  }

  async getState(): Promise<SwitchState> {
    return { disabled: this.disabled, updatedAt: this.updatedAt };
  }

  async setDisabled(disabled: boolean, now = Date.now()): Promise<SwitchState> {
    this.disabled = disabled;
    this.updatedAt = now;
    return { disabled: this.disabled, updatedAt: this.updatedAt };
  }
}
