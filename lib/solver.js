import { chromium } from 'playwright';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { BRIDGE } from './bridge.js';
import { ask, blocks, verdict } from './ai.js';
import { get, put, keyOf } from './cache.js';

const LOGIN = process.env.LOGIN_URL || 'https://me-portal.qureo.education/login';
const TARGET = process.env.TARGET_URL || 'https://me-tp.qureo.education';
const FIX_ROUNDS = Number(process.env.FIX_ROUNDS || 3);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function solve({ username, password, chapters, startChapter = 1, log, stop }) {
  const dir = await mkdtemp(join(tmpdir(), 'qs-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: true,
    viewport: { width: 1366, height: 900 },
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());

  try {
    log('فتح صفحة الدخول');
    await page.goto(LOGIN, { waitUntil: 'domcontentloaded', timeout: 45000 });

    await page.fill('input[name="username"], input#username, input[type="text"]', username);
    await page.fill('input[type="password"], input[name="password"]', password);
    await page.keyboard.press('Enter');
    await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
    log('بعد الدخول: ' + page.url());

    if (await page.$('input[type="password"]')) {
      log('الدخول لم ينجح — ' + (await page.content()).replace(/\s+/g, ' ').slice(0, 900));
      return;
    }

    if (!page.url().includes('me-tp')) {
      await page.goto(TARGET, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    }
    await page.evaluate(BRIDGE);

    for (let ch = startChapter; ch < startChapter + chapters; ch++) {
      if (stop()) { log('تم الإيقاف'); return; }
      log(`— الفصل ${ch} —`);
      let passed = false;
      const history = [];

      for (let round = 1; round <= FIX_ROUNDS + 1 && !passed; round++) {
        const c = await page.evaluate(() => window.__qs.read());
        if (!c.fields.length) { log('لا توجد حقول قابلة للكتابة — تخطي'); break; }

        const ck = keyOf(c);
        let code = get(ck);
        const cached = !!code;
        if (code) log('من الذاكرة');
        else code = await ask('auto', { ...c, history });

        const parts = blocks(code);
        if (!parts.length) { log('رد بلا كود'); break; }

        for (const b of parts) {
          await page.evaluate(([i, k]) => window.__qs.write(i, k), [b.index ?? 0, b.code]);
        }
        const res = await page.evaluate(() => window.__qs.run());
        if (!res.clicked) { log('زر التشغيل غير موجود'); break; }

        const v = verdict(await ask('check', { ...c, after: res.after, errors: res.errors, history }));
        log(`جولة ${round}: ${v.v}${v.note ? ' — ' + v.note : ''}`);

        if (v.v === 'PASS') { passed = true; if (!cached) put(ck, code); break; }
        history.push(blocks(v.note)[0]?.code || v.note);
        await sleep(600);
      }

      if (!passed) log(`الفصل ${ch}: لم ينجح`);
      const moved = await page.evaluate(() => window.__qs.next());
      if (!moved) { log('لا يوجد زر تالٍ — توقف'); break; }
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.evaluate(BRIDGE);
      await sleep(1200);
    }
  } finally {
    await ctx.close();
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
        }
