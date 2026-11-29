const prefix = new URL('.',import.meta.url).pathname + ':clips:';
const scopePrefix = scope => prefix + encodeURIComponent(scope) + ':';

export function sortedClips(clips){
  return clips.sort((a,b)=>a.order-b.order || a.book.localeCompare(b.book) || a.page-b.page ||
    a.time-b.time || a.turn.localeCompare(b.turn) || a.role-b.role || a.offset-b.offset);
}
export function loadClips(scope){
  const start=scopePrefix(scope), clips=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(key?.startsWith(start)) clips.push(JSON.parse(localStorage.getItem(key)));
  }
  return sortedClips(clips);
}
export function saveClip(scope,clip){
  const id=JSON.stringify([clip.turn,clip.role,clip.offset,clip.role>=2?clip.text:clip.text.length]);
  const key=scopePrefix(scope)+id;
  localStorage.setItem(key,JSON.stringify(clip));
  return key;
}
export function renderClips(target,scope,renderSlide){
  target.replaceChildren();
  if(!scope)return;
  try {
    const clips=loadClips(scope);
    if(!clips.length){target.textContent='选中原文或问答中的文字，点「写入笔记」即可摘录。';return;}
    for(const c of clips){
      const item=document.createElement('section'), heading=document.createElement('small'), text=document.createElement('p');
      heading.textContent=[c.book,c.page?'第 '+c.page+' 页':'全文',['提问','回答','原文','译文','整页课件'][c.role]].filter(Boolean).join('　');
      item.append(heading);target.append(item);
      if(c.role===4 && renderSlide) renderSlide(item,c);
      else {text.textContent=c.text;item.append(text);}
    }
  }catch{target.textContent='无法读取摘录，请检查浏览器存储权限。';}
}

export function enableClipSelection(resolve,onSaved,report,source,onAsk){
  const button=document.createElement('button');
  button.className='selection-note';button.textContent='写入笔记';button.hidden=true;document.body.append(button);
  const ask=onAsk && document.createElement('button');
  if(ask){ask.className='selection-note';ask.textContent='引用到提问';ask.hidden=true;document.body.append(ask);}
  let picked;
  function update(){
    const s=getSelection(),range=s?.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
    const start=range && range.startContainer;
    const body=start && (start.nodeType===1?start:start.parentElement)?.closest('.msg-body,.source-excerpt,.textLayer,.translation');
    const article=body?.closest('.msg');
    const meta=body && body.contains(range.endContainer) && body.getClientRects().length && (article?resolve(article):source?.(body));
    const text=meta && s.toString().trim();
    picked=null;button.hidden=true;if(ask)ask.hidden=true;
    if(!text)return;
    const before=range.cloneRange();before.selectNodeContents(body);before.setEnd(range.startContainer,range.startOffset);
    const offset=before.toString().length;
    picked={scope:meta.scope,clip:{...meta.clip,offset,text}};
    const rect=range.getBoundingClientRect();button.hidden=false;
    const canAsk=ask && meta.clip.role===2 && body.closest('#reading');
    if(ask)ask.hidden=!canAsk;
    const gap=canAsk?4:0, width=button.offsetWidth+(canAsk?ask.offsetWidth+gap:0);
    const left=Math.max(6,Math.min(rect.left,innerWidth-width-6));
    const top=Math.max(5,Math.min(rect.top-button.offsetHeight-5,innerHeight-button.offsetHeight-5));
    button.style.left=left+'px';button.style.top=top+'px';
    if(canAsk){ask.style.left=left+button.offsetWidth+gap+'px';ask.style.top=top+'px';}
  }
  document.addEventListener('selectionchange',update);
  document.addEventListener('scroll',()=>{if(!button.hidden)update();},true);
  button.onpointerdown=e=>e.preventDefault();
  if(ask){
    ask.onpointerdown=e=>e.preventDefault();
    ask.onclick=()=>{
      if(!picked)return;
      const clip=picked.clip;
      getSelection().removeAllRanges();button.hidden=ask.hidden=true;
      onAsk(clip);
    };
  }
  button.onclick=()=>{
    if(!picked)return;
    try{
      saveClip(picked.scope,picked.clip);
      getSelection().removeAllRanges();button.hidden=true;if(ask)ask.hidden=true;onSaved();
    }catch{report('未能写入笔记，请检查浏览器存储空间。');}
  };
}
