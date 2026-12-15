((path, width, height) => {
  document.body.replaceChildren();
  document.body.style.cssText = 'margin:0;padding:16px;background:#777';
  const f = document.createElement('iframe');
  f.id = 'mobile-audit';
  f.src = path;
  f.style.cssText = `display:block;width:${width}px;height:${height}px;border:0;background:#fff`;
  document.body.append(f);
  return `frame ${width}x${height} -> ${path}`;
})('/pt-BR/transactions', 390, 844)
