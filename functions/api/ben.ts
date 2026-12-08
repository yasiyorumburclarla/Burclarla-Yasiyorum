import { type Env, json } from '../_lib/ortak';
export const onRequestGet: PagesFunction<Env> = async ({ data }) => json({ email: data.kullanici });
