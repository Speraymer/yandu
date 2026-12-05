const sectionName=/^(?:(?:[IVX]+|\d+(?:\.\d+)*)\.?\s+)?(?:abstract|introduction|related work|background|methods?|methodology|experiments?|results|discussion|conclusions?|references|acknowledg(?:e)?ments|limitations|摘要|引言|相关工作|参考文献)$/i;
const edgeKey=t=>t.toLowerCase().replace(/\d+/g,'#').replace(/\s+/g,' ').trim();

export function reviewDocument(pages){
  const fonts=new Map(),edges=new Map();
  for(const {lines,n} of pages){
    for(const line of lines){
      if(line.height>0 && line.text.length>18){
        const size=Math.round(line.height*2)/2;
        fonts.set(size,(fonts.get(size)||0)+line.text.length);
      }
      if(line.edge && line.text.length<160){
        const key=line.edge+edgeKey(line.text);
        if(!edges.has(key))edges.set(key,new Set());
        edges.get(key).add(n);
      }
    }
  }
  const base=[...fonts].sort((a,b)=>b[1]-a[1])[0]?.[0]||10;
  return pages.map(({lines,n})=>lines.map((line,i)=>{
    const t=line.text,kind=line.kind,short=t.length<110 && !/[.!?。！？;；]\s*$/.test(t);
    if(line.edge && ((edges.get(line.edge+edgeKey(t))?.size>=3 && (line.edge==='top' || line.height<base*.92) && !/[.!?。！？]$/.test(t)) || /^\s*\d{1,4}\s*$/.test(t)))return 'margin';
    if(line.edge==='bottom' && line.uniform && line.height<base*.92 && /^(?:[\d*†‡∗]+\s*\p{L}|https?:\/\/|doi:|(?:equal contribution|corresponding author)\b)/iu.test(t))return 'footnote';
    if(/^(?:figure|fig\.|table|图|表)\s*(?:\d+|[IVX]+\b)\s*[.:：、]/i.test(t))return 'caption';
    if(n===1 && i<5 && short && line.height>=base*1.38 && line.uniform && t.length>6)return 'title';
    if(sectionName.test(t) || (short && line.uniform && (line.height>base*1.12 || line.bold) && /^(?:\d+(?:\.\d+)*|[IVX]+)\.?\s+\p{L}/u.test(t)))return 'heading';
    if(kind==='formula' && /[=∑∫]/.test(t))return kind;
    if(kind==='table' && /(?:\d+\.\d+\s+){2}/.test(t))return kind;
    if(kind==='reference' && /^\[\d+\]/.test(t))return kind;
    if(kind==='list')return kind;
    if(kind==='affiliation' && short && !/\b(?:we|our|this|these)\b/i.test(t))return kind;
    return 'body';
  }));
}

export function reviewLines(entry,content){
  const items=content.items.filter(x=>typeof x.str==='string');
  const [,y0,,y1]=entry.pdf.view;
  return entry.segments.map((seg,i)=>{
    const runs=seg.parts.map(p=>items[p.item]),first=runs[0];
    const ys=runs.map(x=>(x.transform[5]-y0)/(y1-y0));
    return {text:seg.text,kind:entry.sourceLayout[i].kind,height:first.height,
      uniform:runs.every(x=>Math.abs(x.height-first.height)<1),
      bold:/bold/i.test(content.styles?.[first.fontName]?.fontFamily||''),
      x:first.transform[4],y:first.transform[5],
      fonts:[...new Set(runs.map(run=>run.fontName))].map(font=>({font,
        family:content.styles?.[font]?.fontFamily||'',
        sample:seg.parts.filter((part,j)=>runs[j].fontName===font).map(part=>items[part.item].str.slice(part.start,part.end)).join('').slice(0,120)})),
      edge:ys.every(y=>y>.93)?'top':ys.every(y=>y<.15)?'bottom':''};
  });
}
