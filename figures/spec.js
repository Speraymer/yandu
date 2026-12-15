// Read-only compatibility for figures saved in conversations and learning packs.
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
