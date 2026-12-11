import {apiModels, testApiModel, codexModels, hasKey} from './model-api.js?v=21';
import {localGet,localSet} from './reader-storage.js';

export const effortNames={none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'很高',max:'最高',ultra:'极限（自动分派任务）'};
export function modelEfforts(catalog,model) {
  const item=catalog.find(item=>model==='default'?item.is_default:item.id===model);
  return {values:item?.supported_reasoning_efforts || [],defaultValue:item?.default_reasoning_effort || ''};
}

export function bindModelChoices(provider,connection=()=>({scope:provider.value}),getEffort=()=>undefined) {
  const el=id=>document.getElementById(id);
  const list=el('modelChoices'), key=el('key'), model=el('model');
  const load=el('loadModels'), test=el('testModel'), status=el('modelStatus');
  const subscription=el('codexModel'), effort=el('codexEffort'), refresh=el('loadCodexModels'), bridgeStatus=el('codexModelStatus');
  let catalog=[];
  let version=0;
  function renderEfforts() {
    const supported=modelEfforts(catalog,model.value);
    const saved=getEffort() ?? localGet('reader.reasoning.codex.'+model.value);
    effort.replaceChildren(...supported.values.map(value=>new Option((effortNames[value] || value)+(value===supported.defaultValue?'（模型默认）':''),value)));
    if(!supported.values.length)effort.add(new Option(saved ? (effortNames[saved] || saved)+'（已保存）' : '使用 Codex 默认设置',saved || ''));
    effort.value=supported.values.includes(saved)?saved:supported.defaultValue || saved || '';
    effort.disabled=!supported.values.length;
  }
  async function loadSubscription() {
    if(provider.value!=='codex')return;
    const request=++version;
    refresh.disabled=true;
    subscription.disabled=true;
    bridgeStatus.textContent='正在读取当前订阅的模型…';
    try {
      const items=await codexModels(key.value.trim(),connection().scope);
      if(request!==version)return;
      catalog=items;
      const current=model.value, defaultModel=catalog.find(item=>item.is_default);
      subscription.replaceChildren(new Option('Codex 默认'+(defaultModel?'（'+defaultModel.display_name+'）':''),'default'),
        ...catalog.map(item=>new Option(item.display_name,item.id)));
      if(current!=='default' && !catalog.some(item=>item.id===current))subscription.add(new Option('已保存：'+current+'（当前列表未列出）',current));
      subscription.value=current;
      subscription.disabled=false;
      renderEfforts();
      bridgeStatus.textContent='已读取 '+catalog.length+' 个模型。'+(defaultModel?'Codex 默认：'+defaultModel.display_name+'。':'');
    } catch(error) {
      if(request===version)bridgeStatus.textContent=error.message.includes('404')?'请更新本机桥接后，再读取订阅模型。':error.message;
    } finally {if(request===version){refresh.disabled=false;subscription.disabled=!catalog.length;}}
  }
  refresh.onclick=loadSubscription;
  subscription.onchange=()=>{
    model.value=subscription.value;
    model.dispatchEvent(new Event('input'));
    renderEfforts();
  };
  key.addEventListener('change',loadSubscription);
  function reset(event) {
    ++version;
    const bridge=provider.value==='codex';
    el('codexSettings').hidden=!bridge;
    el('modelLabel').hidden=bridge;
    model.disabled=bridge;
    refresh.disabled=false;
    catalog=[];
    subscription.replaceChildren(new Option(model.value==='default'?'Codex 默认':'已保存：'+model.value,model.value));
    subscription.disabled=true;
    renderEfforts();
    bridgeStatus.textContent='';
    key.parentElement.firstChild.textContent=bridge?'本机配对码':'API Key';
    const remember=el('rememberKey') || el('remember');
    remember.parentElement.lastChild.textContent=bridge?'在此浏览器记住配对码':'在此浏览器记住密钥';
    if(bridge)el('keyHelp').textContent='复制桥接安装程序提供的配对码。配对码仅用于访问本机服务。';
    el('tongjiSettings').hidden=bridge;
    list.replaceChildren(new Option('可直接填写上方实际模型 ID',''));
    list.disabled=true;
    load.disabled=false;
    test.disabled=false;
    status.textContent='';
    if(bridge && event?.type!=='input')queueMicrotask(()=>{
      if(el('settingDialog').open && (key.value.trim() || hasKey(connection().scope)))loadSubscription();
    });
  }
  async function run(action) {
    const request=++version;
    load.disabled=test.disabled=true;
    try { await action(()=>request===version); }
    catch(e) { if(request===version)status.textContent=e.message; }
    finally { if(request===version)load.disabled=test.disabled=false; }
  }
  load.onclick=()=>run(async current=>{
    status.textContent='正在读取此 API 的模型列表…';
    const ids=await apiModels(provider.value,key.value.trim(),connection());
    if(!current())return;
    list.replaceChildren(new Option('选择可用模型',''),...ids.map(id=>new Option(id,id)));
    list.value=ids.includes(model.value)?model.value:'';
    list.disabled=false;
    status.textContent='已读取 '+ids.length+' 个模型。';
  });
  list.onchange=()=>{
    if(list.value){
      model.value=list.value;
      model.dispatchEvent(new Event('input'));
    }
  };
  model.addEventListener('input',()=>{
    ++version;
    list.value=model.value;
    load.disabled=test.disabled=false;
    status.textContent='';
  });
  test.onclick=()=>run(async current=>{
    const id=model.value.trim();
    if(!id)throw Error('请先填写或选择模型。');
    status.textContent='正在测试纯文字问答…';
    const {answer}=await testApiModel(provider.value,id,key.value.trim(),connection());
    if(current())status.textContent='模型回复：'+answer;
  });
  key.addEventListener('input',reset);
  el('settingDialog').addEventListener('close',reset);
  return {reset,save(){
    if(provider.value!=='codex')return;
    if(catalog.length && model.value!=='default' && !catalog.some(item=>item.id===model.value))throw Error('请从当前订阅列表选择可用模型。');
    if(!localSet('reader.reasoning.codex.'+model.value,effort.value))throw Error('思考强度未保存，请检查浏览器存储空间。');
  }};
}
