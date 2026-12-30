// The stamps that are not ores: each a symbol (one filled shape on a 24 by 24 grid, holes by the even-odd rule), what it
// stands for and its colour. Pure data; pins.ts makes pin kinds of it and pin-art.ts draws it. To add a stamp: a row here
// (ids are saved with the pins, so never rename one).

export interface PinSymbol {
  id: string;
  label: string;
  color: string;
  path: string;
}

/** A ring of `teeth` around a hole. */
function cog(teeth: number): string {
  const at = (r: number, k: number): string => {
    const a = (k / teeth) * 2 * Math.PI;
    return `${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`;
  };
  let d = '';
  for (let i = 0; i < teeth; i++) {
    d += `${i ? 'L' : 'M'}${at(7.6, i - 0.32)} L${at(10.6, i - 0.2)} L${at(10.6, i + 0.2)} L${at(7.6, i + 0.32)} `;
  }
  return `${d}Z M12 8.4 A3.6 3.6 0 1 0 12 15.6 A3.6 3.6 0 1 0 12 8.4 Z`;
}

const dot = (x: number, y: number, r: number): string => `M${x} ${y - r} A${r} ${r} 0 1 0 ${x} ${y + r} A${r} ${r} 0 1 0 ${x} ${y - r} Z`;

export const SYMBOLS: readonly PinSymbol[] = [
  { id: 'home', label: 'Home', color: '#3f8f5f', path: 'M12 3 L22 12 H19 V21 H14 V15 H10 V21 H5 V12 H2 Z' },
  { id: 'note', label: 'Flag', color: '#d9742b', path: 'M6 2 H8.4 V4 L20 8 L8.4 12.4 V22 H6 Z' },
  { id: 'star', label: 'Star', color: '#c99a12', path: 'M12 2 L14.9 8.6 L22 9.3 L16.6 14 L18.2 21 L12 17.3 L5.8 21 L7.4 14 L2 9.3 L9.1 8.6 Z' },
  { id: 'chest', label: 'Storage', color: '#9a6a3a', path: 'M3 11 V8 A4 4 0 0 1 7 4 H17 A4 4 0 0 1 21 8 V11 H14.5 V9.5 H9.5 V11 Z M3 13 H9.5 V15 H14.5 V13 H21 V20 H3 Z' },
  { id: 'factory', label: 'Factory', color: '#5d6b7a', path: 'M3 21 V10 L9 13.5 V10 L15 13.5 V3 H20 V21 Z' },
  { id: 'gear', label: 'Machines', color: '#6b6f96', path: cog(8) },
  { id: 'power', label: 'Power', color: '#b98a00', path: 'M14 2 L5 13.5 H11 L9 22 L19 10 H13 Z' },
  { id: 'build', label: 'Build here', color: '#a8553a', path: 'M4 4 H15 L20 8.5 H15 V10.5 H13 V22 H9 V10.5 H4 Z' },
  { id: 'mine', label: 'Mine', color: '#7a6a5c', path: 'M2.5 9.5 C7 3 17 3 21.5 9.5 C18 7.2 15.4 6.6 13.5 6.6 V22 H10.5 V6.6 C8.6 6.6 6 7.2 2.5 9.5 Z' },
  { id: 'cave', label: 'Cave', color: '#4f4a5e', path: 'M2 21 C2 9.5 6 3 12 3 C18 3 22 9.5 22 21 H16.2 C16.2 14.5 15 11.5 12 11.5 C9 11.5 7.8 14.5 7.8 21 Z' },
  { id: 'water', label: 'Water', color: '#2f7fd0', path: 'M12 2 C11.5 3.5 5 10.5 5 15 A7 7 0 0 0 19 15 C19 10.5 12.5 3.5 12 2 Z' },
  { id: 'fish', label: 'Fishing', color: '#2a8c98', path: `M2 12 C6 5 13 5 17 10 L22 6 V18 L17 14 C13 19 6 19 2 12 Z ${dot(7.4, 11, 1.3)}` },
  { id: 'farm', label: 'Farm', color: '#5f9630', path: 'M20.5 3 C9 3 4 8 4 14 C4 16 4.6 17.5 5.4 18.6 L3 21 L4.4 22.4 L7 19.8 C8 20.5 9.5 21 11 21 C18 21 21.5 13 20.5 3 Z M16.5 7 L7.6 16.4 L8.6 17.4 Z' },
  { id: 'tree', label: 'Wood', color: '#2f7d43', path: 'M12 2 L18 10 H15.4 L20.5 17.5 H13.6 V22 H10.4 V17.5 H3.5 L8.6 10 H6 Z' },
  { id: 'animal', label: 'Animals', color: '#a5703c', path: `M12 11.5 C8 11.5 5 16 6 19 C7 22 10 20 12 20 C14 20 17 22 18 19 C19 16 16 11.5 12 11.5 Z ${dot(4.4, 11, 2)} ${dot(9, 6, 2.2)} ${dot(15, 6, 2.2)} ${dot(19.6, 11, 2)}` },
  { id: 'camp', label: 'Camp', color: '#b0613a', path: 'M12 3 L22.5 20.5 H15 L12 13.5 L9 20.5 H1.5 Z' },
  { id: 'town', label: 'Town', color: '#4775b0', path: 'M2 21 V11 L7 6.5 L12 11 V21 Z M13.5 21 V9 L10.8 6.6 L16.5 2 L22 7 V21 Z M5.5 13 V16 H8.5 V13 Z M16.5 10 V13 H19 V10 Z' },
  { id: 'train', label: 'Station', color: '#8a4a4a', path: 'M7 2.5 H17 A3 3 0 0 1 20 5.5 V15 A2.5 2.5 0 0 1 17.8 17.5 L20 21.5 H16.8 L15 17.6 H9 L7.2 21.5 H4 L6.2 17.5 A2.5 2.5 0 0 1 4 15 V5.5 A3 3 0 0 1 7 2.5 Z M7 6 V11 H17 V6 Z' },
  { id: 'port', label: 'Harbor', color: '#35608f', path: `M10.8 7.6 A3.2 3.2 0 1 1 13.2 7.6 V10 H17 V12.4 H13.2 V19 C16 18.5 18 17 18.5 15 H16.5 L20 10.8 L23 15.6 H21 C20 20 16 22 12 22 C8 22 4 20 3 15.6 H1 L4 10.8 L7.5 15 H5.5 C6 17 8 18.5 10.8 19 V12.4 H7 V10 H10.8 Z ${dot(12, 4.8, 1.2)}` },
  { id: 'lookout', label: 'Lookout', color: '#6a58a8', path: `M1 12 C6 4.6 18 4.6 23 12 C18 19.4 6 19.4 1 12 Z ${dot(12, 12, 4)} ${dot(12, 12, 1.8)}` },
  { id: 'question', label: 'Look into', color: '#7d57b5', path: 'M6.6 8.4 A5.4 5.4 0 1 1 14.6 13 C13.6 13.6 13.6 14.2 13.6 15.4 H10.4 C10.4 12.8 11 11.6 12.8 10.5 A2.3 2.3 0 1 0 9.8 8.4 Z M10.4 17.4 H13.6 V20.8 H10.4 Z' },
  { id: 'danger', label: 'Danger', color: '#c43c33', path: 'M12 1.8 L23.2 21 H0.8 Z M10.7 8.5 V14.8 H13.3 V8.5 Z M10.7 16.4 V19 H13.3 V16.4 Z' },
  { id: 'heart', label: 'Favorite', color: '#c2414f', path: 'M12 21 C4 15 2 11.5 2 8.2 A5.2 5.2 0 0 1 12 6 A5.2 5.2 0 0 1 22 8.2 C22 11.5 20 15 12 21 Z' },
];
