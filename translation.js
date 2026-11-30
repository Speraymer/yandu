import {translationPairs} from './alignment.js?v=2';

export async function translateBatch(segments,{request,onProgress,shouldStop=()=>false,onRepair=()=>{}}) {
  const saved=new Map();let committed=0,batch=segments;
  // At most three repair requests; transport and service errors are never retried here.
  for(let attempt=0;attempt<4 && !shouldStop();attempt++){
    if(attempt)onRepair();
    const result=await request(batch);
    const pairs=translationPairs(result.answer,batch);
    for(const [id,pair] of pairs)saved.set(id,pair);
    let end=committed;
    while(end<segments.length && saved.has(segments[end].id))end++;
    if(end>committed){
      const prefix=segments.slice(committed,end).map(s=>saved.get(s.id));
      await onProgress(prefix.map(p=>p.zh),prefix.map(p=>p.hint));
      committed=end;
    }
    if(committed===segments.length || shouldStop())return;
    const missing=segments.filter(s=>!saved.has(s.id));
    batch=pairs.size?missing:missing.slice(0,Math.max(1,Math.floor(batch.length/2)));
  }
  if(shouldStop())return;
  const error=Error('部分片段未能完成，已保留完成的译文。可稍后继续补译。');
  error.name='TranslationFormatError';throw error;
}
