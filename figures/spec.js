export const figurePrompt = `当空间关系、计算过程或状态变化适合交互演示时，自主调用网页图解：先完整作答，再在末尾追加 <figure3d>{JSON}</figure3d>。一般文字回答无需图解。根据给出的材料标注页码、固定量、改变的输入和输出，解释因果并说明教学简化。用原文的小例子，避免把无关移动当成算法过程。格式：
{"title":"机制","control":"参数名称","low":"起点","high":"终点","guide":"如何操作和观察","scope":"依据与简化","stages":["起点观察","中间观察","终点观察"],"items":[{"label":"对象及作用","role":"input","shape":"sphere","start":[0,0,0,1,1,1,0.2,0.5,0.9],"mid":[1,0,0,1,1,1,0.2,0.5,0.9],"end":[2,0,0,1,1,1,0.2,0.5,0.9]}]}。
1 到 10 个对象，每帧依次是位置 xyz（-5 至 5）、尺寸 xyz（0.04 至 5）、颜色 rgb（0 至 1）。shape 选 sphere/box/cone/ring，role 选 input/operator/output/reference。为具有非线性变化的量给出准确的中间帧。仅在讲 PINGS 式(9)的观测方向与颜色时可加 "example":"pings-eq9"，对象按顺序为相机输入和固定高斯输出，注明颜色为示意。`;

const short = (v,max=600) => typeof v==='string' && v.trim().length>0 && v.length<=max;
const frame = v => Array.isArray(v) && v.length===9 && v.every((x,i)=>
  Number.isFinite(x) && x >= (i<3?-5:i<6?.04:0) && x <= (i<6?5:1));

export function validFigure(s) {
  if(!s || !['title','control','low','high','guide','scope'].every(k=>short(s[k])) ||
    !Array.isArray(s.items) || !s.items.length || s.items.length>10 ||
    !s.items.every(o=>o && short(o.label) && ['sphere','box','cone','ring'].includes(o.shape) &&
      ['input','operator','output','reference'].includes(o.role) && frame(o.start) && frame(o.end) && (!('mid' in o)||frame(o.mid))) ||
    (s.stages!==undefined && !(Array.isArray(s.stages)&&s.stages.length===3&&s.stages.every(x=>short(x)))))return false;
  return JSON.stringify(s).length<=16000;
}

export function splitFigure(answer) {
  const at=answer.lastIndexOf('<figure3d>');
  if(at<0)return {answer};
  const prose=answer.slice(0,at).trimEnd();
  const result={answer:prose || '图解说明'};
  const tail=answer.slice(at+10).trim();
  try {
    if(tail.endsWith('</figure3d>') && tail.length<17000){
      const figure=JSON.parse(tail.slice(0,-11));
      if(validFigure(figure))return {...result,figure};
    }
  } catch {}
  return {answer:prose || '图解格式有误，请重新提问。'};
}
