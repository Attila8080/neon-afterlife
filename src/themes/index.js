// List of all maps/themes. To add a new one: make a file like neon.js
// and add it to this list. It shows up in the menu automatically.
import neon from './neon.js';
import toybox from './toybox.js';
import seasons from './seasons.js';

export const THEMES = [neon, toybox, seasons];

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}
