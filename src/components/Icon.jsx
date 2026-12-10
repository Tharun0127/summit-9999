// Hi-fi deck icon set: chunky square-cut lines with a tinted fill behind, 24×24 grid.
// Each entry is [tinted shape, outline].
const ICONS = {
  home: ['M6 4l14 8-14 8z', 'M6 4l14 8-14 8z'],
  radar: ['M12 12V3a9 9 0 0 1 9 9z', 'M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5M12 12l6.5-6.5M11 11h2v2h-2z'],
  route: ['M15 3h6v6h-6zM3 15h6v6H3z', 'M15 3h6v6h-6zM3 15h6v6H3zM6 15V9h6V6h3M9 18h9v-5'],
  plan: ['M4 11h4v9H4zM10 4h4v16h-4zM16 8h4v12h-4z', 'M4 11h4v9H4zM10 4h4v16h-4zM16 8h4v12h-4z'],
  mocks: ['M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z', 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  settings: ['M13 4h4v6h-4zM7 14h4v6H7z', 'M3 7h10M17 7h4M13 4h4v6h-4zM3 17h4M11 17h10M7 14h4v6H7z'],
  peak: ['M2 20L9 7l4 7 3-4 6 10z', 'M2 20L9 7l4 7 3-4 6 10zM9 7V2h5l-1.5 1.5L14 5H9'],
  book: ['M3 5l9 2v14l-9-2z', 'M3 5l9 2 9-2v14l-9 2-9-2zM12 7v14'],
  pencil: ['M4 20l1-5L16 4l4 4L9 19z', 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4'],
  warning: ['M12 3l10 18H2z', 'M12 3l10 18H2zM12 10v5M12 17.5v1'],
  close: ['', 'M5 5l14 14M19 5L5 19'],
  check: ['M3 3h18v18H3z', 'M6.5 12.5l4 4 7-9'],
  cross: ['M3 3h18v18H3z', 'M8 8l8 8M16 8l-8 8'],
  pending: ['M7 21l5-8 5 8z', 'M5 3h14M5 21h14M7 3l10 18M17 3L7 21'],
  plus: ['M3 3h18v18H3z', 'M12 7v10M7 12h10'],
  dash: ['', 'M6 12h12'],
  flame: ['M12 13c3 2 3 4 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z', 'M13 2c1 5 6 7 6 13a7 7 0 0 1-14 0c0-3 1-5 3-7 0 2 1 3 2 3 2-2 1-6 3-9z'],
  timer: ['M12 13V6a7 7 0 0 1 7 7z', 'M12 6a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM9 2h6M12 2v4M12 13l4-4'],
  stack: ['M12 3l10 5-10 5L2 8z', 'M12 3l10 5-10 5L2 8zM2 12.5l10 5 10-5M2 17l10 5 10-5'],
  sheet: ['M15 2l5 5h-5z', 'M5 2h10l5 5v15H5zM15 2v5h5M8.5 12h8M8.5 16h8'],
  trophy: ['M7 3h10v7a5 5 0 0 1-10 0z', 'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 15v4M8 21h8'],
  medal: ['M12 10a6 6 0 1 1 0 12 6 6 0 0 1 0-12z', 'M12 10a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM8.5 11L5 2h5l2 6 2-6h5l-3.5 9'],
  target: ['M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 1v6M12 17v6M1 12h6M17 12h6'],
  up: ['M12 5l8 13H4z', 'M12 5l8 13H4z'],
  down: ['M12 19L4 6h16z', 'M12 19L4 6h16z'],
};

export default function Icon({ name }) {
  const [fill, line] = ICONS[name];
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" strokeLinejoin="miter">
      {fill && <path d={fill} fill="currentColor" fillOpacity=".3" stroke="none" />}
      <path d={line} />
    </svg>
  );
}
