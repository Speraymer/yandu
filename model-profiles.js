import {localGet,localSet} from './reader-storage.js';

export const modelServices={
  deepseek:{name:'DeepSeek 官方',baseUrl:'https://api.deepseek.com',model:'deepseek-flash'},
  openai:{name:'OpenAI 兼容 API',baseUrl:'https://api.openai.com/v1',model:'gpt-4.1-mini'},
  tongji:{name:'同济平台',baseUrl:'https://agi.tongji.edu.cn/v1',model:'DeepSeek-V4.1-Flash'},
  codex:{name:'Codex 订阅',baseUrl:'http://127.0.0.1:18771/v1',model:'default'},
};
export const isProfileId=value=>/^model-[0-9a-f-]{36}$/.test(value);
export function normalizeBaseUrl(provider,value) {
  let url;
  try {url=new URL(value || modelServices[provider].baseUrl);} catch {throw Error('请填写完整的 API 地址。');}
  if(provider==='codex')url=new URL(modelServices.codex.baseUrl);
  else if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash)throw Error('API 地址须使用 HTTPS，且不包含账号、密钥、查询参数或片段。');
  return url.href.replace(/\/+$/,'').replace(/\/chat\/completions$/,'');
}
export function normalizeProfile(value) {
  if(!value || !isProfileId(value.id) || !Object.hasOwn(modelServices,value.provider))throw Error('模型配置无效。');
  const name=String(value.name || '').trim(),model=String(value.model || '').trim();
  if(!name || name.length>80)throw Error('请给模型起一个 80 字以内的名字。');
  if(!/^[A-Za-z0-9._:/-]{1,100}$/.test(model))throw Error('请检查实际模型 ID。');
  const baseUrl=normalizeBaseUrl(value.provider,value.baseUrl);
  return {id:value.id,name,provider:value.provider,baseUrl,model,effort:typeof value.effort==='string'?value.effort:''};
}
export function modelProfiles() {
  try {
    const values=JSON.parse(localGet('reader.modelProfiles') || '[]');
    return Array.isArray(values)?values.flatMap(value=>{try{return [normalizeProfile(value)];}catch{return [];}}):[];
  } catch {return [];}
}
export function saveModelProfiles(values) {
  const profiles=values.map(normalizeProfile);
  if(new Set(profiles.map(p=>p.id)).size!==profiles.length)throw Error('模型配置编号重复。');
  if(!localSet('reader.modelProfiles',JSON.stringify(profiles)))throw Error('模型列表未保存，请检查浏览器存储空间。');
}
export const modelProfile=id=>modelProfiles().find(p=>p.id===id);
export const providerKind=id=>modelProfile(id)?.provider || id;
export const modelBaseUrl=id=>modelProfile(id)?.baseUrl || modelServices[id]?.baseUrl;
export const modelSource=p=>modelServices[p.provider].name+' / '+new URL(p.baseUrl).host;
export const modelLabel=p=>p.name+' — '+modelSource(p)+' — '+p.model;
