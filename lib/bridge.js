export const BRIDGE = `(function () {
  if (window.__qs) return;
  const visible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const SKIP = ['hidden','checkbox','radio','submit','button','range','color','file'];
  const fields = () => [...document.querySelectorAll('textarea, input, [contenteditable="true"]')]
    .filter((el) => {
      if (!visible(el) || el.disabled || el.readOnly) return false;
      if (el.tagName === 'INPUT' && SKIP.includes((el.type || 'text').toLowerCase())) return false;
      return true;
    });
  const lessonText = () => {
    const sels = ['main','article','[role="main"]','[class*="instruction" i]','[class*="lesson" i]',
                  '[class*="task" i]','[class*="question" i]','[class*="prompt" i]'];
    for (const s of sels) {
      const best = [...document.querySelectorAll(s)].filter(visible)
        .map((n) => (n.innerText || '').trim()).filter((t) => t.length >= 25)
        .sort((a, b) => b.length - a.length)[0];
      if (best) return best.slice(0, 6000);
    }
    return (document.body.innerText || '').trim().slice(0, 6000);
  };
  const btn = (re) => [...document.querySelectorAll('button,[role="button"],a,input[type="button"],input[type="submit"]')]
    .find((el) => {
      if (!visible(el) || el.disabled) return false;
      const t = String(el.value || el.innerText || el.getAttribute('aria-label') || '').trim();
      return t && t.length <= 40 && re.test(t);
    });
  window.__qs = {
    read() {
      return {
        url: location.href,
        lesson: lessonText(),
        fields: fields().slice(0, 12).map((el, i) => ({
          index: i, tag: el.tagName.toLowerCase(),
          label: String(el.getAttribute('aria-label') || el.getAttribute('placeholder') ||
            (el.closest('li,p,div')?.innerText || '')).replace(/\\s+/g, ' ').trim().slice(0, 80),
          value: el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? el.value : el.innerText
        }))
      };
    },
    write(index, code) {
      const el = fields()[index];
      if (!el) return { ok: false };
      el.scrollIntoView({ block: 'center' });
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.focus();
        const proto = el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, code);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true };
      }
      el.focus();
      document.execCommand('selectAll', false, null);
      document.execCommand('insertText', false, code);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return { ok: true };
    },
    async run() {
      const b = btn(/تشغيل|شغّل|شغل|\\brun\\b/i);
      if (!b) return { clicked: false };
      b.scrollIntoView({ block: 'center' });
      b.click();
      await new Promise((r) => setTimeout(r, 1200));
      const errs = [...document.querySelectorAll('[role="alert"],[class*="error" i],[class*="fail" i],[class*="wrong" i]')]
        .filter(visible).map((n) => n.innerText.trim()).filter(Boolean).slice(0, 4).join(' | ');
      return { clicked: true, errors: errs, after: (document.body.innerText || '').slice(-2200) };
    },
    next() {
      const b = btn(/التالي|التالى|متابعة|\\bnext\\b|\\bcontinue\\b/i);
      if (!b) return false;
      b.click();
      return true;
    }
  };
})()`;
