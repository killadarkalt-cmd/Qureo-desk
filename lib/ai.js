const KEY = process.env.GEMINI_API_KEY;AQ.Ab8RN6IRpl_oAIuE_HaIYnyxmsYtXq32dVdCUxqrtCnaDWdeOA
const MODEL = process.env.AI_MODEL || 'gemini-3.5-flash-lite';
const URL_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const SYSTEM = {
  auto: 'You complete QUREO coding tasks. Reply with ONLY code inside one fenced block. Multiple fields: prefix each block with [0], [1]. No prose in code.',
  check: 'Decide if the code and run output satisfy the task. First line: VERDICT: PASS, VERDICT: FAIL or VERDICT: UNSURE, then a short reason. If not PASS, include corrected code in a fenced block.',
};

export async function ask(mode, ctx) {
  const body = [
    `Lesson:\n${ctx.lesson || '(none)'}`,
    `Fields:\n${(ctx.fields || []).map((f) => `[${f.index}] ${f.label}: ${JSON.stringify(f.value)}`).join('\n')}`,
    ctx.after ? `Output:\n${ctx.after}` : '',
    ctx.errors ? `Errors:\n${ctx.errors}` : '',
    ctx.history?.length ? `Failed before:\n${ctx.history.join('\n')}` : '',
  ].filter(Boolean).join('\n\n---\n\n');

  const r = await fetch(`${URL_BASE}/${MODEL}:generateContent?key=${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM[mode] }] },
      contents: [{ role: 'user', parts: [{ text: body }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 1200 },
    }),
  });
  if (!r.ok) throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const j = await r.json();
  return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}

export const blocks = (t) => [...t.matchAll(/```[a-z0-9_-]*\n([\s\S]*?)```/gi)]
  .map((m) => {
    const i = m[1].match(/^\[(\d+)\]\s*\n([\s\S]*)$/);
    return i ? { index: +i[1], code: i[2].trim() } : { index: null, code: m[1].trim() };
  }).filter((b) => b.code);

export const verdict = (t) => {
  const m = t.match(/VERDICT:\s*(PASS|FAIL|UNSURE)/i);
  return { v: m ? m[1].toUpperCase() : 'FAIL', note: t.replace(/VERDICT:\s*\w+/i, '').trim().slice(0, 160) };
};
