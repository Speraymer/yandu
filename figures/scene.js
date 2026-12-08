window.drawYanduScene=function(root,spec,result,options={}){
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const style=el('style');style.textContent=':host{display:block;margin:12px 0;font:14px/1.55 system-ui;color:inherit}article{border:1px solid #8895a5;border-radius:10px;padding:12px}h3,p{margin:5px 0}canvas{display:block;width:100%;height:220px;touch-action:none;border-radius:6px}.legend{display:flex;flex-wrap:wrap;gap:8px}button{font:inherit;cursor:pointer}input{width:100%;margin:8px 0}small{display:block}';
 style.textContent+=`
 :host{font-family:system-ui,"Microsoft YaHei",sans-serif;color:#172f3a}
 article{background:#fcfcf8;border:1px solid #cbd6d0;padding:clamp(12px,2vw,24px);border-radius:14px}
 h3{font-size:clamp(18px,2vw,28px);line-height:1.3}p{color:#42585d}
 canvas{height:${options.large?'clamp(300px,56vh,760px)':'clamp(240px,28vh,340px)'};cursor:grab;background:#eef2ef}canvas:active{cursor:grabbing}
 .scene-wrap{position:relative}.labels{position:absolute;inset:0;overflow:hidden;pointer-events:none}.callouts{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.callouts line{stroke:#718f85;stroke-width:1;opacity:.7}.callouts circle{fill:#597c71}.label-detail{position:absolute;max-width:300px;padding:9px 12px;background:#fffef8;border:1px solid #8da69b;border-radius:5px;color:#173c35;font-size:13px;line-height:1.6;pointer-events:auto;z-index:5;max-height:calc(100% - 12px);overflow:auto;white-space:pre-wrap;box-shadow:0 4px 12px #173c351a}.label-detail[hidden]{display:none}.scene-label{position:absolute;max-width:150px;background:#fffef5b8;border:0;padding:2px 5px;border-radius:3px;font:12px/1.4 system-ui;color:#173c35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto;cursor:help;margin:0;min-height:24px}.scene-label:hover,.scene-label:focus-visible,.scene-label[aria-expanded=true]{background:#fffef5;outline:1px solid #557f70;outline-offset:1px}.scene-link{color:#365e65;font-size:11px;background:#eff5f0a8}.scene-label.scene-angle{color:#8b401d;font-weight:650;min-width:96px;text-align:center;font-variant-numeric:tabular-nums}.stages{display:flex;gap:6px;flex-wrap:wrap}.stages button[aria-pressed=true]{background:#245e52;color:white}.legend{margin:10px 0}.legend small{background:#e7eee9;padding:3px 8px;border-radius:5px;font-size:14px}
 button,a{display:inline-block;padding:6px 12px;margin:6px 6px 6px 0;background:white;color:#155c58;border:1px solid #9fbab1;border-radius:6px;font:inherit;cursor:pointer;text-decoration:none}
 label{font-weight:650}input{accent-color:#19675c}small{font-size:14px}
 `;
 const box=el('article'),title=el('h3',spec.title),guide=el('p',spec.guide),canvas=el('canvas');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 const wrap=el('div'),overlay=el('div');wrap.className='scene-wrap';overlay.className='labels';wrap.append(canvas,overlay);root.replaceChildren(style,box);box.append(title,guide,wrap);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 if(options.url){const link=el('a','打开大图 ↗');link.href=options.url;link.target='_blank';link.rel='noopener';title.after(link);}
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xeef3ef);
 const cam=new THREE.OrthographicCamera(-6,6,5,-5,.1,100);
 const geo={sphere:()=>new THREE.SphereGeometry(.5,24,18),box:()=>new THREE.BoxGeometry(),cone:()=>new THREE.ConeGeometry(.5,1,24),ring:()=>new THREE.TorusGeometry(.4,.08,12,32),gaussian:()=>new THREE.SphereGeometry(.5,32,20),plane:()=>new THREE.BoxGeometry(1,1,.025),cylinder:()=>new THREE.CylinderGeometry(.5,.5,1,24),camera:()=>new THREE.BoxGeometry(.75,.5,.45),arrow:()=>new THREE.CylinderGeometry(.055,.055,.7,12)};
 const ambient=new THREE.HemisphereLight(0xffffff,0xd8e3de,2.1),sun=new THREE.DirectionalLight(0xfff2d9,2);
 sun.position.set(4,8,6);scene.add(ambient,sun);
 const roleName={input:'输入',operator:'计算',output:'结果',reference:'参照'};
 const legend=el('details'),legendItems=el('div');legend.className='legend';legend.append(el('summary','对象与作用'),legendItems);box.append(legend);
 const meshes=spec.items.map((o,i)=>{
   let mesh;
   if(o.shape==='points'){
     const points=o.points||Array.from({length:180},(_,i)=>{const u=(i%18)/17*2-1,v=Math.floor(i/18)/9*2-1;return [u*.5,Math.sin(u*2)*.16+Math.cos(v*2)*.1,v*.5];});
     mesh=new THREE.Points(new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p))),new THREE.PointsMaterial({size:.055,sizeAttenuation:true}));
   }else mesh=new THREE.Mesh(geo[o.shape](),new THREE.MeshStandardMaterial({roughness:.42,metalness:.08,transparent:o.shape==='gaussian'||o.shape==='plane',opacity:o.shape==='gaussian'?.65:o.shape==='plane'?.6:1}));
   if(o.shape==='camera'){
     const lens=new THREE.Mesh(new THREE.CylinderGeometry(.18,.23,.35,24),new THREE.MeshStandardMaterial({color:0x183c46,roughness:.3}));lens.rotation.x=Math.PI/2;lens.position.z=.35;mesh.add(lens);
     const corners=[[-.65,-.45,1.6],[.65,-.45,1.6],[.65,.45,1.6],[-.65,.45,1.6]],rays=[];
     for(let k=0;k<4;k++){rays.push(new THREE.Vector3(0,0,.3),new THREE.Vector3(...corners[k]),new THREE.Vector3(...corners[k]),new THREE.Vector3(...corners[(k+1)%4]));}
     mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rays),new THREE.LineBasicMaterial({color:0x477e8a,transparent:true,opacity:.6})));
   }
   if(o.shape==='arrow'){
     const tip=new THREE.Mesh(new THREE.ConeGeometry(.17,.3,16),mesh.material);tip.position.y=.5;mesh.add(tip);
   }
   if(o.shape==='plane'){
     const lines=[];for(let k=-2;k<=2;k++){const v=k/5;lines.push(new THREE.Vector3(v,-.5,.02),new THREE.Vector3(v,.5,.02),new THREE.Vector3(-.5,v,.02),new THREE.Vector3(.5,v,.02));}
     mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines),new THREE.LineBasicMaterial({color:0x4a7373,transparent:true,opacity:.4})));
   }
   if(o.shape!=='points'){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,30),new THREE.LineBasicMaterial({color:0x3e4959,transparent:true,opacity:.35}));mesh.add(edges);}
   scene.add(mesh);legendItems.append(el('small',(i+1)+'　'+(roleName[o.role]||'对象')+' · '+o.label));return mesh;
 });
 if(spec.ground){const grid=new THREE.GridHelper(10,20,0xa5bcb0,0xd9e3dc);grid.position.y=Math.min(...spec.items.map(o=>Math.min(o.start[1]-o.start[4]/2,o.end[1]-o.end[4]/2)))-.15;scene.add(grid);}
 const label=el('label',spec.control),slider=el('input');slider.type='range';slider.min='0';slider.max='100';slider.value='0';slider.setAttribute('aria-label',spec.control);label.append(slider);
 const val=el('small'),play=el('button','播放'),reset=el('button','重播');box.append(label,val,play,reset,el('small',spec.scope));
 const step=el('p');step.setAttribute('aria-live','polite');box.insertBefore(step,label);
 const stages=el('div');stages.className='stages';const stageButtons=[0,50,100].map((value,i)=>{const b=el('button',['起点','中间','结果'][i]);b.type='button';b.onclick=()=>{stop();slider.value=String(value);draw();};stages.append(b);return b;});box.insertBefore(stages,step);
 const home=el('button','复位视角'),arrange=el('button','整理标注');reset.after(home);home.after(arrange);arrange.title='按当前视角重新安排标注；播放和旋转时文字位置保持固定';arrange.onclick=()=>{resetLabels=true;draw();};
 const hint=el('small','拖动画面旋转，滚轮缩放；文字位置固定，引线跟随对象；需要重新摆放时点「整理标注」。悬停或点击可展开说明。');canvas.after(hint);
 const eq9=spec.example==='pings-eq9' && meshes.length===2 && spec.items[0].role==='input' && spec.items[1].role==='output';
 let updateExample;
 if(eq9){
   const cameraBody=meshes[0],gaussian=meshes[1];
   const arcPoints=Array.from({length:65},(_,i)=>{const angle=i*Math.PI/128;return new THREE.Vector3(3*Math.sin(angle),0,3*Math.cos(angle));});
   const arc=new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPoints),new THREE.LineDashedMaterial({color:0x629387,dashSize:.10,gapSize:.07}));arc.computeLineDistances();scene.add(arc);
   const arrow=new THREE.ArrowHelper(new THREE.Vector3(0,0,-1),arcPoints[0],2.4,0x195f60,.23,.14);scene.add(arrow);
   const grid=new THREE.GridHelper(8,16,0x849d95,0xd1ddd5);grid.position.y=-.61;scene.add(grid);
   const lens=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,.4,24),new THREE.MeshStandardMaterial({color:0x183b49}));lens.rotation.x=Math.PI/2;lens.position.z=.55;cameraBody.add(lens);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(.57,.014,8,64),new THREE.MeshBasicMaterial({color:0x355e60}));ring.rotation.x=Math.PI/2;gaussian.add(ring);
   const panel=el('div');panel.style.cssText='display:flex;gap:16px;flex-wrap:wrap;margin:12px 0;padding:10px;background:#eef4ef;border-radius:6px;align-items:center';
   const direction=el('span'),rgb=el('span'),swatch=el('i');swatch.style.cssText='display:inline-block;width:32px;height:22px;border:1px solid #53736a;border-radius:4px';panel.append(direction,document.createTextNode('→  颜色解码器  →'),swatch,rgb);box.insertBefore(panel,label);
   updateExample=t=>{
     const angle=t*Math.PI/2,dx=-Math.sin(angle),dz=-Math.cos(angle);
     cameraBody.position.set(-3*dx,0,-3*dz);cameraBody.lookAt(0,0,0);
     arrow.position.copy(cameraBody.position);arrow.setDirection(new THREE.Vector3(dx,0,dz));
     const mix=-dx;const color=[Math.round(214-166*mix),Math.round(109+41*mix),Math.round(65+111*mix)];
     gaussian.material.color.setRGB(...color.map(v=>v/255),THREE.SRGBColorSpace);
     swatch.style.background='rgb('+color.join(',')+')';rgb.textContent='示例 RGB ('+color.join(', ')+')';
     direction.textContent=Math.round(t*90)+'° · 局部方向 ('+[dx,0,dz].map(v=>v.toFixed(2)).join(', ')+')';
     labels[0].position.copy(cameraBody.position).add(new THREE.Vector3(1.3,.65,0));
   };
 }
 const projectedLabels=[],labelEntries=[];
 const svgNS='http://www.w3.org/2000/svg',leaders=document.createElementNS(svgNS,'svg');leaders.classList.add('callouts');overlay.append(leaders);
 const detail=el('div');detail.className='label-detail';detail.id='label-detail';detail.hidden=true;detail.setAttribute('role','status');overlay.append(detail);
 let pinned=null,activeLabel=null;
 function shortLabel(text){const name=text.split(/[：:，,。；;（(]/)[0].trim()||text;return [...name].length>12?[...name].slice(0,7).join('')+'…'+[...name].slice(-4).join(''):name;}
 function showDetail(entry){activeLabel=entry;detail.textContent=entry.full;detail.hidden=false;positionDetail(entry);}
 function positionDetail(entry){const x=parseFloat(entry.node.style.left)||0,y=parseFloat(entry.node.style.top)||0;detail.style.left=Math.max(6,Math.min(canvas.clientWidth-Math.min(300,detail.offsetWidth)-6,x))+'px';detail.style.top=Math.max(6,Math.min(canvas.clientHeight-detail.offsetHeight-6,y+entry.node.offsetHeight+5))+'px';}
 function hideDetail(){if(!pinned){detail.hidden=true;activeLabel=null;}}
 function sceneLabel(text,cls=''){
   const node=el('button',shortLabel(text));node.type='button';node.className='scene-label '+cls;node.setAttribute('aria-label',text);node.setAttribute('aria-expanded','false');node.setAttribute('aria-controls','label-detail');
   const line=document.createElementNS(svgNS,'line'),dot=document.createElementNS(svgNS,'circle');dot.setAttribute('r','2');leaders.append(line,dot);
   const entry={node,line,dot,full:text,priority:cls.includes('scene-link')?2:cls.includes('scene-angle')?1:0};labelEntries.push(entry);overlay.append(node);
   node.onpointerenter=()=>{if(!pinned)showDetail(entry);};node.onpointerleave=hideDetail;node.onfocus=()=>{if(!pinned)showDetail(entry);};node.onblur=hideDetail;
   node.onclick=()=>{if(pinned===entry){pinned=null;node.setAttribute('aria-expanded','false');hideDetail();}else{if(pinned)pinned.node.setAttribute('aria-expanded','false');pinned=entry;node.setAttribute('aria-expanded','true');showDetail(entry);}};
   node.onkeydown=e=>{if(e.key==='Escape'){if(pinned)pinned.node.setAttribute('aria-expanded','false');pinned=null;hideDetail();}};
   return node;
 }
 const links=(spec.links||[]).map(l=>{const line=l.kind==='arrow'?new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,0x317f89,.17,.09):new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),l.kind==='dashed'?new THREE.LineDashedMaterial({color:0x4b848b,dashSize:.13,gapSize:.08}):new THREE.LineBasicMaterial({color:0x4b848b}));scene.add(line);return {...l,line,label:sceneLabel(l.label,'scene-link')};});
 const cameraRays=links.filter(l=>l.kind==='arrow'&&spec.items[l.from].shape==='camera');
 const pair=cameraRays.length===2&&cameraRays[0].to===cameraRays[1].to?cameraRays:null;
 const angleLine=pair?new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xbc683b})):null;
 const angleLabel=pair?sceneLabel('交会角','scene-angle'):null;if(angleLine)scene.add(angleLine);
 const labels=meshes.map((_,i)=>{const sprite=new THREE.Object3D();scene.add(sprite);projectedLabels.push(sceneLabel(spec.items[i].label));return sprite;});
 let az=.43,alt=.36,playing=false,raf=0,last=0,disposed=false,zoom=1,resetLabels=false;
 const stableLabels=window.createYanduLabelLayout();
 const bounds=new THREE.Box3();
 spec.items.forEach((o,i)=>[o.start,result.mid[i],o.end].forEach(v=>{
  for(const sign of [-1,1])bounds.expandByPoint(new THREE.Vector3(...v.slice(0,3).map((x,k)=>x+sign*v[k+3]/2)));
 }));
 const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());

 home.onclick=()=>{az=.43;alt=.36;zoom=1;resetLabels=true;draw();};
 function draw(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   renderer.setSize(w,h,false);const ar=w/h;
   cam.position.set(20*Math.sin(az)*Math.cos(alt),20*Math.sin(alt),20*Math.cos(az)*Math.cos(alt));cam.position.add(center);cam.lookAt(center);cam.updateMatrixWorld(true);
   const projected=new THREE.Box3();for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])projected.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse));
   const extent=projected.getSize(new THREE.Vector3()),half=Math.max(.65,extent.y/2,extent.x/(2*ar))*1.45;
   cam.top=half;cam.bottom=-half;cam.right=half*ar;cam.left=-cam.right;cam.zoom=zoom;cam.updateProjectionMatrix();
   const t=Number(slider.value)/100;
   meshes.forEach((m,i)=>{const o=spec.items[i],mid=result.mid[i],a=t<.5?o.start:mid,b=t<.5?mid:o.end,f=t<.5?t*2:t*2-1;const v=a.map((n,j)=>n+(b[j]-n)*f);m.position.fromArray(v);m.scale.fromArray(v,3);m.material.color.setRGB(v[6],v[7],v[8],THREE.SRGBColorSpace);labels[i].position.copy(m.position);labels[i].position.y+=v[4]/2+.35;if(o.rotation)m.rotation.fromArray(o.rotation);if(o.lookAt)m.lookAt(new THREE.Vector3(...o.lookAt));});
   if(updateExample)updateExample(t);
   const screen=point=>{const v=point.clone().project(cam);return {x:(v.x+1)*w/2,y:(1-v.y)*h/2};};
   const anchors=new Map();function project(node,point){anchors.set(node,screen(point));}
   meshes.forEach((m,i)=>project(projectedLabels[i],m.position));
   links.forEach(l=>{const a=meshes[l.from].position,b=meshes[l.to].position,d=b.clone().sub(a),length=d.length();l.line.visible=length>.001;if(l.kind==='arrow'){l.line.position.copy(a);if(length>.001){l.line.setDirection(d.normalize());l.line.setLength(length,Math.min(.17,length*.2),Math.min(.09,length*.1));}}else{l.line.geometry.setFromPoints([a,b]);if(l.kind==='dashed')l.line.computeLineDistances();}project(l.label,a.clone().add(b).multiplyScalar(.5).add(new THREE.Vector3(0,.18,0)));});
   if(pair){
     const origin=meshes[pair[0].to].position,a=meshes[pair[0].from].position.clone().sub(origin),b=meshes[pair[1].from].position.clone().sub(origin),radius=Math.min(.8,a.length()*.3,b.length()*.3);a.normalize();b.normalize();
     const theta=Math.acos(THREE.MathUtils.clamp(a.dot(b),-1,1)),points=[];
     for(let i=0;i<=32;i++){const u=i/32,v=theta<.001?a.clone():a.clone().multiplyScalar(Math.sin((1-u)*theta)).add(b.clone().multiplyScalar(Math.sin(u*theta))).divideScalar(Math.sin(theta));points.push(v.multiplyScalar(radius).add(origin));}
     angleLine.visible=theta>.001&&theta<Math.PI-.001;if(angleLine.visible)angleLine.geometry.setFromPoints(points);
     angleLabel.textContent='交会角 '+(theta*180/Math.PI).toFixed(1)+'°';angleLabel.setAttribute('aria-label',angleLabel.textContent);labelEntries.find(e=>e.node===angleLabel).full=angleLabel.textContent;project(angleLabel,points[16]);
   }
   const obstacles=[];
   meshes.forEach(m=>{m.updateWorldMatrix(true,false);const r=new THREE.Box3().setFromObject(m),points=[];for(const x of [r.min.x,r.max.x])for(const y of [r.min.y,r.max.y])for(const z of [r.min.z,r.max.z])points.push(screen(new THREE.Vector3(x,y,z)));const xs=points.map(p=>p.x),ys=points.map(p=>p.y);obstacles.push({x:Math.min(...xs)-5,y:Math.min(...ys)-5,width:Math.max(...xs)-Math.min(...xs)+10,height:Math.max(...ys)-Math.min(...ys)+10,weight:5});});
   links.forEach(l=>{const a=screen(meshes[l.from].position),b=screen(meshes[l.to].position);for(let k=0;k<=12;k++){const f=k/12;obstacles.push({x:a.x+(b.x-a.x)*f-4,y:a.y+(b.y-a.y)*f-4,width:8,height:8,weight:3});}});
   const entries=labelEntries.filter(e=>anchors.has(e.node)).sort((a,b)=>a.priority-b.priority);
   const positions=stableLabels(entries.map(e=>({...anchors.get(e.node),width:e.node.offsetWidth,height:e.node.offsetHeight,previous:e.position})),w,h,obstacles,resetLabels);resetLabels=false;
   entries.forEach((entry,i)=>{const p=positions[i],a=anchors.get(entry.node),endX=Math.max(p.x,Math.min(p.x+p.width,a.x)),endY=Math.max(p.y,Math.min(p.y+p.height,a.y));entry.position=p;entry.node.style.left=p.x+'px';entry.node.style.top=p.y+'px';for(const [key,value] of Object.entries({x1:a.x,y1:a.y,x2:endX,y2:endY}))entry.line.setAttribute(key,value);entry.dot.setAttribute('cx',a.x);entry.dot.setAttribute('cy',a.y);});
   if(activeLabel)positionDetail(activeLabel);
   stageButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(t<.25?0:t<.75?1:2))));
   if(Array.isArray(spec.stages))step.textContent=spec.stages[t<.25?0:t<.75?1:2]||'';
   val.textContent=spec.low+' → '+spec.high+'　参数进度 '+slider.value+'%';renderer.render(scene,cam);
 }
 function stop(){playing=false;cancelAnimationFrame(raf);play.textContent='播放';}
 function tick(now){if(!playing||disposed)return;if(now-last>44){slider.value=String(Number(slider.value)+1);last=now;draw();}if(Number(slider.value)>=100)stop();else raf=requestAnimationFrame(tick);}
 function start(){if(Number(slider.value)>=100)slider.value='0';playing=true;play.textContent='暂停';raf=requestAnimationFrame(tick);}
 slider.oninput=()=>{stop();draw();};play.onclick=()=>playing?stop():start();reset.onclick=()=>{stop();slider.value='0';draw();start();};
 let from;canvas.onpointerdown=e=>{from=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(!from)return;az+=(e.clientX-from[0])*.012;alt=Math.max(-1.4,Math.min(1.4,alt+(e.clientY-from[1])*.012));from=[e.clientX,e.clientY];draw();};canvas.onlostpointercapture=()=>from=null;
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.5,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));draw();};
 const ro=new ResizeObserver(draw);ro.observe(canvas);
 const observer=new MutationObserver(()=>{if(root.host.isConnected)return;disposed=true;stop();ro.disconnect();observer.disconnect();scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});renderer.dispose();renderer.forceContextLoss();});observer.observe(document.body,{childList:true,subtree:true});draw();
};
