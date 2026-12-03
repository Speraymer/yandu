import {validFigure} from './spec.js';

export function appendFigure(target,figure) {
  if(!validFigure(figure))return;
  const url=new URL('./viewer.html',import.meta.url);
  url.hash=encodeURIComponent(JSON.stringify(figure));
  const link=document.createElement('a');
  link.href=url.href;link.target='_blank';link.rel='noopener';link.textContent='打开图解大图 ↗';
  const panel=document.createElement('iframe');
  url.search='inline';panel.src=url.href;panel.title=figure.title;panel.loading='lazy';
  panel.style.cssText='display:block;width:100%;height:470px;border:0;margin-top:8px';
  target.append(link,panel);
}
