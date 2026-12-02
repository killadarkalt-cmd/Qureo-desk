import { chromium } from 'playwright';

const urls = [
  'https://me-portal.qureo.education/login',
  'https://me-tp.qureo.education',
];

const b = await chromium.launch({ args: ['--no-sandbox'] });

for (const url of urls) {
  const p = await b.newPage();
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(5000);

  console.log('\n===== ' + url);
  console.log('LANDED: ' + p.url());
  console.log('TITLE: ' + (await p.title().catch(() => '')));
  console.log('FRAMES: ' + p.frames().length);

  for (const f of p.frames()) {
    console.log('--- frame: ' + f.url());
    const info = await f.evaluate(() => ({
      els: [...document.querySelectorAll('input,button,select,a')].slice(0, 25).map((e) =>
        [e.tagName, 'type=' + (e.type || ''), 'name=' + (e.name || ''), 'id=' + (e.id || ''),
         'ph=' + (e.placeholder || ''), 'txt=' + (e.innerText || '').trim().slice(0, 30)].join(' ')),
      body: (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 500),
    })).catch((e) => ({ err: e.message }));
    console.log(JSON.stringify(info, null, 1));
  }

  await p.screenshot({ path: 'login-' + urls.indexOf(url) + '.png', fullPage: true }).catch(() => {});
  await p.close();
}

await b.close();
