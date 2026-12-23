// Strich-Icons (D-140). Die Linienstärke kommt aus CSS (.ico, --stem in
// theme.css) und folgt der Schrift daneben. Die Formen sind deshalb auf
// kräftige Linien ausgelegt: wenige Details, genug Luft zwischen den Strichen.
const PATHS = {
  pen: '<path d="M4.5 19.5 6 13.8l9.2-9.2 4.2 4.2-9.2 9.2z"/>',
  trash: '<path d="M4 8h16M10 3h4"/><path d="M6.5 8 7.5 21h9l1-13"/>',
  key: '<circle cx="7.5" cy="16.5" r="4.5"/><path d="M10.8 13.2 20 4M16.5 7.5 19 10"/>',
  list: '<path d="M10 6h10M10 12h10M10 18h10M4 6h.01M4 12h.01M4 18h.01"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  'eye-off': '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><path d="M4 4l16 16"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  alert: '<path d="M12 4v10M12 19.5h.01"/>',
  go: '<path d="M9 5l7 7-7 7"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ico${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
}
