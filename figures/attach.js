import {validFigure} from './spec.js?v=2';

export function appendFigure(target,figure) {
  if(!validFigure(figure))return;
  const url=new URL('./viewer.html',import.meta.url);
  url.search='v=5';
  url.hash=encodeURIComponent(JSON.stringify(figure));
  const link=document.createElement('a');
  link.href=url.href;link.target='_blank';link.rel='noopener';link.textContent='打开图解大图 ↗';
  const panel=document.createElement('iframe');
  url.search='v=5&inline';panel.src=url.href;panel.title=figure.title;panel.loading='lazy';
  panel.style.cssText='display:block;width:100%;height:470px;border:0;margin-top:8px';
  panel.onload=()=>{
    const article=panel.contentDocument?.getElementById('scene')?.shadowRoot?.querySelector('article');
    if(!article)return;
    const resize=new ResizeObserver(()=>{
      if(!panel.isConnected){resize.disconnect();return;}
      panel.style.height=Math.min(1400,Math.max(470,article.scrollHeight+55))+'px';
    });resize.observe(article);
  };
  target.append(link,panel);
}
