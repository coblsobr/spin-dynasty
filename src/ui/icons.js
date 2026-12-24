// Small stroke icons drawn for the game (no emoji): they take the text colour.
const P = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  ff: '<path d="M3 5.5v13l8.5-6.5zM12.5 5.5v13l8.5-6.5z" fill="currentColor"/>',
  skip: '<path d="M4 5.5v13l9.5-6.5z" fill="currentColor"/><path d="M18 5.5v13"/>',
  trophy: '<path d="M7 3.5h10v5.5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5.5H3.8v1.7A3.8 3.8 0 0 0 7.6 11M17 5.5h3.2v1.7a3.8 3.8 0 0 1-3.8 3.8"/><path d="M12 14v4.5M7.5 20.5h9"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7l-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="currentColor" stroke-width="1.6"/>',
  crown: '<path d="M3.5 8l4.6 4 3.9-6.5 3.9 6.5 4.6-4-2 10.5H5.5z" fill="currentColor" stroke-width="1.8"/>',
  bolt: '<path d="M13.5 2.5L5 13.5h6.2l-1.2 8 8.5-11.2h-6.2z" fill="currentColor" stroke-width="1.6"/>',
  shield: '<path d="M12 3l8 3v5.5c0 5-3.4 8.3-8 9.5-4.6-1.2-8-4.5-8-9.5V6z" fill="currentColor" stroke-width="1.6"/>',
  sliders: '<path d="M4 7h9.5M18.5 7H20M4 17h3.5M12.5 17H20"/><circle cx="16" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/>',
  ledger: '<rect x="4.5" y="3.5" width="15" height="17" rx="1"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="1"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  respin: '<path d="M19.5 12.5a7.5 7.5 0 1 1-2.4-6"/><path d="M19.5 4v5h-5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
  roster: '<rect x="5" y="4.5" width="14" height="16" rx="1"/><path d="M9.5 2.8h5v3.4h-5zM8.5 11h7M8.5 15h7"/>',
  scout: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  ball: '<ellipse cx="12" cy="12" rx="9.6" ry="5.6" transform="rotate(-40 12 12)"/><path d="M9.6 14.4l4.8-4.8M10.3 11.2l2.5 2.5M11.9 9.6l2.5 2.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  sound: '<path d="M3.5 9.5h3.7L12 5.5v13l-4.8-4H3.5z" fill="currentColor" stroke-width="1.8"/><path d="M15.5 9.2a4.2 4.2 0 0 1 0 5.6M18.3 6.6a8 8 0 0 1 0 10.8"/>',
  mute: '<path d="M3.5 9.5h3.7L12 5.5v13l-4.8-4H3.5z" fill="currentColor" stroke-width="1.8"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.3-1 2.1-2.2-.3-1.6.6-2.6 2.2-2.6H18a3 3 0 0 0 3-3C21 7 17 3 12 3z" stroke-width="2"/><g fill="currentColor" stroke="none"><circle cx="7.8" cy="12" r="1.5"/><circle cx="10" cy="7.8" r="1.5"/><circle cx="14.6" cy="7.6" r="1.5"/></g>',
  medal: '<path d="M7.5 2.5L12 9.5l4.5-7" stroke-width="3"/><path d="M12 9a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 12 9zm0 3.4a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z" fill="currentColor" fill-rule="evenodd" stroke="none"/>',
  help: '<path d="M9.2 9.2a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.9v.8"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/><circle cx="12" cy="12" r="9.3" stroke-width="2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  equal: '<path d="M5.5 9h13M5.5 15h13"/>',
  flame: '<path d="M12 22c-4 0-6.6-2.8-6.6-6.4 0-3.3 2.2-5.4 3.6-7.4.3 1.8 1 2.9 2 3.3.2-3.6 1.4-6.6 3.5-9.3.3 3.2 1.6 5.1 3 7.1 1.1 1.6 2 3.4 2 5.6 0 4-3.3 7.1-7.5 7.1zm0-1.6c1.7 0 2.9-1.1 2.9-2.6 0-1-.6-1.8-1.4-2.5-.8-.7-1.7-1.4-2.2-2.8-.9 1.2-2.1 2.4-2.1 4 0 2.3 1.2 3.9 2.8 3.9z" fill="currentColor" fill-rule="evenodd" stroke="none"/>',
  slump: '<path d="M3.5 7l6 6 3.5-3.5 7.5 7.5"/><path d="M20.5 11.5V17H15"/>',
  zero: '<ellipse cx="12" cy="12" rx="5.5" ry="8"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="1.5" fill="currentColor" stroke-width="1.8"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};

export function icon(name, cls = '') {
  return `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}
