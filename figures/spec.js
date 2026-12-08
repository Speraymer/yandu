export const figurePrompt = `需要解释空间、几何、机制或状态变化时，先完整作答，再在末尾追加 <figure3d>{JSON}</figure3d>。图解是可操作的教学场景，不是装饰。优先用可辨认的实体（相机、成像平面、物体表面、点云、射线、坐标参考），禁止把所有概念都替换为无关系的彩色球或方块，禁止用任意位移冒充算法。纯流程或概念关系不需要透视空间时，使用平面布局和带名称的定向连接。
设计顺序：先决定读者要看懂的一个问题；选择材料中的具体小例子；列出真实输入、固定参考、计算关系和输出；设计起点、中间、终点的因果变化；最后组织画面。用 4 至 12 个有必要的对象，最多 24 个。至少为关键关系添加 links（投影射线、信息流、对应或约束），不要只靠图例解释。起点就应看到全局关系，不用等播放后才有意义。分组空间清晰，标签简短具体，避免重叠。无证据的数值仅能明确标为示意；不是实时求解器，几何与数值变化必须自己核算，不能暗示正在运行原算法。
格式：{"title":"具体问题","control":"明确改变的输入及作用范围","low":"起点含单位","high":"终点含单位","guide":"操作什么，哪些对象改变，重点看哪里","scope":"原文页码、固定量、教学简化及适用边界","stages":["起点发生什么及为什么","中间变化及原因","终点结论与原因"],"items":[{"label":"相机","role":"input","shape":"camera","lookAt":[0,0,0],"start":[-3,0,3,1,1,1,0.15,0.5,0.7],"end":[3,0,3,1,1,1,0.15,0.5,0.7]}],"links":[{"from":0,"to":1,"label":"观测方向","kind":"arrow"}]}。
每帧 start/mid/end 的 9 个数依次为位置 xyz（-5 至 5）、尺寸 xyz（0.04 至 5）、颜色 rgb（0 至 1）；非线性变化必须给出核算过的 mid。shape 选 camera（相机和视锥）/plane（成像平面）/points（点云）/gaussian（椭球）/cylinder/arrow/sphere/box/cone/ring。points 可用 points:[[x,y,z],...] 给出最多 256 个局部坐标（-1 至 1），只画实际例子对应的形状，默认点云仅为示意曲面。rotation:[rx,ry,rz] 是固定弧度旋转，lookAt:[x,y,z] 使对象始终朝向该固定目标。role 选 input/operator/output/reference。links 的 from/to 是 items 的零基索引，kind 为 arrow/line/dashed，最多 32 条。可加 ground:true 提供空间地面参考，单纯逻辑图不要加。不要返回脚本或 HTML。只有解释 PINGS 式(9)时可沿用 example:"pings-eq9"，且恰好两个对象，按相机输入、固定高斯输出排序；必须说明颜色为示意。`;

const short = (v,max=600) => typeof v==='string' && v.trim().length>0 && v.length<=max;
const vector=(v,min=-5,max=5)=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&x>=min&&x<=max);
const frame = v => Array.isArray(v) && v.length===9 && v.every((x,i)=>
  Number.isFinite(x) && x >= (i<3?-5:i<6?.04:0) && x <= (i<6?5:1));

export function validFigure(s) {
  if(!s || !['title','control','low','high','guide','scope'].every(k=>short(s[k])) ||
    !Array.isArray(s.items) || !s.items.length || s.items.length>24 ||
    !s.items.every(o=>o && short(o.label) && ['sphere','box','cone','ring','camera','plane','points','gaussian','cylinder','arrow'].includes(o.shape) &&
      ['input','operator','output','reference'].includes(o.role) && frame(o.start) && frame(o.end) && (!('mid' in o)||frame(o.mid)) && (!('rotation' in o)||vector(o.rotation,-Math.PI*2,Math.PI*2)) && (!('lookAt' in o)||vector(o.lookAt)) && (!('points' in o)||(o.shape==='points'&&Array.isArray(o.points)&&o.points.length>0&&o.points.length<=256&&o.points.every(p=>vector(p,-1,1))))) ||
    (s.stages!==undefined && !(Array.isArray(s.stages)&&s.stages.length===3&&s.stages.every(x=>short(x)))))return false;
  if(s.ground!==undefined&&typeof s.ground!=='boolean')return false;
  if(s.links!==undefined&&(!Array.isArray(s.links)||s.links.length>32||!s.links.every(l=>l&&Number.isInteger(l.from)&&Number.isInteger(l.to)&&l.from>=0&&l.to>=0&&l.from<s.items.length&&l.to<s.items.length&&l.from!==l.to&&short(l.label,100)&&['arrow','line','dashed'].includes(l.kind))))return false;
  return JSON.stringify(s).length<=48000;
}

export function splitFigure(answer) {
  const at=answer.lastIndexOf('<figure3d>');
  if(at<0)return {answer};
  const prose=answer.slice(0,at).trimEnd();
  const result={answer:prose || '图解说明'};
  const tail=answer.slice(at+10).trim();
  try {
    if(tail.endsWith('</figure3d>') && tail.length<49000){
      const figure=JSON.parse(tail.slice(0,-11));
      if(validFigure(figure))return {...result,figure};
    }
  } catch {}
  return {answer:prose || '图解格式有误，请重新提问。'};
}
