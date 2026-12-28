// The choice between the tutorials: the first one, and the advanced one as an optional next step. The title screen and the
// Worlds page each have one "Tutorials" entry that leads to it; the end of the first tutorial offers the advanced one too
// (tutorial-end.ts). To add a tutorial: a row in `CHOICES`, and what `newTutorial` (save/store.ts) needs to tell it apart.

import './tutorials.css';
import { newTutorial, type WorldMeta } from '../save/store';
import { button, h } from './dom';

const CHOICES = [
  { name: 'Tutorial', line: 'Belts, mining, power and your first production line', advanced: false },
  { name: 'Advanced tutorial', line: 'Research, power, the map and blueprints', advanced: true },
];

/** The tutorials as buttons; `open` gets a new world at the first lesson (one under way is Continue, or in the worlds). */
export function tutorialChoices(open: (world: WorldMeta) => void): HTMLElement {
  const el = h('div', 'tutorials');
  for (const { name, line, advanced } of CHOICES) {
    const b = button('tutorial-choice', '', () => open(newTutorial(advanced)));
    const title = h('strong', '', name);
    if (advanced) title.append(h('span', 'tutorial-optional', 'Optional'));
    b.append(title, h('span', '', line));
    el.append(b);
  }
  return el;
}
