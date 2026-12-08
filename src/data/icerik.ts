import { getCollection } from 'astro:content';
export const haftalar = async () =>
  (await getCollection('haftalik', ({ data }) => !data.taslak)).sort((a, b) => b.data.baslangic.valueOf() - a.data.baslangic.valueOf());
export const yazilar = async () =>
  (await getCollection('blog', ({ data }) => !data.taslak)).sort((a, b) => b.data.tarih.valueOf() - a.data.tarih.valueOf());
