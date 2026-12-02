import { createHash } from 'crypto';
import fs from 'fs';

const FILE = './cache.json';
const mem = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
let dirty = false;

export const keyOf = (ctx) =>
  createHash('sha1').update(ctx.lesson + '|' + (ctx.fields || []).map((f) => f.label).join('|')).digest('hex');

export const get = (k) => mem[k] || null;

export function put(k, code) {
  if (mem[k]) return;
  mem[k] = code;
  dirty = true;
}

setInterval(() => {
  if (!dirty) return;
  fs.writeFile(FILE, JSON.stringify(mem), () => { dirty = false; });
}, 5000);
