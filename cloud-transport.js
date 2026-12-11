// Race reads after a short head start; never replay an uncertain write.
export function createCloudTransport(roots,{fetch:fetcher=globalThis.fetch,timeout=15000,hedgeDelay=1000}={}) {
  let preferred;
  async function request(root,path,options,signal) {
    const response=await fetcher(root+path,{...options,cache:'no-store',signal});
    const type=response.headers.get('Content-Type') || '';
    const value=response.ok && type.startsWith('application/octet-stream')
      ? await response.arrayBuffer()
      : type.includes('application/json') ? await response.json() : null;
    if(value===null)throw Error('云端返回了无法识别的响应（HTTP '+response.status+'）。');
    return {response,value};
  }
  function read(path,options) {
    const ordered=preferred ? [preferred,...roots.filter(root=>root!==preferred)] : roots;
    return new Promise((resolve,reject)=>{
      const controllers=[],timers=[],failures=[];
      let next=0,finished=0,settled=false;
      function cleanup(){timers.forEach(clearTimeout);controllers.forEach(controller=>controller.abort());}
      function start(){
        if(settled || next>=ordered.length)return;
        const root=ordered[next++],controller=new AbortController();
        controllers.push(controller);
        timers.push(setTimeout(()=>controller.abort(),timeout));
        if(next<ordered.length)timers.push(setTimeout(start,hedgeDelay));
        request(root,path,options,controller.signal).then(result=>{
          if(result.response.status>=500)throw Error(result.value.error || '云端服务暂不可用。');
          if(settled)return;
          settled=true;preferred=root;cleanup();resolve(result);
        }).catch(failure=>{
          if(settled)return;
          failures.push(failure);finished++;
          start();
          if(finished===ordered.length){settled=true;cleanup();reject(failures.at(-1));}
        });
      }
      start();
    });
  }
  return async (path,options={})=>{
    try {
      if(!options.method || options.method.toUpperCase()==='GET')return await read(path,options);
      if(!preferred)await read('/api/health',{});
      const root=preferred,controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),timeout);
      try {return await request(root,path,options,controller.signal);}
      catch(failure){if(preferred===root)preferred=undefined;throw failure;}
      finally {clearTimeout(timer);}
    } catch(cause) {
      throw Error('连接云端失败或超时。本机进度已保留，请稍后重试。',{cause});
    }
  };
}
