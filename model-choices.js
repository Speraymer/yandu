import {tongjiModels, testTongjiModel} from './model-api.js?v=17';

export function bindModelChoices(provider) {
  const el=id=>document.getElementById(id);
  const list=el('modelChoices'), key=el('key'), model=el('model');
  const load=el('loadModels'), test=el('testModel'), status=el('modelStatus');
  let version=0;
  function reset() {
    ++version;
    const bridge=provider.value==='codex';
    el('codexSettings').hidden=!bridge;
    key.parentElement.firstChild.textContent=bridge?'本机配对码':'API Key';
    const remember=el('rememberKey') || el('remember');
    remember.parentElement.lastChild.textContent=bridge?'在此浏览器记住配对码':'在此浏览器记住密钥';
    if(bridge)el('keyHelp').textContent='复制桥接安装程序提供的配对码。配对码仅用于访问本机服务。';
    el('tongjiSettings').hidden=provider.value!=='tongji';
    list.replaceChildren(new Option('可直接填写上方模型名称',''));
    list.disabled=true;
    load.disabled=false;
    test.disabled=false;
    status.textContent='';
  }
  async function run(action) {
    const request=++version;
    load.disabled=test.disabled=true;
    try { await action(()=>request===version); }
    catch(e) { if(request===version)status.textContent=e.message; }
    finally { if(request===version)load.disabled=test.disabled=false; }
  }
  load.onclick=()=>run(async current=>{
    status.textContent='正在读取同济模型列表…';
    const ids=await tongjiModels(key.value.trim());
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
    const {answer}=await testTongjiModel(id,key.value.trim());
    if(current())status.textContent='模型回复：'+answer;
  });
  key.addEventListener('input',reset);
  el('settingDialog').addEventListener('close',reset);
  return reset;
}
