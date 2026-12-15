await (async (frameId = 'mobile-audit') => {
  const f = document.getElementById(frameId);
  const w = f ? f.contentWindow : window;
  const d = w.document;
  const scope = d.querySelector('[role=dialog][data-state=open],[role=alertdialog][data-state=open]') ?? d.body;
  const fields = [...scope.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable=true]')]
    .filter((el) => el.getBoundingClientRect().width > 1);
  const out = [];
  for (const el of fields) {
    el.focus();
    await new Promise((resolve) => setTimeout(resolve, 350));
    const r = el.getBoundingClientRect();
    const vv = w.visualViewport;
    const top = vv ? vv.offsetTop : 0;
    const height = vv ? vv.height : w.innerHeight;
    const visible = r.top >= top && r.bottom <= top + height;
    const hit = d.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 12));
    const cover = hit && hit !== el && !el.contains(hit) && !hit.contains(el) ? (hit.getAttribute('data-slot') || hit.tagName.toLowerCase()) : null;
    const name = (el.labels?.[0]?.textContent || el.getAttribute('aria-label') || el.name || el.type || '').trim();
    out.push(`${name}: ${visible ? 'visível' : 'FORA DA ÁREA VISÍVEL'}${cover ? ` / COBERTO por ${cover}` : ''} (top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} área=${Math.round(height)})`);
  }
  d.activeElement?.blur();
  return out.join('\n') || 'nenhum campo';
})()
