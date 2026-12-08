export function visibleAnswer(text){
  const marker='<figure3d>',at=text.indexOf(marker);
  if(at>=0)return {text:text.slice(0,at).trimEnd(),phase:'figure'};
  for(let n=1;n<marker.length;n++)if(text.endsWith(marker.slice(0,n)))return {text:text.slice(0,-n),phase:'answer'};
  return {text,phase:'answer'};
}
export async function readCompletionStream(response,onProgress=()=>{}){
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let buffer='',answer='',usage,finished=false;
  const event=raw=>{
    const data=raw.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
    if(!data)return;
    if(data==='[DONE]'){finished=true;return;}
    const value=JSON.parse(data);
    if(value.error)throw Error(value.error.message||'模型流式响应失败。');
    if(value.usage)usage=value.usage;
    const choice=value.choices?.[0];
    if(choice?.finish_reason==='length')throw Error('回答达到模型输出长度上限，未保存不完整回答。请缩小问题范围。');
    if(choice?.finish_reason)finished=true;
    if(typeof choice?.delta?.content==='string'){
      answer+=choice.delta.content;onProgress(visibleAnswer(answer));
    }else if(choice?.delta?.reasoning_content)onProgress({text:'',phase:'thinking'});
  };
  try{
    while(true){
      const {value,done}=await reader.read();buffer=(buffer+decoder.decode(value,{stream:!done})).replace(/\r\n/g,'\n');
      let end;while((end=buffer.indexOf('\n\n'))>=0){event(buffer.slice(0,end));buffer=buffer.slice(end+2);}
      if(done){if(buffer.trim())event(buffer);break;}
    }
    if(!finished)throw Error('回答连接中断，未保存不完整回答。');
    if(!answer.trim())throw Error('模型未返回正文。');
    return {answer,usage};
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
