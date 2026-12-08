import {validFigure} from './spec.js?v=2';
(async()=>{
 const key=location.hash.slice(1);
 try{
  if(key.length>150000)throw Error('图解数据过长。');
  const spec=JSON.parse(decodeURIComponent(key));
  if(!validFigure(spec))throw Error('图解数据格式有误。');
  const data={spec,result:{mid:spec.items.map(o=>o.mid || o.start.map((v,i)=>(v+o.end[i])/2))}};
  const inline=new URLSearchParams(location.search).has('inline');
  document.title=data.spec.title;
  drawYanduScene(document.getElementById('scene').attachShadow({mode:'open'}),data.spec,data.result,{large:!inline});
  const button=document.getElementById('save');button.hidden=inline;
  button.onclick=async()=>{
   try{
    const [three,labels,scene,license,template]=await Promise.all(['three.min.js','labels.js?v=1','scene.js?v=3','THREE-LICENSE','viewer.html?v=3'].map(async path=>(await fetch(path)).text()));
    const doc=new DOMParser().parseFromString(template,'text/html');doc.querySelectorAll('script,button,#status').forEach(n=>n.remove());doc.title=data.spec.title;
    const script=doc.createElement('script');
    script.textContent='/* '+license.replaceAll('*/','* /')+' */\n'+three+'\n;'+labels+'\n;'+scene+'\n;const data='+JSON.stringify(data).replaceAll('<','\\u003c')+';drawYanduScene(document.getElementById("scene").attachShadow({mode:"open"}),data.spec,data.result,{large:true});';
    script.textContent=script.textContent.replace(/<\/script/gi,'<\\/script');doc.body.append(script);
    const url=URL.createObjectURL(new Blob(['<!doctype html>'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=data.spec.title.replace(/[<>:"/\\|?*]/g,'_')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
   }catch(e){document.getElementById('status').textContent='下载失败：'+e.message;}
  };
 }catch(e){document.getElementById('status').textContent=e.message;}
})();
