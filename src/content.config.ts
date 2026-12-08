import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const burcYorumu = z.object({
  genel: z.string(),
  ask: z.string(),
  kariyer: z.string(),
  saglik: z.string(),
  sansliGun: z.string().optional(),
  puan: z.number().min(1).max(5).optional(),
});

const BURC_KEYS = ['koc','boga','ikizler','yengec','aslan','basak','terazi','akrep','yay','oglak','kova','balik'] as const;

const haftalik = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/haftalik' }),
  schema: z.object({
    baslik: z.string(),
    baslangic: z.coerce.date(),
    bitis: z.coerce.date(),
    ozet: z.string(),
    taslak: z.boolean().default(false),
    burclar: z.object(Object.fromEntries(BURC_KEYS.map((k) => [k, burcYorumu])) as Record<(typeof BURC_KEYS)[number], typeof burcYorumu>),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    baslik: z.string(),
    aciklama: z.string(),
    tarih: z.coerce.date(),
    etiketler: z.array(z.string()).default([]),
    kapak: z.string().optional(),
    taslak: z.boolean().default(false),
  }),
});

export const collections = { haftalik, blog };
