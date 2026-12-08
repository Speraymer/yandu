// Screen-space callouts stay near their anchors and avoid labels, objects and key rays.
window.layoutYanduLabels=function(anchors,width,height,obstacles=[]){
 const placed=[];
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
 for(const a of anchors){
  const w=Math.min(a.width,width-12),h=a.height,choices=[];
  for(const radius of [20,40,64,92,126,170])for(const [dx,dy] of [[0,-1],[1,-1],[-1,-1],[1,0],[-1,0],[1,1],[-1,1],[0,1]]){
   const x=Math.max(6,Math.min(width-w-6,a.x+dx*(radius+w/2)-w/2));
   const y=Math.max(6,Math.min(height-h-6,a.y+dy*(radius+h/2)-h/2));
   const box={x,y,width:w,height:h};
   let score=Math.hypot(x+w/2-a.x,y+h/2-a.y);
   if(a.previous)score+=Math.hypot(x-a.previous.x,y-a.previous.y)*.25;
   for(const b of placed)score+=overlap(box,{x:b.x-5,y:b.y-4,width:b.width+10,height:b.height+8})*30;
   for(const b of obstacles)score+=overlap(box,b)*(b.weight||4);
   choices.push({...box,score});
  }
  const best=choices.reduce((b,c)=>c.score<b.score?c:b);
  placed.push({...best,anchorX:a.x,anchorY:a.y});
 }
 return placed;
};

// Keep the reading positions stable while geometry moves. Only explicit layout changes release them.
window.createYanduLabelLayout=function(){
 let saved,widthBefore,heightBefore;
 return function(anchors,width,height,obstacles=[],reset=false){
  if(reset||!saved||saved.length!==anchors.length||width!==widthBefore||height!==heightBefore){
   saved=window.layoutYanduLabels(anchors,width,height,obstacles);
   widthBefore=width;heightBefore=height;
  }
  return saved;
 };
};
