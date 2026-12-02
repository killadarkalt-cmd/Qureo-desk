import express from 'express';
import { randomUUID } from 'crypto';
import { solve } from './lib/solver.js';

const app = express();
app.use(express.json());
app.use(express.static('public'));

const MAX_RUNNING = 1;
const MAX_QUEUE = 8;
const MAX_CHAPTERS = 40;
const PER_IP_DAILY = 2;

const jobs = new Map();
const queue = [];
const ipLog = new Map();
let running = 0;

function limitOk(ip) {
  const day = new Date().toISOString().slice(0, 10);
  const rec = ipLog.get(ip);
  if (!rec || rec.day !== day) { ipLog.set(ip, { day, n: 1 }); return true; }
  if (rec.n >= PER_IP_DAILY) return false;
  rec.n++;
  return true;
}

const emit = (job, m) => { job.events.push(m); job.listeners.forEach((fn) => fn(m)); };

app.post('/api/jobs', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'بيانات ناقصة' });
  if (queue.length >= MAX_QUEUE) return res.status(429).json({ error: 'الطابور ممتلئ، جرّب بعد قليل' });
  if (!limitOk(req.ip)) return res.status(429).json({ error: 'تجاوزت الحد اليومي — طلبان في اليوم' });

  const job = {
    id: randomUUID(), events: [], listeners: [], stopped: false,
    chapters: Math.min(MAX_CHAPTERS, Math.max(1, +req.body.chapters || 10)),
    startChapter: Math.max(1, +req.body.startChapter || 1),
    username, password,
  };
  jobs.set(job.id, job);
  queue.push(job);
  res.json({ id: job.id, position: queue.length });
  pump();
});

function pump() {
  while (running < MAX_RUNNING && queue.length) {
    const job = queue.shift();
    running++;
    const log = (m) => emit(job, m);
    solve({ ...job, log, stop: () => job.stopped })
      .then(() => emit(job, '__DONE__'))
      .catch((e) => emit(job, '__ERROR__ ' + e.message))
      .finally(() => { running--; job.password = null; job.finishedAt = Date.now(); setTimeout(pump, 1500); });
  }
}

app.get('/api/jobs/:id/stream', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).end();
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  job.events.forEach((m) => res.write(`data: ${JSON.stringify(m)}\n\n`));
  const fn = (m) => res.write(`data: ${JSON.stringify(m)}\n\n`);
  job.listeners.push(fn);
  req.on('close', () => { job.listeners = job.listeners.filter((x) => x !== fn); });
});

app.post('/api/jobs/:id/stop', (req, res) => {
  const job = jobs.get(req.params.id);
  if (job) job.stopped = true;
  res.json({ ok: true });
});

setInterval(() => {
  const cutoff = Date.now() - 3 * 3600e3;
  for (const [id, j] of jobs) if ((j.finishedAt || 0) < cutoff) jobs.delete(id);
}, 3600e3);

app.listen(process.env.PORT || 7860, () => console.log('up'));
