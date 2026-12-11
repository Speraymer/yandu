import {readingData} from './reading-pack.js?v=7';
import {translationPriority} from './translation-structure.js?v=3';

export function normalizeRecord(paper,value,pages=100000){
  const page=value.kind==='page';
  if(!page && value.kind!=='turn')throw Error('无效记录类型');
  const data=readingData({id:paper,name:'-',pages,page:1,position:0,bilingual:false,notes:'',
    translations:page?[value.data]:[],turns:page?[]:[value.data]});
  const record=page?data.translations[0]:data.turns[0];
  if(!page && record.id.length>256)throw Error('问答编号过长');
  return {key:page?'p:'+record.page:'t:'+record.id,
    priority:page?translationPriority(record):record.answer?2:record.error?1:0,
    value:{kind:value.kind,data:record}};
}
