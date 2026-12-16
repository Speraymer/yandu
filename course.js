import {bindRequestStats} from './request-stats.js';
import {appendSavedFigure} from './figures/attach.js?v=6';
import {bindModelProfiles} from './model-picker.js?v=4';
import {providerKind} from './model-profiles.js';
import {uploadShelf,shelfList,downloadShelf,courseParts} from './cloud-shelf.js?v=6';
import {courseBackups,cloudOnly,sameStudyData} from './course-backup.js?v=1';
import {slideLinkLayer} from './course-links.js';
import {displayCourseFigures,organizeCourseFigures,describeSlide} from './course-note-figures.js?v=6';
import {bindOrganizer} from './note-organizer.js?v=13';
import {onFileDrop} from './file-drop.js';
import {enableClipSelection,renderClips,saveClip} from './note-clips.js?v=5';
import {slideTextLayer} from './slide-text.js';
import './pane-divider.js';
import {localGet, localSet} from './reader-storage.js';
import {projects, newProject, projectRecords, addDeck, restoreSlideSelection, slideImage, setLearned, replaceDeckProgress, saveTurn} from './course-store.js?v=8';
import {api,paperSyncOwner,accountReady,canSyncProgress,loadProgress,saveProgress,onProgressResume,holdAnswer} from './account.js?v=7';
import {exportCoursePack,importCoursePack} from './course-pack.js?v=6';
import {courseContext, courseHistory, pageTurns, recallTurns} from './course-context.js?v=5';
import {readSlides} from './course-import.js?v=pdfcompat1';
import {formatMessage} from './answer.js?v=6';
import {addVoiceInput} from './voice-input.js?v=1';
import {supportsCourseImage, selectedProvider, defaultModel, restoreKeys, hasKey, complete} from './model-api.js?v=22';

const $ = id => document.getElementById(id);
bindRequestStats($('requestStats'));
addVoiceInput($('question'), $('send'));
function node(tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function activity(text) {
  $('packStatus').textContent = text;
  $('activity').textContent = text;
  $('activity').hidden = !text;
}
function problem(err) {
  activity(err.name === 'QuotaExceededError' ? '浏览器存储空间不足，当前课件未保存。' : err.message || '操作失败，请重试。');
}
function action(id, event, fn) {
  $(id).addEventListener(event, e => Promise.resolve(fn(e)).catch(problem));
}
let projectList = [], project, decks = [], deck, turns = [], page = 1;
const progressIds=new Map();
async function progressId(item, owner) {
  if (!item || !owner) return null;
  if (!progressIds.has(item.id)) {
    const source=JSON.stringify([owner.name,item.name,item.texts]);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
    progressIds.set(item.id,[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join(''));
  }
  return progressIds.get(item.id);
}
async function queueDeckProgress(item,currentPage,initial=false) {
  const owner=projectList.find(p=>p.id===item.project);
  const id=await progressId(item,owner);
  if (id) saveProgress('course',id,{page:currentPage,
    learned:item.learned.map(Boolean),manualUnread:item.learned.map((_,i)=>!!item.manualUnread?.[i])},initial);
}
let view = 0, projectVersion = 0, currentImage, importing = false;
const pending = new Map();
const deckRefreshes=new WeakMap();
const drafts = new Map();
const chatKey = () => deck ? deck.id + '/' + page : '';
let sourceQuote = null;
function clearSourceQuote(){
  sourceQuote = null;
  $('sourceQuote').hidden = true;
  $('sourceQuoteText').textContent = '';
}
$('clearSourceQuote').onclick = clearSourceQuote;
$('question').oninput = () => {
  if ($('question').value) drafts.set(chatKey(),$('question').value);
  else drafts.delete(chatKey());
};
let provider = selectedProvider(localGet('reader.provider'));
const modelFor = p => localGet('reader.model.' + p) || defaultModel(p);
const visionKey = p => p === 'openai' ? 'course.vision' : 'course.vision.'+p;
const prefersImage = p => (localGet(visionKey(p)) ?? localGet(visionKey(providerKind(p)))) !== 'false';
const visionEnabled = p => supportsCourseImage(p,modelFor(p)) && prefersImage(p);
$('includeSlide').onchange = () => {
  localSet(visionKey(provider),String($('includeSlide').checked));
  sync();
};
const withImage = () => visionEnabled(provider);

function sync() {
  const ready = !!(deck && currentImage);
  $('saveSlide').disabled = !ready;
  $('courseNotes').disabled = !project;
  $('import').disabled = !project || importing;
  $('coursePack').disabled = importing;
  $('exportCourse').disabled = !project || importing;
  $('importCourse').disabled = importing;
  $('repairSelection').disabled=importing;
  $('projects').disabled = importing || !(projectList.length || cloudOptions.length);
  $('addProject').disabled = importing;
  $('start').disabled = importing;
  $('deckBar').hidden = $('pageBar').hidden = !deck;
  $('empty').hidden = !!deck;
  if (!deck) {
    $('emptyTitle').textContent = project ? '加入第一份课件' : '从一门课程开始';
    $('emptyText').textContent = project ? '可以一次拖入或选择多份 PPTX 或 PDF，按课件逐页学习。' : '为这门课建一个项目，把每次上课的课件放在一起。';
    $('start').textContent = project ? '选择课件' : '新建课程项目';
  } else {
    backupStatus();
    $('count').textContent = $('page').max = deck.texts.length;
    $('page').value = page;
    $('prev').disabled = page <= 1;
    $('next').disabled = page >= deck.texts.length;
    $('learned').checked = deck.learned[page-1];
    $('deckStats').textContent = '已学 ' + deck.learned.filter(Boolean).length + ' / ' + deck.texts.length + ' 页';
  }
  $('send').disabled = !ready || pending.has(chatKey());
  $('scopeHint').textContent = deck ? '当前页：《' + deck.name + '》第 ' + page + ' 页' : '请先打开课件';
  const canAttach=supportsCourseImage(provider,modelFor(provider));
  $('imageChoice').hidden=!canAttach || !deck;
  $('includeSlide').disabled=!ready;
  $('includeSlide').checked=withImage();
  $('inputMode').textContent=!deck ? '' : !canAttach && providerKind(provider)==='deepseek' ? '当前模型仅发文字，识图可在 AI 设置选择 deepseek-flash。' :
    withImage() ? '发送第 '+page+' 页图文' : '仅发送文字';
  $('keyStatus').textContent = pending.has(chatKey()) ? '正在回答…' :
    hasKey(provider) ? modelFor(provider) : '使用课程问答前，请填写 AI 设置。';
}
function updateDeckOptions() {
  $('decks').replaceChildren(...decks.map(d => new Option(d.name + '（已学 ' +
    d.learned.filter(Boolean).length + '/' + d.texts.length + ' 页）', d.id)));
  if (deck) $('decks').value = deck.id;
}
const drawSource = slideTextLayer($('slideText'));
const drawLinks = slideLinkLayer($('slideLinks'),$('slide'),n=>showPage(n).catch(problem),activity);
function clearImage(markRead=true) {
  drawLinks([]);$('linkBar').hidden=true;
  drawSource(null); $('plainSource').hidden=true; $('plainBody').textContent='';
  if (markRead && currentImage && (currentImage.deck !== deck || currentImage.page !== page)) {
    const old = currentImage,refresh=deckRefreshes.get(old.deck);
    setLearned(old.deck.id,old.page,true,true).then(flags => {
      if(deckRefreshes.get(old.deck)!==refresh)return;
      old.deck.learned = flags;
      queueDeckProgress(old.deck,deck?.id===old.deck.id?page:old.page).catch(problem);
      if (deck === old.deck) { updateDeckOptions(); sync(); }
    }).catch(problem);
  }
  if (currentImage) URL.revokeObjectURL(currentImage.url);
  currentImage = null;
  $('repairBar').hidden=true;
  $('slide').hidden = true;
  $('slide').removeAttribute('src');
}
async function showPage(n,recordChange=true) {
  const token = ++view;
  if (!deck) { clearImage(); sync(); return; }
  page = Math.max(1, Math.min(deck.texts.length, Math.floor(Number(n)) || 1));
  if (sourceQuote && (sourceQuote.project !== project.id || sourceQuote.deck !== deck.id || sourceQuote.page !== page)) clearSourceQuote();
  clearImage(recordChange); $('question').value = drafts.get(chatKey()) || ''; drawChat(); sync();
  const stored = await slideImage(deck.id, page);
  if (token !== view) return;
  const blob=stored?.image || stored;
  if (!blob) throw Error('本页图像无法读取，请重新导入原课件。');
  const url = URL.createObjectURL(blob);
  currentImage = {url, blob, deck, page};
  $('slide').src = url;
  $('slide').alt = deck.name + '，第 ' + page + ' 页。' + deck.texts[page-1].slice(0,300);
  $('slide').hidden = false;
  drawSource(stored.layout);
  const pageLinks=stored.links || [];drawLinks(pageLinks);
  $('linkBar').hidden=!pageLinks.length;
  $('linkHint').textContent='本页 '+pageLinks.length+' 处链接，轻点虚线框打开网页或跳页，拖动文字可划词提问或写入笔记。';
  $('repairBar').hidden=stored.linksVersion===1 && !(stored instanceof Blob);
  $('slide').title=stored.layout?.runs.length?'拖选画面中的文字可引用提问或写入笔记':'';
  $('plainSource').hidden=false;
  $('plainBody').textContent=deck.texts[page-1] || '本页没有可提取的文字。';
  localSet('course.page.'+deck.id,String(page));
  if (recordChange) queueDeckProgress(deck,page).catch(problem);
  sync();
}
async function openDeck(id, n) {
  deck = decks.find(d => d.id === id) || decks[0];
  const selected=deck, owner=project;
  updateDeckOptions();
  $('deckMenu').open = false;
  if (selected) {
    localSet('course.deck.'+owner.id,selected.id);
    const key=await progressId(selected,owner);
    const remote=await loadProgress('course',key);
    if (deck!==selected || project!==owner) return;
    if (remote && remote.learned.length===selected.texts.length) {
      deckRefreshes.set(selected,(deckRefreshes.get(selected)||0)+1);
      const restored=await replaceDeckProgress(selected.id,remote);
      if (deck!==selected || project!==owner) return;
      if (restored) {
        const index=decks.findIndex(item=>item.id===selected.id);
        if (index>=0) decks[index]=restored;
        deck=restored;
      }
      localSet('course.page.'+selected.id,String(remote.page));
      updateDeckOptions();
    } else if (remote===null) {
      const savedPage=Number(localGet('course.page.'+selected.id))||1;
      queueDeckProgress(selected,savedPage,true).catch(problem);
    }
  }
  const result=await showPage(n ?? (deck && localGet('course.page.'+deck.id)),false);
  if (n != null && deck) queueDeckProgress(deck,page).catch(problem);
  return result;
}
async function selectProject(id) {
  const token = ++projectVersion;
  project = projectList.find(p => p.id === id);
  clearSourceQuote();
  decks = []; turns = []; deck = undefined; ++view;
  clearImage(false); activity(''); $('question').value = ''; drawChat(); sync();
  if (!project) return;
  localSet('course.activeProject',id);
  $('projects').value = id;
  const [items, chat] = await Promise.all([projectRecords('decks',id),projectRecords('turns',id)]);
  if (token !== projectVersion) return;
  decks = items; turns = chat; drawChat();
  await openDeck(localGet('course.deck.'+id));
  if(token===projectVersion)matchBackup().catch(problem);
}
async function refreshProjects(id) {
  projectList = (await projects()).sort((a,b) => a.time-b.time);
  projectOptions();
  await selectProject(projectList.find(p => p.id === id)?.id || projectList[0]?.id);
}
function projectDialog() {
  $('projectName').value = '';
  $('projectDialog').showModal(); $('projectName').focus();
}
$('addProject').onclick = projectDialog;
let cloudFiles=[],cloudOptions=[],cloudOwner=null;
const backups=courseBackups({
  owner:paperSyncOwner,read:localGet,write:localSet,
  notify:id=>{if(id===project?.id)backupStatus();},
  async upload(id,owner){
    const {name,file}=await exportCoursePack(id);
    await uploadShelf('course',name,file,null,owner);
    return Date.now();
  }
});
function backupStatus(){
  if(!project){$('backupInfo').textContent='';return;}
  const owner=paperSyncOwner(),item=backups.state(project.id);
  let status='';
  if(owner){
    if(item?.owner!==owner)status='仅本机课程';
    else if(backups.busy(project.id))status='正在备份课程…';
    else if(item.error)status='课程未备份成功，可在「数据包」重试';
    else if(item.dirty)status='课程待备份';
    else if(item.saved)status='已开启云端备份';
  }
  $('courseStats').textContent=project.name+'，共 '+decks.length+' 份课件'+(status?'　'+status:'');
  $('backupInfo').textContent=owner && item?.owner===owner ?
    item.error || (item.dirty || !item.saved?'更改已保存在本机，等待云端备份。':'最近备份时间 '+new Date(item.saved).toLocaleString()) : '';
}
function projectOptions(){
  cloudOptions=cloudOnly(projectList,cloudFiles);
  const options=projectList.length?projectList.map(p=>new Option(p.name,p.id)):[new Option('选择课程项目','')];
  $('projects').replaceChildren(...options,...cloudOptions.map(f=>new Option(f.name+'（云端）','cloud:'+f.revision)));
  if(project)$('projects').value=project.id;
  sync();
}
async function refreshCloud(){
  await accountReady;
  const owner=paperSyncOwner();
  if(!owner)return;
  const {files}=await api('/api/shelf/course');
  if(owner!==paperSyncOwner())return;
  cloudOwner=owner;cloudFiles=files;
  projectOptions();
  await matchBackup();
}
// Attach an existing local course only if the server has the same ordered page bytes.
const matching=new Set();
async function matchBackup(){
  const owner=paperSyncOwner(),id=project?.id;
  if(!id || !owner || owner!==cloudOwner || !decks.length || backups.state(id) || matching.has(id))return;
  const name=project.name;
  const candidates=cloudFiles.filter(f=>f.name===name);
  if(!candidates.length)return;
  matching.add(id);
  try{
    const {file}=await exportCoursePack(id);
    const {parts,mediaStart}=await courseParts(file);
    const media=parts.slice(mediaStart);
    const match=candidates.find(f=>media.length && f.parts.length>media.length &&
      media.every((hash,i)=>hash===f.parts[f.parts.length-media.length+i]));
    if(!match || owner!==paperSyncOwner() || backups.state(id))return;
    // Two people can have identical slides. Never link unrelated local notes by title or images alone.
    const header=await downloadShelf({...match,parts:match.parts.slice(0,-media.length)});
    if(owner!==paperSyncOwner() || backups.state(id))return;
    const local=await file.slice(0,44+new DataView(await file.slice(0,44).arrayBuffer()).getUint32(8)).arrayBuffer();
    if(sameStudyData(local,await header.arrayBuffer()))backups.bind(id,owner,match.saved);
  }finally{matching.delete(id);}
}
function changed(id,owner=paperSyncOwner()){
  try{backups.changed(id,owner);}catch(error){problem(error);}
}
async function saveCloudCourse(id,owner=paperSyncOwner()){
  if(!owner || owner!==paperSyncOwner())throw Error('账号已切换，请重新打开云端书架。');
  backups.bind(id,owner);
  backups.changed(id,owner);
  await backups.flush(id);
  if(owner!==paperSyncOwner() || backups.state(id)?.dirty)throw Error('备份尚未完成。');
}
window.addEventListener('online',()=>{
  backups.resume(projectList);refreshCloud().catch(problem);
});
window.addEventListener('yandu-account-changed',()=>{
  cloudFiles=[];cloudOwner=null;projectOptions();
  $('cloudCourses').replaceChildren();$('cloudSources').replaceChildren();
  $('cloudSaveCourse').hidden=!project || !paperSyncOwner();
});
async function listCloudCourses(){
  await shelfList($('cloudCourses'),'course',(file,meta)=>transferCourse(file,meta),activity);
  await shelfList($('cloudSources'),'source',file=>{
    const link=document.createElement('a'), url=URL.createObjectURL(file);
    link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  },activity);
}
action('cloudSaveCourse','click',async()=>{
  $('cloudSaveCourse').disabled=true;
  try {await saveCloudCourse(project.id);await listCloudCourses();activity('课程、笔记和问答已保存到云端。');}
  finally {$('cloudSaveCourse').disabled=false;}
});
$('coursePack').onclick = async () => {
  await accountReady;
  $('cloudSaveCourse').hidden=!project || !canSyncProgress();
  listCloudCourses().catch(problem);
  backupStatus();
  $('packScope').textContent = project ? '当前课程：'+project.name : '选择课程数据包可以恢复已有课程。';
  $('packDialog').showModal();
};
$('importCourse').onclick = () => $('coursePackFile').click();
async function transferCourse(file,cloudFile) {
  const owner=paperSyncOwner();
  if (importing) return;
  if (!file && !cloudFile && decks.some(d=>Array.from(pending.keys()).some(key=>key.startsWith(d.id+'/')))) {
    activity('当前课程还有问答正在生成，请在回复完成后导出。'); return;
  }
  importing=true; sync();
  try {
    if (file || cloudFile) {
      if(cloudFile && !file)file=await downloadShelf(cloudFile,p=>activity('正在恢复课程 '+p));
      if(cloudFile && (!owner || owner!==paperSyncOwner()))throw Error('账号已切换，请重新打开云端书架。');
      activity('正在检查课程数据包…');
      const restored=await importCoursePack(file,name=>activity('已校验课件：'+name));
      // Opening a restored copy is not a page turn in the previous course.
      clearImage(false);
      if(owner && owner===paperSyncOwner()){
        backups.bind(restored.id,owner,cloudFile?.saved);
        if(!cloudFile)changed(restored.id,owner);
      }
      await refreshProjects(restored.id);
      if ($('packDialog').open) $('packDialog').close();
      if (mobile.matches) $('side').hidden = true;
      activity('已导入课程「'+restored.name+'」，共 '+decks.length+' 份课件、'+decks.reduce((n,d)=>n+d.texts.length,0)+' 页。');
    } else {
      activity('正在打包课程…');
      const {name,file:pack}=await exportCoursePack(project.id,name=>activity('已打包课件：'+name));
      const url=URL.createObjectURL(pack), link=document.createElement('a');
      link.href=url; link.download=(name.replace(/[<>:"/\\|?*]/g,'_') || '课程')+'.yanduc';
      document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      activity('已生成「'+name+'」的课程数据包。');
    }
  } finally { importing=false; sync(); }
}
action('exportCourse','click',()=>transferCourse());
action('coursePackFile','change',()=>{
  const file=$('coursePackFile').files[0]; $('coursePackFile').value='';
  if (file) return transferCourse(file);
});
$('import').onclick = () => $('files').click();
$('start').onclick = () => project ? $('files').click() : projectDialog();
action('newProject','submit',async e => {
  e.preventDefault();
  const name = $('projectName').value.trim();
  if (!name) { $('projectName').focus(); return; }
  $('newProject').inert = true;
  try {
    const item = await newProject(name);
    const files = waitingFiles;
    $('projectDialog').close(); await refreshProjects(item.id);
    if (files.length) await importFiles(files);
  } finally { $('newProject').inert = false; }
});
action('projects','change',async()=>{
  const value=$('projects').value;
  const file=cloudOptions.find(f=>'cloud:'+f.revision===value);
  if(!file)return selectProject(value);
  $('projects').value=project?.id || '';
  if(cloudOwner && cloudOwner===paperSyncOwner())await transferCourse(null,file);
});
action('decks','change',() => openDeck($('decks').value));
action('page','change',() => showPage($('page').value));
action('prev','click',() => showPage(page-1));
action('next','click',() => showPage(page+1));
window.addEventListener('keydown', e => {
  if (!deck || document.querySelector('dialog[open]') || e.target.closest('input,select,textarea,button,summary,[role=separator]')) return;
  if (!e.ctrlKey && !e.altKey && !e.metaKey && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
    e.preventDefault(); showPage(page+(['ArrowRight','ArrowDown'].includes(e.key) ? 1 : -1)).catch(problem);
  }
});
// Keep taps, long-press text selection and two-finger zoom separate from page turns.
const stage = $('stage');
let swipe;
stage.addEventListener('touchstart', event => {
  swipe = null;
  if (!deck || event.touches.length !== 1 || getSelection()?.toString() ||
      event.target.closest('button, a, input') || window.visualViewport?.scale > 1) return;
  const finger = event.changedTouches[0];
  swipe = {id:finger.identifier, x:finger.clientX, y:finger.clientY, view, start:event.timeStamp, moving:false};
}, {passive:true});
stage.addEventListener('touchmove', event => {
  if (!swipe || swipe.moving) return;
  const finger = event.touches[0];
  if (event.touches.length !== 1 || event.timeStamp - swipe.start > 450) { swipe=null; return; }
  swipe.moving = Math.hypot(finger.clientX-swipe.x, finger.clientY-swipe.y) >= 10;
}, {passive:true});
stage.addEventListener('touchcancel', () => { swipe=null; });
stage.addEventListener('touchend', event => {
  const gesture = swipe;
  swipe = null;
  if (!gesture?.moving || gesture.view !== view || event.touches.length || getSelection()?.toString()) return;
  const finger = event.changedTouches[0];
  if (finger.identifier !== gesture.id) return;
  const dx = finger.clientX-gesture.x, dy = finger.clientY-gesture.y;
  const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  if (Math.abs(distance) < 48) return;
  if (event.cancelable) event.preventDefault();
  const target = page - Math.sign(distance);
  if (target >= 1 && target <= deck.texts.length) showPage(target).catch(problem);
}, {passive:false});
let lastWheel = 0, wheelDistance = 0, wheelTurned = false;
$('stage').addEventListener('wheel', e => {
  if (!deck || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  const now = performance.now();
  if (now-lastWheel > 150 || Math.sign(wheelDistance) !== Math.sign(e.deltaY)) {
    wheelDistance = 0; wheelTurned = false;
  }
  lastWheel = now;
  wheelDistance += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  if (!wheelTurned && Math.abs(wheelDistance) >= 35) {
    wheelTurned = true;
    showPage(page+Math.sign(wheelDistance)).catch(problem);
  }
}, {passive:false});
async function mark(n,value) {
  if (!deck) return;
  const item = deck,refresh=deckRefreshes.get(item);
  const learned=await setLearned(item.id,n,value);
  if(deckRefreshes.get(item)!==refresh)return;
  item.learned=learned;
  if (n===null) item.manualUnread=item.learned.map(()=>!value);
  else { item.manualUnread ??=[];item.manualUnread[n-1]=!value; }
  queueDeckProgress(item,page).catch(problem);
  if (item.project === project?.id) { updateDeckOptions(); sync(); }
  $('deckMenu').open = false;
}
action('learned','change',() => mark(page,$('learned').checked));
action('allLearned','click',() => mark(null,true));
action('allNew','click',() => mark(null,false));

let waitingFiles = [];
$('projectDialog').addEventListener('close', () => { waitingFiles = []; });
onFileDrop('松开以导入课件或课程数据包', files => {
  if (importing) return activity('正在导入课件，请等本批完成后再拖入。');
  if (files.some(file=>/\.yanduc$/i.test(file.name))) {
    if (files.length!==1) return activity('请单独拖入一份课程数据包。');
    transferCourse(files[0]).catch(problem); return;
  }
  if (!files.length) return activity('请拖入课件或课程数据包。');
  if (!project) { waitingFiles = files; projectDialog(); return; }
  importFiles(files).catch(problem);
});
action('files','change',() => {
  const files = [...$('files').files];
  $('files').value = '';
  return importFiles(files);
});
let repairTarget;
$('repairSelection').onclick=()=>{
  repairTarget=deck;
  $('repairFile').click();
};
action('repairFile','change',async ()=>{
  const file=$('repairFile').files[0],target=repairTarget;
  $('repairFile').value='';
  if (!file || !target || importing) return;
  importing=true;sync();
  try {
    activity('正在补全 '+target.name+' 的文字位置和链接…');
    const pages=await readSlides(file,(n,total)=>activity('正在处理第 '+n+' / '+total+' 页'));
    await restoreSlideSelection(target,pages);
    changed(target.project);
    if(deck?.id===target.id)await showPage(page);
    activity('已补全课件文字位置和链接，进度与问答保留。');
  } finally { importing=false;sync(); }
});
async function importFiles(files) {
  if (importing || !files.length || !project) return;
  const target=project.id,uploadOwner=paperSyncOwner();
  const linked=backups.state(target);
  if(linked && uploadOwner && linked.owner!==uploadOwner)throw Error('这门课已关联其他账号，请切回原账号后导入。');
  importing = true; sync();
  const errors = [];
  let first, restored=0, added=0;
  try {
    for (const file of files) {
      try {
        activity('正在打开 ' + file.name + '…');
        const pages = await readSlides(file,(n,total) => activity('正在读取 ' + file.name + '，第 ' + n + ' / ' + total + ' 页'));
        if (uploadOwner && uploadOwner===paperSyncOwner()) {
          try { await uploadShelf('source',file.name,file,p=>activity('正在保存原文件 '+p),uploadOwner); }
          catch(err) {errors.push(file.name+' 云端原文件保存失败：'+err.message);}
        }
        const same=decks.filter(d=>d.name===file.name && d.texts.length===pages.length && d.texts.every((text,i)=>text===pages[i].text));
        if(same.length===1 && pages.some(p=>p.layout?.runs.length || p.links?.length)){
          await restoreSlideSelection(same[0],pages);
          restored++;
          if(!first)first=same[0].id;
          continue;
        }
        const item = await addDeck(target,file.name,pages);
        if (!first) first = item.id;
        decks.push(item);added++;
      } catch(err) { errors.push(file.name + '：' + (err.name === 'QuotaExceededError' ? '浏览器存储空间不足。' : err.message)); }
    }
    if (first) await openDeck(first,first===deck?.id?page:undefined);
    if (first && uploadOwner) {
      try {await saveCloudCourse(target,uploadOwner);} catch(err){errors.push('云端课程保存失败：'+err.message);}
    }
    activity([added && '已导入 '+added+' 份课件。', restored && '已为 '+restored+' 份已有课件补全文字位置和链接。', ...errors].filter(Boolean).join('　'));
  } finally { importing = false; sync(); }
}

function drawChat() {
  const log = $('messages');
  log.replaceChildren();
  const thread = pageTurns(turns,project?.id,deck?.id,page);
  if (!thread.length) {
    const w = node('section','');
    w.id = 'welcome';
    w.append(node('h1','本页问答'),node('p','直接提问，或拖选课件原文后点「引用到提问」。也可以指定想比较的课件。'));
    log.append(w); return;
  }
  for (const t of thread) {
    const user = node('article','','msg user'), role = node('div','你','msg-role');
    const source = node('button','《' + t.name + '》第 ' + t.page + ' 页');
    source.title = '返回提问时的课件页';
    source.onclick = () => { if (matchMedia('(max-width:740px)').matches) $('side').hidden = true; openDeck(t.deck,t.page).catch(problem); };
    user.dataset.turnId=t.id;
    role.append(source);
    user.append(role);
    if(t.quote){
      const excerpt=node('blockquote','','question-quote');
      excerpt.append(node('small','引用本页原文'),document.createTextNode(t.quote));
      user.append(excerpt);
    }
    user.append(node('div',t.question,'msg-body')); log.append(user);
    const reply = node('article','','msg assistant'), body = node('div','','msg-body');
    reply.dataset.turnId=t.id;
    formatMessage(body,t.answer || t.error || (pending.get(chatKey()) === t.id ? '正在回答…' : '本次提问未收到完整回复。'),() => null);
    reply.append(node('div',t.model,'msg-role'),body); log.append(reply); appendSavedFigure(reply,t.figure);
    if (t.memory?.length) {
      const sources = document.createElement('details');
      sources.append(node('summary','本次参考的跨页问答'));
      for (const m of t.memory) {
        const link = node('button','《' + m.name + '》第 ' + m.page + ' 页：' + m.question);
        link.onclick = () => openDeck(m.deck,m.page).catch(problem);
        sources.append(link);
      }
      reply.append(sources);
    }
  }
  log.scrollTop = log.scrollHeight;
}

action('saveSlide','click',()=>{
  if (!currentImage) return;
  const {deck,page}=currentImage;
  saveClip('course:'+project.id,{turn:'source/'+deck.id+'/'+page,role:4,offset:0,time:0,
    order:deck.time,book:deck.name,page,text:deck.texts[page-1]});
  changed(project.id);
  activity('第 '+page+' 页已存入课程笔记的「原始摘录」。');
});
async function renderSlideClip(item,clip) {
  const deckId=clip.turn.split('/')[1];
  const img=document.createElement('img');
  img.alt=clip.book+'，第 '+clip.page+' 页';
  img.style.maxWidth='100%';
  item.append(img);
  try {
    const stored=await slideImage(deckId,clip.page);
    img.src=await dataUrl(stored?.image || stored);
  } catch {
    img.replaceWith(node('p','本页画面无法读取。'));
  }
}

const prepareNotes = bindOrganizer({
  onSaved:()=>changed(project.id),
  renderFigures:(target,writing,clips,format)=>displayCourseFigures(target,writing,clips,format,renderSlideClip),
  organizeFigures:args=>organizeCourseFigures({...args,describe:(clip,config)=>describeSlide(clip,config,
    decks.find(d=>d.id===clip.turn.split('/')[1]),async(id,n)=>{
      const stored=await slideImage(id,n);
      if (!stored)throw Error('无法读取第 '+n+' 页的画面。');
      return dataUrl(stored.image || stored);
    })}),editor:$('courseWriting'),status:$('courseSave'),dialog:$('courseNotesDialog'),
  scope:()=>project && 'course:'+project.id, storage:()=>'course.writing.'+project.id, title:()=>$('courseNotesTitle').textContent,
  service:()=>({provider,model:modelFor(provider)})});
$('courseNotes').onclick=()=>{
  $('courseNotesTitle').textContent=project.name;
  $('courseWriting').value=localGet('course.writing.'+project.id) || '';
  $('courseSave').textContent='更改自动保存在此浏览器。';
  renderClips($('courseClips'),'course:'+project.id,renderSlideClip);
  prepareNotes(); $('courseNotesDialog').showModal();
};
$('courseWriting').oninput=()=>{
  const saved=localSet('course.writing.'+project.id,$('courseWriting').value);
  if(saved)changed(project.id);
  $('courseSave').textContent=saved?'已保存在此浏览器。':'笔记尚未保存，请检查浏览器存储空间。';
};
enableClipSelection(article=>{
  const turn=turns.find(t=>t.id===article.dataset.turnId && t.project===project?.id);
  const item=turn && decks.find(d=>d.id===turn.deck);
  return item && {scope:'course:'+turn.project,clip:{turn:turn.id,time:turn.time,order:item.time,
    book:item.name,page:turn.page,role:Number(article.classList.contains('assistant'))}};
},()=>{changed(project.id);activity('已写入课程笔记。');},activity,body=>{
  if (!currentImage || !body.closest('#reading') || (body.id==='plainBody' && !deck.texts[page-1].trim()))return;
  return {scope:'course:'+project.id,clip:{turn:'source/'+deck.id+'/'+page,time:0,order:deck.time,book:deck.name,page,role:2}};
},clip=>{
  if(!project || !deck || !currentImage || clip.turn!=='source/'+deck.id+'/'+page)return;
  sourceQuote={project:project.id,deck:deck.id,page,text:clip.text};
  $('sourceQuoteText').textContent='结合整份课件提问：'+clip.text;
  $('sourceQuote').hidden=false;
  $('side').hidden=false;
  $('question').focus();
});

const keyLoad = restoreKeys().then(()=>profiles.init(provider)).catch(() => activity('已保存的密钥读取失败，可在 AI 设置中填写。'));
const profiles=bindModelProfiles($('provider'),{onActivate(id){provider=id;sync();},onFields(id){$('vision').checked=prefersImage(id);updateVisionOption();}});
function updateVisionOption() {
  const available=supportsCourseImage($('provider').value,$('model').value.trim());
  $('vision').disabled=!available;
  $('visionHelp').hidden=available;
}
$('model').oninput=updateVisionOption;
async function settings() {
  await keyLoad; profiles.open(provider); $('settingDialog').showModal(); $('newModel').focus({preventScroll:true}); $('settingDialog').scrollTop=0;
}
$('settings').onclick = settings;
$('settingDialog').addEventListener('close', () => $('key').value = '');
action('setup','submit',async e => {
  e.preventDefault();
  $('setup').inert = true;
  try {
    await profiles.save();
    if (!$('vision').disabled) localSet(visionKey(provider),String($('vision').checked));
    $('settingDialog').close(); sync();
  } catch(err) { $('configError').textContent = err.message; }
  finally { $('setup').inert = false; }
});
function dataUrl(blob) {
  return new Promise((resolve,reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob);
  });
}

action('composer','submit', async e => {
  e.preventDefault();
  const question = $('question').value.trim();
  if (!question || !project || !deck || !currentImage || pending.has(chatKey())) return;
  if (!hasKey(provider)) { await settings(); return; }
  const requestOwner=paperSyncOwner();
  const owner = project, id = owner.id, service = provider, image = withImage() ? currentImage.blob : null;
  const quote = sourceQuote?.project===id && sourceQuote.deck===deck.id && sourceQuote.page===page ? sourceQuote.text : null;
  const turn = {id:crypto.randomUUID(), project:id, deck:deck.id, name:deck.name, page, question,
    quote,time:Date.now(), model:modelFor(service)};
  const key = chatKey();
  const release=holdAnswer();
  pending.set(key,turn.id); sync();
  try {
    const [materials, history] = await Promise.all([projectRecords('decks',id),projectRecords('turns',id)]);
    let context = courseContext(owner,materials,turn.deck,turn.page,question,Boolean(quote));
    const text = materials.find(d => d.id === turn.deck).texts[turn.page-1];
    const memory = recallTurns(history,turn,text);
    turn.memory = memory.map(({name,deck,page,question}) => ({name,deck,page,question:question.slice(0,160)}));
    if (memory.length) context += '\n同课程其他页的历史问答摘录（供联系知识点，课件事实以原文为准）：\n' +
      memory.map(m => '《' + m.name + '》第 ' + m.page + ' 页\n问：' + m.question.slice(0,400) + '\n答：' + m.answer.slice(0,1000)).join('\n');
    await saveTurn(turn);
    if (drafts.get(key)?.trim() === question) drafts.delete(key);
    if (project?.id === id) {
      turns = [...turns.filter(t => t.id !== turn.id),turn];
      if (chatKey() === key && $('question').value.trim() === question) {
        $('question').value = '';
        if(sourceQuote?.text===quote)clearSourceQuote();
      }
      drawChat();
    }
    try {
      const prompt=quote?'选中的本页原文：\n'+quote+'\n\n问题：'+question:question;
      const result = await complete({chat:true,course:true, provider:service, model:turn.model, question:prompt,
        context, history:courseHistory(history,id,turn.deck,turn.page), image:image ? await dataUrl(image) : null,
        onProgress:value=>{if(project?.id!==id||chatKey()!==key)return;const body=$('messages').querySelector('.assistant[data-turn-id="'+turn.id+'"] .msg-body');if(body)body.textContent=value.text?value.text:'模型正在分析材料…';}});
      Object.assign(turn,result);
    } catch(err) { turn.error = err.message; }
    await saveTurn(turn);
    changed(id,requestOwner);
    const updated = await projectRecords('turns',id);
    if (project?.id === id) { turns = updated; drawChat(); }
  } finally { pending.delete(key); sync();release(); }
});
$('question').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); }
};
const mobile = matchMedia('(max-width:740px)');
function adapt() { $('side').hidden = mobile.matches; }
mobile.addEventListener('change',adapt); adapt();
$('openChat').onclick = () => { $('side').hidden = false; $('question').focus(); };
$('closeChat').onclick = () => $('side').hidden = true;
onProgressResume('course',()=>deck && progressIds.get(deck.id),async (id,remote)=>{
  const item=deck;
  if(!item || progressIds.get(item.id)!==id || remote.learned.length!==item.texts.length)return;
  deckRefreshes.set(item,(deckRefreshes.get(item)||0)+1);
  item.learned=remote.learned;
  item.manualUnread=remote.manualUnread;
  const saved=replaceDeckProgress(item.id,remote);
  updateDeckOptions();
  await Promise.all([saved,showPage(remote.page,false)]);
});
async function syncExistingDecks() {
  await accountReady;
  if (!canSyncProgress()) return;
  for (const owner of projectList) {
    for (const item of await projectRecords('decks',owner.id)) {
      const key=await progressId(item,owner);
      const remote=await loadProgress('course',key,false);
      if (remote!==null) continue;
      const savedPage=Number(localGet('course.page.'+item.id))||1;
      await queueDeckProgress(item,savedPage,true);
    }
  }
}
Promise.all([keyLoad,refreshProjects(localGet('course.activeProject'))]).then(()=>{
  sync();syncExistingDecks().catch(problem);
  backups.resume(projectList);refreshCloud().catch(problem);
}).catch(problem);
