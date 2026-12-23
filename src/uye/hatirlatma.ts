// Üye panelinde randevu bildirimlerini tek dokunuşla açan kart. Ayrıntılı tercihler /bildirimler/ sayfasındadır.
import { BOS_TERCIH, destek, sunucuDurumu, tercihOku, tercihYaz } from '../uygulama/bildirim';
import { $, bildir } from './arayuz';

export async function hatirlatmaKarti() {
  const yer = $('#hatirlatma'), d = destek();
  if (!yer || d === 'yok') return;
  const tercih = await tercihOku();
  if (!yer.isConnected || tercih?.randevu) return;
  const kart = (dugme: string) => { yer.innerHTML = `<div class="kart vurgu"><h2>Randevunu kaçırma</h2><p>Randevun onaylanınca ve başlamadan önce telefonuna haber verelim.</p>${dugme}</div>`; };
  if (d === 'yukle') return kart('<a class="btn ana" href="/uygulama/#yukle">Önce uygulamayı yükle</a>');
  if (d === 'engelli') return kart('<a class="btn ikinci" href="/bildirimler/">Bildirim izni nasıl açılır?</a>');
  const { anahtar } = await sunucuDurumu();
  if (!yer.isConnected) return;
  kart('<button class="btn ana">Hatırlatmaları aç</button>');
  $<HTMLButtonElement>('button', yer).addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement; b.disabled = true;
    try { await tercihYaz({ ...(tercih ?? BOS_TERCIH()), randevu: true, mesaj: true }, anahtar); yer.innerHTML = ''; bildir('Hatırlatmalar açıldı.'); } catch (h) { bildir((h as Error).message, true); b.disabled = false; }
  });
}
