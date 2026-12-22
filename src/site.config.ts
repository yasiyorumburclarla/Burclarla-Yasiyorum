// Sitenin genel ayarları. E-posta, şehir, Instagram, duyuru şeridi ve ana sayfa başlığı
// panelden değişir (SSS ve metinler bölümü): admin-veri/site-metinleri.json
import metinler from '../admin-veri/site-metinleri.json';

export const SITE = {
  ad: 'Burçlarla Yaşıyorum',
  slogan: 'Haftalık burç yorumları, astroloji rehberleri ve gökyüzünün ritmi',
  // E-posta boşken sitede görünmez. Yalnızca çalışan bir adres yazılmalı.
  ...metinler.iletisim,
  url: 'https://burclarlayasiyorum.com',
};
export const DUYURU = metinler.duyuru;
export const ANA_SAYFA = metinler.anasayfa;
