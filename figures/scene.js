window.drawYanduScene=function(root,spec,result,options={}){
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const style=el('style');style.textContent=':host{display:block;margin:12px 0;font:14px/1.55 system-ui;color:inherit}article{border:1px solid #8895a5;border-radius:10px;padding:12px}h3,p{margin:5px 0}canvas{display:block;width:100%;height:220px;touch-action:none;border-radius:6px}.legend{display:flex;flex-wrap:wrap;gap:8px}button{font:inherit;cursor:pointer}input{width:100%;margin:8px 0}small{display:block}';
 style.textContent+=`
 :host{font-family:system-ui,"Microsoft YaHei",sans-serif;color:#172f3a}
 article{background:#fcfcf8;border:1px solid #cbd6d0;padding:clamp(12px,2vw,24px);border-radius:14px}
 h3{font-size:clamp(18px,2vw,28px);line-height:1.3}p{color:#42585d}
 canvas{height:${options.large?'clamp(300px,56vh,760px)':'clamp(240px,28vh,340px)'};cursor:grab;background:#eef2ef}canvas:active{cursor:grabbing}
 .legend{margin:10px 0}.legend small{background:#e7eee9;padding:3px 8px;border-radius:5px;font-size:14px}
 button,a{display:inline-block;padding:6px 12px;margin:6px 6px 6px 0;background:white;color:#155c58;border:1px solid #9fbab1;border-radius:6px;font:inherit;cursor:pointer;text-decoration:none}
 label{font-weight:650}input{accent-color:#19675c}small{font-size:14px}
 `;
 const box=el('article'),title=el('h3',spec.title),guide=el('p',spec.guide),canvas=el('canvas');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 root.replaceChildren(style,box);box.append(title,guide,canvas);
 if(options.url){const link=el('a','打开大图 ↗');link.href=options.url;link.target='_blank';link.rel='noopener';title.after(link);}
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xf4f5f7);
 const cam=new THREE.OrthographicCamera(-6,6,5,-5,.1,100);
 const geo={sphere:()=>new THREE.SphereGeometry(.5,24,18),box:()=>new THREE.BoxGeometry(),cone:()=>new THREE.ConeGeometry(.5,1,24),ring:()=>new THREE.TorusGeometry(.4,.08,12,32)};
 const ambient=new THREE.HemisphereLight(0xffffff,0xd8e3de,2.1),sun=new THREE.DirectionalLight(0xfff2d9,2);
 sun.position.set(4,8,6);scene.add(ambient,sun);
 const roleName={input:'输入',operator:'计算',output:'结果',reference:'参照'};
 const legend=el('div');legend.className='legend';box.append(legend);
 const meshes=spec.items.map((o,i)=>{
   const mesh=new THREE.Mesh(geo[o.shape](),new THREE.MeshStandardMaterial({roughness:.76}));
   const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,30),new THREE.LineBasicMaterial({color:0x3e4959,transparent:true,opacity:.35}));mesh.add(edges);
   scene.add(mesh);legend.append(el('small',(i+1)+'　'+(roleName[o.role]||'对象')+' · '+o.label));return mesh;
 });
 const label=el('label',spec.control),slider=el('input');slider.type='range';slider.min='0';slider.max='100';slider.value='0';label.append(slider);
 const val=el('small'),play=el('button','播放'),reset=el('button','重播');box.append(label,val,play,reset,el('small',spec.scope));
 const step=el('p');box.insertBefore(step,label);
 const home=el('button','复位视角');reset.after(home);
 const hint=el('small','拖动画面可旋转观察；滑块控制示例参数。');canvas.after(hint);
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
 const ctx=document.createElement('canvas');ctx.width=256;ctx.height=64;
 const labels=meshes.map((_,i)=>{const c=ctx.cloneNode();const g=c.getContext('2d');g.font='bold 48px sans-serif';g.strokeStyle='white';g.lineWidth=6;g.strokeText(String(i+1),5,47);g.fillStyle='#172838';g.fillText(String(i+1),5,47);const t=new THREE.CanvasTexture(c);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false}));sprite.scale.set(2.8,.7,1);sprite.renderOrder=1;scene.add(sprite);return sprite;});
 let az=.43,alt=.36,playing=false,raf=0,last=0,disposed=false;
 const bounds=new THREE.Box3();
 spec.items.forEach((o,i)=>[o.start,result.mid[i],o.end].forEach(v=>{
  for(const sign of [-1,1])bounds.expandByPoint(new THREE.Vector3(...v.slice(0,3).map((x,k)=>x+sign*v[k+3]/2)));
 }));
 const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
 const radius=Math.max(1.3,size.length()*.62);
 home.onclick=()=>{az=.43;alt=.36;draw();};
 function draw(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   renderer.setSize(w,h,false);const ar=w/h;cam.left=-radius*Math.max(1,ar);cam.right=-cam.left;cam.top=radius*Math.max(1,1/ar);cam.bottom=-cam.top;cam.updateProjectionMatrix();
   cam.position.set(20*Math.sin(az)*Math.cos(alt),20*Math.sin(alt),20*Math.cos(az)*Math.cos(alt));cam.position.add(center);cam.lookAt(center);
   const t=Number(slider.value)/100;
   meshes.forEach((m,i)=>{const o=spec.items[i],mid=result.mid[i],a=t<.5?o.start:mid,b=t<.5?mid:o.end,f=t<.5?t*2:t*2-1;const v=a.map((n,j)=>n+(b[j]-n)*f);m.position.fromArray(v);m.scale.fromArray(v,3);m.material.color.setRGB(v[6],v[7],v[8],THREE.SRGBColorSpace);labels[i].position.copy(m.position);labels[i].position.x+=1.3;labels[i].position.y+=v[4]/2+.18;});
   if(updateExample)updateExample(t);
   if(Array.isArray(spec.stages))step.textContent=spec.stages[t<.25?0:t<.75?1:2]||'';
   val.textContent=spec.low+' → '+spec.high+'　'+slider.value+'%';renderer.render(scene,cam);
 }
 function stop(){playing=false;cancelAnimationFrame(raf);play.textContent='播放';}
 function tick(now){if(!playing||disposed)return;if(now-last>44){slider.value=String(Number(slider.value)+1);last=now;draw();}if(Number(slider.value)>=100)stop();else raf=requestAnimationFrame(tick);}
 function start(){if(Number(slider.value)>=100)slider.value='0';playing=true;play.textContent='暂停';raf=requestAnimationFrame(tick);}
 slider.oninput=()=>{stop();draw();};play.onclick=()=>playing?stop():start();reset.onclick=()=>{stop();slider.value='0';draw();start();};
 let from;canvas.onpointerdown=e=>{from=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(!from)return;az+=(e.clientX-from[0])*.012;alt=Math.max(-1.4,Math.min(1.4,alt+(e.clientY-from[1])*.012));from=[e.clientX,e.clientY];draw();};canvas.onlostpointercapture=()=>from=null;
 const ro=new ResizeObserver(draw);ro.observe(canvas);
 const observer=new MutationObserver(()=>{if(root.host.isConnected)return;disposed=true;stop();ro.disconnect();observer.disconnect();scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});renderer.dispose();renderer.forceContextLoss();});observer.observe(document.body,{childList:true,subtree:true});draw();
};
