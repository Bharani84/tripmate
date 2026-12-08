// Tripmate design tokens. Teal is final; one font (Inter) everywhere.
export const C = {
  accent: '#0E7F86',
  soft: '#E7F2F3',
  head: '#EEF6F6', // light teal band behind card headers
  border: '#ABD2D5',
  ink: '#0A5F64',
  bg: '#F8F6F2',
  card: '#FFFFFF',
  line: '#ECE3D6',
  divider: '#F6F1EA',
  text: '#1E2235',
  sub: '#5B6175',
  muted: '#8A8F9E',
  ring: '#C9C2B6',
  pill: '#F1EEE9',
  danger: '#D93A3A',
  sunday: '#C2453A',
  saturday: '#1D5FAF',
};

export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  heavy: 'Inter_800ExtraBold',
};


// Colour per group (sheet background, accent, icon tile).
export const SHEET = {
  rem: { bg: '#EEF6F6', fg: '#0E7F86', tile: '#DCEEEE' },
  cal: { bg: '#EEF2F9', fg: '#3E5C8A', tile: '#DDE5F2' },
  buy: { bg: '#FBF6EE', fg: '#C7771A', tile: '#F6E6CF' },
  inbox: { bg: '#F2F0FA', fg: '#5B4FBB', tile: '#E3DFF5' },
};
export const SHOP_SHEET: Record<string, { bg: string; fg: string; tile: string }> = {
  Supermarket: { bg: '#EDF6EA', fg: '#3F8A2E', tile: '#D8ECD1' },
  Pharmacy: { bg: '#F3EEFB', fg: '#7A4FC0', tile: '#E4D8F6' },
  Online: { bg: '#FBF6EE', fg: '#C7771A', tile: '#F6E6CF' },
};
export const shopSheet = (shop: string) => SHOP_SHEET[shop] ?? SHEET.buy;

export const PEOPLE_COLORS = ['#0E7F86', '#B0306A', '#1D5FAF', '#7A5200', '#2A8550', '#6B4FBB'];

// SVG paths shared with the mockup.
export const ICON = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  rem: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  buy: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 19.5h.01M17 19.5h.01',
  set: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  check: 'M20 6L9 17l-5-5',
  plus: 'M12 5v14M5 12h14',
  skip: 'M6 5l8 7-8 7zM18 5v14',
  chevron: 'M9 6l6 6-6 6',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  until: 'M5 12h14M13 6l6 6-6 6',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  views: 'M5 4h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 13h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z',
  month: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 9h16M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01',
  list: 'M4 5h16v6H4zM4 15h16M4 19h10',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
  store: 'M4 9l1.5-5h13L20 9M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11zM5.5 13.5V20h13v-6.5',
  pill: 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7',
  box: 'M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5L12 12l8.5-4.5M12 12v9',
  inbox: 'M4 13l2.5-8h11L20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h5l1 2h4l1-2h5',
};
