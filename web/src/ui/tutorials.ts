// The choice between the tutorials: the basics, and the advanced one as an optional next step, each with a tag that says what
// kind of world it is ("Tutorial"; the world list shows it too). The title screen and the
// Worlds page each have one "Tutorials" entry that leads to it; the end of the first tutorial offers the advanced one too
// (tutorial-end.ts). To add a tutorial: a row in `CHOICES`, and what `newTutorial` (save/store.ts) needs to tell it apart.

import './tutorials.css';
import { newTutorial, type WorldMeta } from '../save/store';
import { button, h } from './dom';

const CHOICES = [
  { line: 'Belts, mining, power and your first production line', advanced: false },
  { line: 'Research, an ore mine, power and blueprints', advanced: true },
];

/** The tag behind a tutorial's name. */
export function tutorialTag(): HTMLElement {
  return h('span', 'tutorial-tag', 'Tutorial');
}

/** The tutorials as buttons; `open` gets a new world at the first lesson (one under way is Continue, or in the worlds). */
export function tutorialChoices(open: (world: WorldMeta) => void): HTMLElement {
  const el = h('div', 'tutorials');
  for (const { line, advanced } of CHOICES) {
    const b = button('tutorial-choice', '', () => open(newTutorial(advanced)));
    const title = h('strong', '', newTutorial(advanced).name);
    title.append(tutorialTag());
    b.append(title, h('span', '', line));
    el.append(b);
  }
  return el;
}
