import {bindModelChoices} from './model-choices.js?v=8';
import {configureKey,copyConfiguredKey,forgetKey,hasKey,remembersKey} from './model-api.js?v=21';
import {modelServices,modelProfiles,modelProfile,normalizeProfile,normalizeBaseUrl,saveModelProfiles,modelSource,modelLabel} from './model-profiles.js?v=2';
import {localGet,localSet} from './reader-storage.js';

export function bindModelProfiles(provider,{onActivate,onFields=()=>{}}) {
  const el=id=>document.getElementById(id),form=el('setup');
  const remember=el('rememberKey') || el('remember');
  let editing='',copiedFrom='',active=localGet('reader.provider') || 'deepseek';
  const panel=document.createElement('section');
  panel.className='model-library';
  panel.innerHTML='<div class="model-library-head"><h3>我的模型</h3><button type="button" id="newModel">添加模型</button></div><p>点击「使用」切换。每项独立保存 API 地址、密钥和模型设置，论文与课程共用。</p><div id="savedModels"></div>';
  form.prepend(panel);
  const nameLabel=document.createElement('label');
  nameLabel.textContent='给模型的命名';
  const name=document.createElement('input');
  name.id='modelNickname';name.maxLength=80;name.required=true;name.placeholder='例如：同济日常快问、私人 GPT';
  nameLabel.append(name);panel.after(nameLabel);
  const urlLabel=document.createElement('label');
  urlLabel.textContent='API 地址';
  const url=document.createElement('input');
  url.id='apiBaseUrl';url.type='url';url.maxLength=2048;url.spellcheck=false;
  urlLabel.append(url);provider.parentElement.after(urlLabel);
  const hint=document.createElement('p');
  hint.textContent='填写兼容 Chat Completions 的 API 基础地址，如 https://api.openai.com/v1。自定义 API 需允许浏览器跨域访问。';
  urlLabel.append(hint);
  const picker=document.createElement('label');
  picker.className='active-model-picker';picker.textContent='当前模型';
  const quick=document.createElement('select');
  quick.id='activeModel';quick.setAttribute('aria-label','切换当前模型');quick.disabled=true;
  picker.append(quick);el('composer').prepend(picker);
  const choices=bindModelChoices(provider,connection,()=>{
    const saved=modelProfile(editing || copiedFrom);
    return saved?.model===el('model').value?saved.effort:undefined;
  });
  function connection(){
    const baseUrl=normalizeBaseUrl(provider.value,url.value);
    const saved=modelProfile(editing || copiedFrom);
    return {baseUrl,scope:saved?.baseUrl===baseUrl?saved.id:null};
  }
  function report(error){el('configError').textContent=error.message;}
  function render(){
    const profiles=modelProfiles();
    quick.replaceChildren(new Option('在 AI 设置添加模型',''),...profiles.map(p=>new Option(modelLabel(p)+(hasKey(p.id)?'':'（需填写密钥）'),p.id)));
    quick.value=profiles.some(p=>p.id===active)?active:'';
    quick.title=profiles.find(p=>p.id===active)?modelLabel(profiles.find(p=>p.id===active)):'在 AI 设置添加模型';
    quick.disabled=!profiles.length;
    const list=el('savedModels');list.replaceChildren();
    if(!profiles.length){const empty=document.createElement('p');empty.textContent='还没有保存模型。填写下方配置并应用，即可加入列表。';list.append(empty);}
    for(const profile of profiles){
      const row=document.createElement('div');row.className='saved-model';row.dataset.active=String(profile.id===active);
      const info=document.createElement('div'),title=document.createElement('strong'),source=document.createElement('small'),model=document.createElement('code');
      title.textContent=profile.name+(profile.id===active?'　使用中':'');
      source.textContent=modelSource(profile);model.textContent=profile.model;
      info.append(title,source,model);
      const use=document.createElement('button');use.type='button';use.textContent='使用';use.disabled=profile.id===active;
      use.onclick=()=>{try{activate(profile.id);open(profile.id);}catch(error){report(error);}};
      const edit=document.createElement('button');edit.type='button';edit.textContent='编辑';
      edit.onclick=()=>open(profile.id);
      const copy=document.createElement('button');copy.type='button';copy.textContent='复制';
      copy.onclick=()=>{fill(profile);editing='';copiedFrom=profile.id;name.value=profile.name+' 副本';el('forgetKey').hidden=true;name.focus();};
      row.append(info,use,edit,copy);list.append(row);
    }
  }
  function activate(id){
    if(!localSet('reader.provider',id))throw Error('当前模型未保存，请检查浏览器存储空间。');
    active=id;onActivate(id);render();
  }
  quick.onchange=()=>{try{activate(quick.value);}catch(error){render();report(error);el('settingDialog').showModal();}};
  function fill(saved,kind=provider.value){
    copiedFrom='';
    editing=saved?.id || '';
    provider.value=saved?.provider || kind;
    const service=modelServices[provider.value];
    name.value=saved?.name || modelServices[provider.value].name;
    url.value=saved?.baseUrl || service.baseUrl;
    urlLabel.hidden=provider.value==='codex';url.required=!urlLabel.hidden;
    el('model').value=saved?.model || service.model;
    el('key').value='';remember.checked=remembersKey(editing);
    el('forgetKey').hidden=!hasKey(editing);
    el('keyHelp').textContent=remembersKey(editing)?'此模型的密钥已保存在此浏览器。':hasKey(editing)?'此模型的密钥保存在当前标签页，刷新和进入课程页后可继续使用。':'请输入此 API 的密钥。';
    el('configError').textContent='';
    choices.reset();
    if(saved?.effort && provider.value==='codex')el('codexEffort').value=saved.effort;
    onFields(saved?.id || provider.value);render();
  }
  function open(id=active){
    const saved=modelProfile(id);
    const kind=saved?.provider || (Object.hasOwn(modelServices,id)?id:'openai');
    fill(saved,kind);
  }
  provider.addEventListener('change',()=>fill(null,provider.value));
  el('newModel').onclick=()=>{fill(null,provider.value);name.value='';name.focus();};
  url.addEventListener('input',()=>{choices.reset({type:'input'});});
  el('forgetKey').onclick=async()=>{
    try{if(editing){await forgetKey(editing);fill(modelProfile(editing));onActivate(active);}}
    catch(error){report(error);}
  };
  async function save(){
    const previous=modelProfiles(),existing=modelProfile(editing || copiedFrom),input=el('key').value.trim();
    const candidate=normalizeProfile({id:editing || 'model-'+crypto.randomUUID(),name:name.value,provider:provider.value,baseUrl:url.value,model:el('model').value,effort:provider.value==='codex'?el('codexEffort').value:''});
    if(!input && (!existing || !hasKey(existing.id)))throw Error('请填写此模型使用的 API Key 或本机配对码。');
    if(existing && existing.baseUrl!==candidate.baseUrl && !input)throw Error('API 地址已改变，请重新输入该地址使用的密钥。');
    choices.save();
    // Persist metadata first; a rejected credential never leaves a selected half-configured model.
    saveModelProfiles([...previous.filter(p=>p.id!==candidate.id),candidate]);
    try{
      if(copiedFrom && !input)await copyConfiguredKey(copiedFrom,candidate.id,remember.checked);
      else await configureKey(candidate.id,input,remember.checked);
    }
    catch(error){saveModelProfiles(previous);throw error;}
    localSet('reader.model.'+candidate.id,candidate.model);
    editing=candidate.id;copiedFrom='';activate(candidate.id);
    return candidate.id;
  }
  async function init(current){
    active=current;
    for(const kind of Object.keys(modelServices)){
      if(!hasKey(kind) || localGet('reader.profilesMigrated.'+kind)==='1')continue;
      const model=localGet('reader.model.'+kind) || modelServices[kind].model;
      const profile=normalizeProfile({id:'model-'+crypto.randomUUID(),name:modelServices[kind].name+' '+model,provider:kind,model,effort:kind==='codex'?localGet('reader.reasoning.codex.'+model) || '':''});
      await copyConfiguredKey(kind,profile.id);
      saveModelProfiles([...modelProfiles(),profile]);localSet('reader.profilesMigrated.'+kind,'1');
      if(current===kind)activate(profile.id);
    }
    render();
  }
  window.addEventListener('storage',event=>{
    if(!event.key?.endsWith(':reader.provider') && !event.key?.endsWith(':reader.modelProfiles'))return;
    const id=localGet('reader.provider');
    if(id && (modelProfile(id) || Object.hasOwn(modelServices,id))){active=id;onActivate(id);}
    render();
  });
  render();
  return {open,save,init};
}
