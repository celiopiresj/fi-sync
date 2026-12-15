((frameId = 'mobile-audit', max = 12) => {
  const f = document.getElementById(frameId);
  const w = f ? f.contentWindow : window;
  const d = w.document;
  const root = d.documentElement;
  const vw = root.clientWidth;
  const vh = w.innerHeight;
  const cs = (el) => w.getComputedStyle(el);
  const label = (el) => {
    const slot = el.getAttribute('data-slot');
    const text = (el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.getAttribute('placeholder') || el.textContent || '')
      .trim().replace(/\s+/g, ' ').slice(0, 50);
    return `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ''} "${text}"`;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const s = cs(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  };
  const clipperOf = (el) => {
    for (let p = el.parentElement; p && p !== d.body; p = p.parentElement) {
      const o = cs(p).overflowX;
      if (o !== 'visible') return o;
    }
    return null;
  };
  const outermost = (list) => { const set = new Set(list); return list.filter((el) => !set.has(el.parentElement)); };
  const cap = (list) => (list.length > max ? [...list.slice(0, max), `... +${list.length - max}`] : list);
  const all = [...d.body.querySelectorAll('*')].filter(shown);
  const dialog = d.querySelector('[role=dialog][data-state=open],[role=alertdialog][data-state=open]');
  const scope = dialog ?? d.body;

  const outside = outermost(all.filter((el) => {
    const r = el.getBoundingClientRect();
    return (r.right > vw + 1 || r.left < -1) && cs(el).position !== 'fixed';
  }));
  const interactive = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[role=option],[role=combobox],[role=slider],[tabindex]:not([tabindex="-1"])';
  const isContent = (el) => !el.closest('[aria-hidden=true]') && (el.textContent.trim() || el.matches(interactive) || el.querySelector(interactive));
  const breaksScreen = [], cutAtEdge = [];
  for (const el of outside) {
    const r = el.getBoundingClientRect();
    const clip = clipperOf(el);
    const entry = `${label(el)} x=${Math.round(r.left)}..${Math.round(r.right)} (tela ${vw})`;
    if (!clip) breaksScreen.push(entry);
    else if (/hidden|clip/.test(clip) && isContent(el)) cutAtEdge.push(entry);
  }

  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const spill = [], clipped = [], squeezed = [];
  for (const el of all.filter(ownText)) {
    const s = cs(el);
    if (s.display === 'inline') continue;
    const ox = el.scrollWidth > el.clientWidth + 1;
    const oy = el.scrollHeight > el.clientHeight + 1;
    const clamp = s.getPropertyValue('-webkit-line-clamp');
    if (ox && s.textOverflow === 'ellipsis') clipped.push(`${label(el)} (reticências)`);
    else if (oy && clamp && clamp !== 'none') clipped.push(`${label(el)} (line-clamp)`);
    else if (ox && s.overflowX === 'visible') spill.push(`${label(el)} ${el.scrollWidth}px em ${el.clientWidth}px`);
    else if (ox && /hidden|clip/.test(s.overflowX)) clipped.push(`${label(el)} (cortado na largura)`);
    else if (oy && /hidden|clip/.test(s.overflowY)) clipped.push(`${label(el)} (cortado na altura)`);
    const lineHeight = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2;
    const lines = Math.round(el.clientHeight / lineHeight);
    if (el.clientWidth < 96 && lines >= 3) squeezed.push(`${label(el)} ${el.clientWidth}px, ${lines} linhas`);
  }

  const targets = [...scope.querySelectorAll(interactive)].filter((el) => shown(el) && !el.disabled);
  const tiny = [], small = [], covered = [], unnamed = [];
  for (const el of targets) {
    const r = el.getBoundingClientRect();
    const inText = el.tagName === 'A' && cs(el).display === 'inline' && el.closest('p');
    const min = Math.min(r.width, r.height);
    const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (!inText && min < 24) tiny.push(`${label(el)} ${size}`);
    else if (!inText && min < 44) small.push(`${label(el)} ${size}`);
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x >= 0 && y >= 0 && x <= vw && y <= vh) {
      const hit = d.elementFromPoint(x, y);
      if (hit && !el.contains(hit) && !hit.contains(el)) covered.push(`${label(el)} coberto por ${label(hit)}`);
    }
    const named = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.labels?.length || el.title || el.textContent.trim() || el.getAttribute('placeholder');
    if (!named) unnamed.push(label(el));
  }

  const fieldSel = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]),textarea,select,[contenteditable=""],[contenteditable=true]';
  const fields = [...scope.querySelectorAll(fieldSel)].filter(shown).map((el) => {
    const s = cs(el);
    const issues = [];
    if (parseFloat(s.fontSize) < 16) issues.push(`fonte ${s.fontSize} < 16px (iOS dá zoom ao focar)`);
    if (el.type === 'number') issues.push('type=number');
    const hint = `${el.name ?? ''} ${el.id} ${el.getAttribute('aria-label') ?? ''} ${el.labels?.[0]?.textContent ?? ''}`.toLowerCase();
    if (/valor|amount|preço|price|limite|limit|saldo|balance|parcela|installment/.test(hint) && !/decimal|numeric/.test(el.inputMode)) issues.push('valor sem inputmode decimal');
    if (/e-?mail/.test(hint) && el.type !== 'email' && el.inputMode !== 'email') issues.push('e-mail sem type/inputmode email');
    if (/telefone|phone|celular|whats/.test(hint) && el.type !== 'tel' && el.inputMode !== 'tel') issues.push('telefone sem type/inputmode tel');
    const meta = `type=${el.type ?? '-'} inputmode=${el.inputMode || '-'} enterkeyhint=${el.enterKeyHint || '-'} autocomplete=${el.getAttribute('autocomplete') ?? '-'}`;
    return `${label(el)} ${meta}${issues.length ? ' !! ' + issues.join('; ') : ''}`;
  });

  const bottomBars = all
    .filter((el) => /fixed|sticky/.test(cs(el).position))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom >= vh - 4 && r.top > vh / 2; })
    .map((el) => `${label(el)} ${cs(el).position} h=${Math.round(el.getBoundingClientRect().height)}`);
  const scrollers = all
    .filter((el) => /auto|scroll/.test(cs(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
    .map((el) => `${label(el)} ${el.clientHeight}/${el.scrollHeight}px overscroll=${cs(el).overscrollBehaviorY} touch-action=${cs(el).touchAction}`);

  const b = cs(d.body), h = cs(root);
  const lockLeak = !dialog && (b.overflow === 'hidden' || h.overflow === 'hidden' || b.pointerEvents === 'none' || b.position === 'fixed');

  return JSON.stringify({
    viewport: {
      width: vw, height: vh, dpr: w.devicePixelRatio,
      meta: d.querySelector('meta[name=viewport]')?.content ?? 'AUSENTE',
      paginaRolaNaHorizontal: root.scrollWidth > vw || d.body.scrollWidth > vw,
      dialogAberto: dialog ? label(dialog) : false,
    },
    estouraATela: cap(breaksScreen),
    cortadoNaBorda: cap(cutAtEdge),
    textoVazandoDaCaixa: cap(spill),
    textoCortado: cap(clipped),
    colunaEspremida: cap(squeezed),
    alvoMenorQue24: cap(tiny),
    alvoMenorQue44: cap(small),
    alvoCoberto: cap(covered),
    semNomeAcessivel: cap(unnamed),
    campos: cap(fields),
    barrasFixasNoRodape: bottomBars,
    areasComRolagem: cap(scrollers),
    travaDeRolagemVazou: lockLeak ? { bodyOverflow: b.overflow, htmlOverflow: h.overflow, pointerEvents: b.pointerEvents, position: b.position } : false,
  }, null, 1);
})()
