// Account and progress storage for the public GitHub Pages frontend.
// Only the server decides whether an account may sync progress.
export const API_ROOT = 'https://yandu-progress-api.firebase-relay.workers.dev';
const tokenKey = 'yandu.account.token';
const accountKey = 'yandu.account.last';
const pendingPrefix = 'yandu.progress.pending.';
const button = document.getElementById('accountButton');
let account = null;
let token = localStorage.getItem(tokenKey) || '';
let flushJob;
let flushTimer;

const dialog = document.createElement('dialog');
dialog.id = 'accountDialog';
dialog.className = 'account-dialog';
dialog.innerHTML = `<form method="dialog" class="dialog-head"><h2>研读账号</h2><button aria-label="关闭">×</button></form>
  <p id="accountState">使用分配的四位数字账号登录即可同步进度。自行注册的账号在本机保存进度。文件可保存到账号的云端书架。</p>
  <div id="accountForms">
    <div class="account-tabs"><button type="button" id="loginTab" aria-pressed="true">登录</button><button type="button" id="registerTab" aria-pressed="false">注册</button></div>
    <form id="accountForm"><label>账号<input id="accountName" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9]([A-Za-z0-9_]|-){2,31}"></label>
    <label>密码<input id="accountPassword" type="password" autocomplete="current-password" required minlength="4" maxlength="128"></label>
    <button class="primary" id="accountSubmit">登录</button></form>
  </div>
  <button type="button" id="accountLogout" hidden>退出登录</button><p id="accountMessage" role="status" aria-live="polite"></p>`;
document.body.append(dialog);
const $ = id => dialog.querySelector('#'+id);
let action = 'login';

function showAccount() {
  button.textContent = account ? account.username + (account.canSync ? (hasPending() ? ' 待同步' : ' 云端进度') : ' 本机进度') : '登录';
  $('accountForms').hidden = !!account;
  $('accountLogout').hidden = !account;
  $('accountState').textContent = !account
    ? '使用分配的四位数字账号登录即可同步进度。自行注册的账号在本机保存进度。文件可保存到账号的云端书架。'
    : account.canSync
      ? '已启用进度云端同步。在论文书架或课程数据包中可保存和打开云端文件。'
      : '此账号的阅读资料和进度保存在当前浏览器。';
}
function setAccount(value) {
  account = value;
  if (value) localStorage.setItem(accountKey,JSON.stringify(value));
  else localStorage.removeItem(accountKey);
  showAccount();
  window.dispatchEvent(new CustomEvent('yandu-account-changed',{detail:account}));
  if (account?.canSync) flushPending();
}
function message(value) { $('accountMessage').textContent = value; }
function selectAction(value) {
  action = value;
  $('loginTab').setAttribute('aria-pressed',String(value==='login'));
  $('registerTab').setAttribute('aria-pressed',String(value==='register'));
  $('accountSubmit').textContent = value==='login'?'登录':'注册';
  $('accountPassword').autocomplete = value==='login'?'current-password':'new-password';
  message('');
}
$('loginTab').onclick = () => selectAction('login');
$('registerTab').onclick = () => selectAction('register');
button.onclick = () => { message('');dialog.showModal(); };

const roots = [API_ROOT, 'https://yandu-progress-relay.pages.dev'];
let route;
async function request(root,path,options,timeout) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),timeout);
  try {
    const response = await fetch(root+path,{...options,cache:'no-store',signal:controller.signal});
    const value = response.ok && response.headers.get('Content-Type')?.startsWith('application/octet-stream')
      ? await response.arrayBuffer() : await response.json();
    return {response,value};
  } finally { clearTimeout(timer); }
}
function selectRoute() {
  if (!route) {
    route = Promise.any(roots.map(async root=>{
      const {response,value} = await request(root,'/api/health',{},5000);
      if (!response.ok || !value.ok) throw Error();
      return root;
    }));
  }
  return route;
}
export async function api(path,options={}) {
  const sentToken=token;
  const headers = {'Content-Type':options.body instanceof Blob?'application/octet-stream':'application/json',...(token ? {Authorization:'Bearer '+token} : {})};
  let response,value;
  try {
    const root = await selectRoute();
    ({response,value} = await request(root,path,{...options,headers},10000));
  } catch {
    route = undefined;
    throw Error('连接云端失败或超时，请检查网络后重试。');
  }
  if (!response.ok) {
    if (response.status===401 && sentToken===token && sentToken===localStorage.getItem(tokenKey) && path!=='/api/login' && path!=='/api/register') {
      token='';localStorage.removeItem(tokenKey);setAccount(null);
    }
    const failure = Error(value.error || '云端请求失败。');
    failure.status = response.status;
    throw failure;
  }
  return value;
}

let answersInFlight=0,reloadFor=null;
export function holdAnswer(){
  answersInFlight++;
  let done=false;
  return ()=>{
    if(done)return;
    done=true;
    answersInFlight--;
    if(!answersInFlight && reloadFor && reloadFor===localStorage.getItem(tokenKey))location.reload();
  };
}
function restoreAfterLogin(nextToken){
  reloadFor=nextToken;
  if(!answersInFlight)location.reload();
  else message('已登录。当前回答保存后会恢复云端进度。');
}
window.addEventListener('storage',event=>{
  if(event.key!==tokenKey)return;
  if(event.newValue){restoreAfterLogin(event.newValue);return;}
  reloadFor=null;token='';setAccount(null);
});

$('accountForm').onsubmit = async event => {
  event.preventDefault();
  const submit=$('accountSubmit');if(submit.disabled)return;submit.disabled=true;message('正在处理…');
  try {
    const result=await api('/api/'+action,{method:'POST',body:JSON.stringify({username:$('accountName').value,password:$('accountPassword').value})});
    token=result.token;localStorage.setItem(tokenKey,token);
    $('accountPassword').value='';
    if (result.canSync) localStorage.setItem('yandu.progress.loginAt',String(Date.now()));
    setAccount({username:result.username,canSync:result.canSync});
    message(result.canSync?'已登录，正在读取云端进度。':'已登录，此账号的进度保存在本机。');
    if (result.canSync) restoreAfterLogin(token);
  } catch (failure) { message(failure.message); }
  finally { submit.disabled=false; }
};
$('accountLogout').onclick = async () => {
  const before=token;
  try { await api('/api/logout',{method:'POST'}); } catch { /* Local logout still clears the token. */ }
  if(before!==token || (localStorage.getItem(tokenKey) && before!==localStorage.getItem(tokenKey)))return;
  reloadFor=null;token='';localStorage.removeItem(tokenKey);setAccount(null);message('已退出登录。');
};

export const accountReady = (async () => {
  if (!token) { showAccount();return null; }
  const before=token;
  try { const result=await api('/api/session');if(before===token && before===localStorage.getItem(tokenKey))setAccount(result);return account; }
  catch (failure) {
    if(before!==token || before!==localStorage.getItem(tokenKey))return account;
    if (failure.status!==401) {
      try { const cached=JSON.parse(localStorage.getItem(accountKey));if (cached?.username) setAccount(cached); }
      catch { /* No cached account. */ }
      message('云端暂不可用，进度先保存在此浏览器。');
    }
    showAccount();return account;
  }
})();

// Unscoped entries from the first release belong to its sole sync account.
function queuePrefix() {
  return account.username==='0000' ? pendingPrefix : 'yandu.account.queue.'+account.username+'.';
}
const pendingKey = (kind,id) => queuePrefix()+kind+'.'+id;
function hasPending() {
  for (let i=0;i<localStorage.length;i++) if (localStorage.key(i)?.startsWith(queuePrefix())) return true;
  return false;
}
function readPending(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function scheduleFlush() {
  clearTimeout(flushTimer);
  flushTimer=setTimeout(flushPending,200);
}
const revisions=new Map();
const writer=crypto.randomUUID();
export function saveProgress(kind,id,data,initial=false) {
  if (!account?.canSync || !/^[0-9a-f]{64}$/.test(id)) return;
  if(!paperSyncOwner())return;
  const key=pendingKey(kind,id);
  if(initial && readPending(key))return;
  const base=initial?0:revisions.get(key)??0;
  try { localStorage.setItem(key,JSON.stringify({data,base,writer})); }
  catch { message('本机存储空间不足，进度尚未排入云端同步。');return; }
  showAccount();
  scheduleFlush();
}
async function flushPending() {
  await accountReady;
  if (!account?.canSync) return;
  if (flushJob) return flushJob;
  flushJob = flushQueue().finally(()=>{flushJob=null;showAccount();});
  return flushJob;
}
async function flushQueue() {
    const ownerToken=token, prefix=queuePrefix();
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (token!==ownerToken) return;
      if (!key.startsWith(prefix)) continue;
      const match=/^(paper|course)\.([0-9a-f]{64})$/.exec(key.slice(prefix.length));
      if (!match) continue;
      const raw=localStorage.getItem(key), pending=readPending(key);
      if (!pending) continue;
      try {
        const path='/api/progress/'+match[1]+'/'+match[2];
        if(!paperSyncOwner() || token!==ownerToken || localStorage.getItem(key)!==raw)continue;
        let saved;
        try {
          saved=await api(path,{method:'PUT',body:JSON.stringify({data:pending.data,base:pending.base??0})});
        } catch(failure){
          if(failure.status!==409)throw failure;
          if(token!==ownerToken)return;
          const latest=readPending(key);
          if(latest && (latest.base??0)===(pending.base??0))localStorage.removeItem(key);
          window.dispatchEvent(new CustomEvent('yandu-progress-conflict',{detail:{kind:match[1],id:match[2]}}));
          continue;
        }
        if(token!==ownerToken)return;
        const latest=readPending(key);
        if(localStorage.getItem(key)===raw)localStorage.removeItem(key);
        else if(latest?.writer===pending.writer && latest.base===pending.base){
          latest.base=saved.updatedAt;localStorage.setItem(key,JSON.stringify(latest));scheduleFlush();
        }
        if(pending.writer===writer && (revisions.get(key)??0)===(pending.base??0))revisions.set(key,saved.updatedAt);
      } catch { message('云端暂不可用，进度已保存在此浏览器，联网后重试。');break; }
    }
}
window.addEventListener('online',flushPending);
window.addEventListener('blur',flushPending);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPending();});
setInterval(flushPending,30000);

export async function loadProgress(kind,id,observe=true) {
  await accountReady;
  if (!account?.canSync || !/^[0-9a-f]{64}$/.test(id)) return undefined;
  const key=pendingKey(kind,id), pending=readPending(key);
  if (pending) {
    await flushPending();
    const queued=readPending(key);
    if(queued){
      if(observe && !revisions.has(key))revisions.set(key,queued.base??0);
      return queued.data;
    }
  }
  const owner=token;
  try {
    const remote=await api('/api/progress/'+kind+'/'+id);
    if(token!==owner || !paperSyncOwner())return undefined;
    if(observe){
      if(remote.updatedAt<(revisions.get(key)??0))return undefined;
      revisions.set(key,remote.updatedAt);
    }
    return remote.data;
  } catch (failure) {
    if(failure.status===404){if(observe && !revisions.has(key))revisions.set(key,0);return null;}
    message(failure.message);return undefined;
  }
}
export function paperSyncOwner(){
  return account?.canSync && token && token===localStorage.getItem(tokenKey) ? account.username : null;
}
export function canSyncProgress() { return !!account?.canSync; }

export function onProgressResume(kind,current,apply){
  let timer,sequence=0;
  async function refresh(id,request){
    await accountReady;
    if(!paperSyncOwner())return;
    const key=pendingKey(kind,id),owner=token;
    if(readPending(key)){await flushPending();if(readPending(key))return;}
    const remote=await api('/api/progress/'+kind+'/'+id);
    if(request!==sequence || current()!==id || owner!==token || !paperSyncOwner() ||
       readPending(key) || remote.updatedAt<=(revisions.get(key)??0))return;
    revisions.set(key,remote.updatedAt);
    await apply(id,remote.data);
  }
  function schedule(event){
    const id=current();
    if(!id || document.hidden || (event.detail?.kind && (event.detail.kind!==kind || event.detail.id!==id)))return;
    clearTimeout(timer);
    const request=++sequence;
    timer=setTimeout(()=>refresh(id,request).catch(e=>{if(e.status!==404)message(e.message);}),0);
  }
  for(const name of ['focus','online','pageshow','yandu-progress-conflict'])window.addEventListener(name,schedule);
  document.addEventListener('visibilitychange',schedule);
}
