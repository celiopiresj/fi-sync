((selector = null, frameId = 'mobile-audit') => {
  const f = document.getElementById(frameId);
  const d = (f ? f.contentWindow : window).document;
  const longText = 'Supermercado Pão de Açúcar Unidade Avenida Brigadeiro Faria Lima compra parcelada em doze vezes';
  const token = 'PAGAMENTOFATURACARTAOCREDITO000123456789XYZ';
  const money = /(R\$|US\$|\$|€)\s?-?[\d.,]+|-?\d{1,3}(\.\d{3})*,\d{2}/;
  const areas = selector
    ? [...d.querySelectorAll(selector)]
    : [d.querySelector('[role=dialog][data-state=open]') ?? d.querySelector('main') ?? d.body];
  const nodes = [];
  for (const area of areas) {
    const walker = d.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
  }
  let n = 0;
  for (const t of nodes) {
    const s = t.textContent.trim();
    if (!s || t.parentElement.closest('script,style,svg')) continue;
    if (money.test(s)) { t.textContent = '-R$ 1.234.567.890,12'; n++; continue; }
    if (s.length >= 4) { t.textContent = n % 3 === 2 ? token : longText; n++; }
  }
  return `${n} textos trocados em ${areas.length} área(s) (texto longo, palavra sem espaços, valor grande)`;
})()
