import {validFigure} from './spec.js?v=2';

export function appendSavedFigure(target,figure) {
  if(!validFigure(figure))return;
  const url=new URL('./viewer.html',import.meta.url);
  url.search='v=5';
  url.hash=encodeURIComponent(JSON.stringify(figure));
  const link=document.createElement('a');
  link.href=url.href;link.target='_blank';link.rel='noopener';link.textContent='查看已保存的图解 ↗';
  target.append(link);
}
