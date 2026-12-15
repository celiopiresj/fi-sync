((mode = 'spacing', frameId = 'mobile-audit') => {
  const f = document.getElementById(frameId);
  const d = (f ? f.contentWindow : window).document;
  const styleId = mode === 'spacing' ? 'mobile-qa-spacing' : 'mobile-qa-font';
  d.getElementById(styleId)?.remove();
  const style = d.createElement('style');
  style.id = styleId;
  style.textContent = mode === 'spacing'
    ? '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'
    : `html { font-size: ${mode} !important; }`;
  d.head.append(style);
  return `estilo de teste aplicado: ${mode}`;
})('spacing')
