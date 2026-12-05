const origin = 'http://127.0.0.1:18771';

function bridgeRequest(payload, token, operation) {
  return new Promise((resolve, reject)=>{
    const frame=document.createElement('iframe'), id=crypto.randomUUID();
    frame.hidden=true;
    frame.title='研读本机订阅连接';
    const finish=(error,value)=>{
      clearTimeout(timer);
      window.removeEventListener('message',receive);
      frame.remove();
      error ? reject(error) : resolve(value);
    };
    const receive=event=>{
      if(event.origin!==origin || event.source!==frame.contentWindow ||
        event.data?.type!=='yandu-codex-response' || event.data.id!==id)return;
      const {status,body}=event.data;
      if(status!==200)return finish(Error(body?.error?.message || '本机桥接返回 '+status+'。'));
      finish(null,body);
    };
    const timer=setTimeout(()=>finish(Error('本机桥接响应超时，请检查后台服务和网络。')),operation==='models'?45000:150000);
    window.addEventListener('message',receive);
    frame.onload=()=>frame.contentWindow.postMessage({type:'yandu-codex-request',id,payload,token,operation},origin);
    frame.src=origin+'/client';
    document.body.append(frame);
  });
}

export const bridgeModels = token => bridgeRequest({},token,'models');
export async function bridgeCompletion(payload,token) {
  const body=await bridgeRequest(payload,token,'completion');
  const answer=body?.choices?.[0]?.message?.content;
  if(typeof answer!=='string' || !answer.trim())throw Error('模型未返回正文。');
  return {answer};
}
