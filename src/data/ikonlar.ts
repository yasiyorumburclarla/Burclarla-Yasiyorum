// Burç sembolleri ve arayüz ikonları (24x24, çizgi)
export const SEMBOL: Record<string, string> = {
  koc: 'M12 21V9M12 9C12 5 10 3 7.5 3S4 5 4 7s1.5 3 3 3M12 9c0-4 2-6 4.5-6S20 5 20 7s-1.5 3-3 3',
  boga: 'M18 15a6 6 0 1 1-12 0a6 6 0 1 1 12 0M4 3c1 4 4 6 8 6s7-2 8-6',
  ikizler: 'M5 3c4 2 10 2 14 0M5 21c4-2 10-2 14 0M9 4.5v15M15 4.5v15',
  yengec: 'M10.5 9a3 3 0 1 1-6 0a3 3 0 1 1 6 0M19.5 15a3 3 0 1 1-6 0a3 3 0 1 1 6 0M4.5 9C6 4 15 3 20 7M19.5 15C18 20 9 21 4 17',
  aslan: 'M10 14a3 3 0 1 1-6 0a3 3 0 1 1 6 0M9.5 12C8 9 7 8 7 6.5A4.5 4.5 0 0 1 16 6.5C16 10 13 14 13 18a3 3 0 0 0 6 0',
  basak: 'M3 5c2 0 2 1 2 3v10M5 8c0-4 5-4 5 0v10M10 8c0-4 5-4 5 0v9c0 2 2 4 5 4M15 11c4-4 7 0 4 4c-1.5 2-4 4-7 5',
  terazi: 'M3 20h18M3 16h6c-6-4-3-11 3-11s9 7 3 11h6',
  akrep: 'M3 5c2 0 2 1 2 3v10M5 8c0-4 5-4 5 0v10M10 8c0-4 5-4 5 0v9c0 3 2 3 5 3M17.5 17.5l2.5 2.5l-2.5 2.5',
  yay: 'M4 20L20 4M12 4h8v8M6 10l8 8',
  oglak: 'M3 5c3 0 3 3 3 6v5M6 9c0-5 6-5 6 0v7c0 3-1 5-4 5M12 15a3.5 3.5 0 1 1 3.5 3.5C13 18.5 12 17 12 15',
  kova: 'M3 10l3.5-3l3.5 3l3.5-3l3.5 3l3.5-3M3 17l3.5-3l3.5 3l3.5-3l3.5 3l3.5-3',
  balik: 'M6 3c4 5 4 13 0 18M18 3c-4 5-4 13 0 18M4 12h16',
};
export const IKON = {
  belge: 'M6 3h9l4 4v14H6zM14 3v5h5M9 14l2 2l4-4',
  kilit: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  yildiz: 'M12 3.5l2.6 5.4l5.9.8l-4.3 4.1l1.1 5.9L12 16.9l-5.3 2.8l1.1-5.9L3.5 9.7l5.9-.8z',
  kamera: 'M3 7h12v10H3zM15 11l6-3v8l-6-3',
  ses: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3M6 11a6 6 0 0 0 12 0M12 17v4',
  yazi: 'M4 5h16v11H9l-5 4z',
  takvim: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  tik: 'M5 12l5 5l9-10',
  ev: 'M4 11l8-7l8 7v9H4z',
  cuzdan: 'M4 7h16v12H4zM4 7l11-3v3M15 13h2',
  ayar: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  kisi: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21c0-5 4-7 8-7s8 2 8 7',
  resim: 'M4 5h16v14H4zM4 16l5-5l4 4l3-3l4 4',
  grafik: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  tel: 'M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4c0 1-1 2-2 2C10 21 3 14 3 6c0-1 1-2 2-2',
};
export const svg = (d: string, boy = 20) => `<svg aria-hidden="true" width="${boy}" height="${boy}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
