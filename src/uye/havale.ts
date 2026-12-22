// Havale/EFT ile ödeme: tarayıcı ile sunucunun birlikte kullandığı kurallar.
export type HavaleAyari = { iban: string; ad: string; banka: string; deneme: boolean; saat: number };
// Deneme açıkken gerçek hesap hiçbir üyeye gösterilmez.
export const VARSAYILAN_HAVALE: HavaleAyari = { iban: '', ad: '', banka: '', deneme: true, saat: 2 };
export const ORNEK_HESAP = { iban: 'TR000000000000000000000000', ad: 'ÖRNEK HESAP', banka: 'Örnek Banka' };
export const HAVALE_DURUM = { bekliyor: 'Bekleniyor', onaylandi: 'Onaylandı', gelmedi: 'Para gelmedi', vazgecti: 'Vazgeçildi', iade: 'İade edilecek' } as const;
export type HavaleDurumu = keyof typeof HAVALE_DURUM;

export const ibanDuzelt = (v: unknown) => String(v ?? '').replace(/[\s-]/g, '').toUpperCase();
export const ibanYaz = (iban: string) => iban.replace(/(.{4})(?=.)/g, '$1 ');
// Türkiye IBAN'ı: TR + 24 rakam, mod 97 denetimi
export function ibanGecerli(iban: string) {
  if (!/^TR\d{24}$/.test(iban)) return false;
  let k = 0;
  for (const c of `${iban.slice(4)}2927${iban.slice(2, 4)}`) k = (k * 10 + Number(c)) % 97;
  return k === 1;
}
export type HavaleBilgi = { id: string; kod: string; tutar: number; durum: HavaleDurumu; bildirim: number | null; iade_gonderilen: number; deneme: number; hesap: { iban: string; ad: string; banka: string } | null };
