// What a phone player can do right now, as buttons: the HUD already says which keys fit the block aimed at, the tool in hand,
// a scan or ghost mode (elements with `data-spec`: ui/target-controls.ts, ui/ghost-panel.ts), and the same list becomes
// buttons here. What the big Use and Mine buttons do anyway gives them their word instead. `sortChips` is pure
// (web/test/phone.test.mjs). A new chip in the HUD needs nothing here.

export interface Chip {
  spec: string;
  label: string;
}

export interface Sorted {
  /** The words on the big buttons, '' for the usual. */
  use: string;
  mine: string;
  buttons: Chip[];
}

/** More than this is a wall of buttons; the HUD lists what matters most first. */
const MOST = 8;

/** Splits the HUD's chips into the big buttons' words and buttons of their own, each once. */
export function sortChips(chips: readonly Chip[]): Sorted {
  const out: Sorted = { use: '', mine: '', buttons: [] }, seen = new Set<string>();
  for (const { spec, label } of chips) {
    const keys = spec.replace(/^Hold /, '');
    if (keys === 'RMB') out.use ||= label;
    else if (keys === 'LMB') out.mine ||= label;
    else if (keys === 'Wheel') add({ spec: 'Wheel up', label: `+ ${label}` }, { spec: 'Wheel down', label: `− ${label}` });
    else add({ spec, label });
  }
  out.buttons.length = Math.min(out.buttons.length, MOST);
  return out;

  function add(...more: Chip[]): void {
    for (const c of more) {
      if (seen.has(`${c.spec}=${c.label}`)) continue;
      seen.add(`${c.spec}=${c.label}`);
      out.buttons.push(c);
    }
  }
}

/** The chips the HUD shows. */
export function hudChips(hud: HTMLElement): Chip[] {
  const chips: Chip[] = [];
  for (const el of hud.querySelectorAll<HTMLElement>('[data-spec]')) {
    if (!el.closest('.hidden')) chips.push({ spec: el.dataset.spec!, label: el.dataset.word! });
  }
  return chips;
}
