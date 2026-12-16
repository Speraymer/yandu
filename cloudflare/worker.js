import {commitProgress} from './progress-write.js';
import {paperRecords} from './paper-records.js';
import {shelfRequest} from './shelf.js';
const encoder = new TextEncoder();
const SESSION_MS = 7 * 86400_000;
const LIMIT_MS = 10 * 60_000;
const MAX_BODY = 65_536;

function reply(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',...extra}
  });
}
function error(message, status = 400) { return reply({error:message},status); }
function hex(bytes) { return [...bytes].map(byte=>byte.toString(16).padStart(2,'0')).join(''); }
function unhex(value) { return Uint8Array.from(value.match(/.{2}/g).map(byte=>parseInt(byte,16))); }
async function sha(value) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)))); }
async function passwordHash(password, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt:unhex(salt),iterations:100000,hash:'SHA-256'},key,256);
  return `pbkdf2:100000:${salt}:${hex(new Uint8Array(bits))}`;
}
async function checkPassword(password, stored) {
  const parts = stored?.split(':');
  if (parts?.length !== 4 || parts[0] !== 'pbkdf2' || parts[1] !== '100000' ||
      !/^[0-9a-f]{32}$/.test(parts[2]) || !/^[0-9a-f]{64}$/.test(parts[3])) return false;
  const actual = (await passwordHash(password,parts[2])).split(':')[3];
  let mismatch = 0;
  for (let i=0;i<64;i++) mismatch |= actual.charCodeAt(i) ^ parts[3].charCodeAt(i);
  return mismatch === 0;
}
function username(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{2,31}$/i.test(value) ? value.toLowerCase() : null;
}
function password(value) { return typeof value === 'string' && value.length >= 4 && value.length <= 128; }
async function body(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw Error('请求内容过大。');
  const text = await request.text();
  if (text.length > MAX_BODY) throw Error('请求内容过大。');
  let value;
  try { value=JSON.parse(text); } catch { throw new SyntaxError('请求内容不是有效 JSON。'); }
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new SyntaxError('请求内容必须是 JSON 对象。');
  return value;
}
async function limit(request, env, name, now) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = await sha(ip + ':' + name);
  const row = await env.DB.prepare('SELECT attempts,expires_at FROM login_limits WHERE key=?').bind(key).first();
  if (row && row.expires_at > now && row.attempts >= 10) return false;
  if (!row || row.expires_at <= now)
    await env.DB.prepare('INSERT INTO login_limits (key,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=1,expires_at=excluded.expires_at').bind(key,now+LIMIT_MS).run();
  else await env.DB.prepare('UPDATE login_limits SET attempts=attempts+1 WHERE key=?').bind(key).run();
  return true;
}
async function session(request, env, now) {
  const match = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(request.headers.get('Authorization') || '');
  if (!match) return null;
  return env.DB.prepare('SELECT u.id,u.username,u.can_sync FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await sha(match[1]),now).first();
}
async function issueSession(env, user, now) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await sha(token),user.id,now+SESSION_MS).run();
  return reply({token,username:user.username,canSync:!!user.can_sync});
}
function validProgress(kind, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Number.isInteger(data.page) || data.page < 1 || data.page > 100000) return false;
  if (kind === 'paper') return typeof data.position === 'number' &&
    Number.isFinite(data.position) && data.position >= 0 && data.position <= 1;
  return Array.isArray(data.learned) && data.learned.length <= 5000 &&
    data.learned.every(x=>typeof x === 'boolean') &&
    Array.isArray(data.manualUnread) && data.manualUnread.length === data.learned.length &&
    data.manualUnread.every(x=>typeof x === 'boolean') && data.page <= data.learned.length;
}
async function handle(request, env) {
  const url = new URL(request.url), path = url.pathname, now = Date.now();
  if (path === '/api/health' && request.method === 'GET') return reply({ok:true});
  if (path === '/api/register' && request.method === 'POST') {
    const data = await body(request), name = username(data.username);
    if (/^[0-9]{4}$/.test(name)) return error('四位数字账号由管理员分配，请使用分配的账号和密码登录。',409);
    if (!name || !password(data.password)) return error('账号需为 3–32 位字母、数字、下划线或短横线，密码需为 4–128 位。');
    if (!await limit(request,env,'register',now)) return error('请求过于频繁，请稍后再试。',429);
    const existing = await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(name).first();
    if (existing) return error('该账号已被使用。',409);
    const user = {id:crypto.randomUUID(),username:name,can_sync:0};
    try {
      await env.DB.prepare('INSERT INTO users (id,username,password_hash,can_sync,created_at) VALUES (?,?,?,0,?)')
        .bind(user.id,name,await passwordHash(data.password),now).run();
    } catch (cause) { if (/UNIQUE/i.test(String(cause))) return error('该账号已被使用。',409); throw cause; }
    return issueSession(env,user,now);
  }
  if (path === '/api/login' && request.method === 'POST') {
    const data = await body(request), name = username(data.username);
    if (!name || !password(data.password)) return error('账号或密码不正确。',401);
    if (!await limit(request,env,'login:'+name,now)) return error('尝试次数过多，请十分钟后再试。',429);
    const user = await env.DB.prepare('SELECT id,username,password_hash,can_sync FROM users WHERE username=?').bind(name).first();
    if (!user || !await checkPassword(data.password,user.password_hash)) return error('账号或密码不正确。',401);
    return issueSession(env,user,now);
  }
  const user = await session(request,env,now);
  if (path === '/api/session' && request.method === 'GET')
    return user ? reply({username:user.username,canSync:!!user.can_sync}) : error('请先登录。',401);
  if (path === '/api/logout' && request.method === 'POST') {
    const match = /^Bearer (.+)$/.exec(request.headers.get('Authorization') || '');
    if (match) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(match[1])).run();
    return reply({ok:true});
  }
  const records=/^\/api\/paper-records\/([0-9a-f]{64})$/.exec(path);
  if(records){
    if(!user)return error('请先登录。',401);
    if(!user.can_sync)return error('该账号没有云端同步权限。',403);
    return paperRecords(request,env.DB,user.id,records[1],reply);
  }
  if (path.startsWith('/api/shelf/')) {
    if (!user) return error('请先登录。',401);
    if (!user.can_sync) return error('此账号没有云端书架权限。',403);
    return shelfRequest(request,env.DB,user.id,path,reply,env.FILES);
  }
  const progress = /^\/api\/progress\/(paper|course)\/([0-9a-f]{64})$/.exec(path);
  if (progress && (request.method === 'GET' || request.method === 'PUT')) {
    if (!user) return error('请先登录。',401);
    if (!user.can_sync) return error('该账号只能在本机保存进度。',403);
    const [,kind,id] = progress;
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT data,updated_at FROM progress WHERE user_id=? AND kind=? AND item_id=?').bind(user.id,kind,id).first();
      return row ? reply({data:JSON.parse(row.data),updatedAt:row.updated_at}) : error('暂无云端进度。',404);
    }
    const value = await body(request);
    if (!validProgress(kind,value.data)) return error('进度数据无效。');
    if(value.base!=null && (!Number.isSafeInteger(value.base)||value.base<0))return error('进度版本无效。');
    const saved=await commitProgress(env.DB,user.id,kind,id,value.data,value.base,now);
    if(!saved)return error('另一设备已更新阅读进度，请读取最新进度。',409);
    return reply({ok:true,updatedAt:saved.updated_at});
  }
  return error('接口不存在。',404);
}
export default {
  async fetch(request,env) {
    const origin = request.headers.get('Origin');
    const allowed = origin === env.ALLOWED_ORIGIN || origin === 'http://127.0.0.1:8000';
    if (origin && !allowed) return error('来源不允许。',403);
    const cors = origin ? {'Access-Control-Allow-Origin':origin,'Vary':'Origin'} : {};
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Max-Age':'3600'}});
    try {
      const response = await handle(request,env);
      for (const [key,value] of Object.entries(cors)) response.headers.set(key,value);
      return response;
    } catch (cause) {
      console.error('Request failed:',cause);
      const response = error(cause instanceof SyntaxError ? '请求内容不是有效 JSON。' : cause.message === '请求内容过大。' ? cause.message : '服务暂时不可用。',
        cause.message === '请求内容过大。' ? 413 : cause instanceof SyntaxError ? 400 : 500);
      for (const [key,value] of Object.entries(cors)) response.headers.set(key,value);
      return response;
    }
  }
};
