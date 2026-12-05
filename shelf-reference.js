const normalize = text => text.normalize('NFKC').toLowerCase().trim();
const stem = name => name.replace(/\.pdf$/i, '').trim();

export function mentionsPaper(question, name) {
  const title = stem(name.normalize('NFKC'));
  const aliases = [title];
  // Short method names such as PINGS and CUT3R, and shelf numbers such as 01.
  for (const token of title.split(/[^A-Za-z0-9]+/)) {
    if (/^\d{2}$/.test(token) || (/[A-Z]/.test(token) && /^(?:[A-Z0-9]{3,}|[A-Za-z]*[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*)$/.test(token))) {
      if (!/^(PDF|THE|AND|FOR|WITH|FROM|IEEE|CVPR|ICCV)$/i.test(token)) aliases.push(token);
    }
  }
  const query = normalize(question);
  return aliases.filter(Boolean).some(alias => {
    const escaped = normalize(alias).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const left = /^\d+$/.test(alias) ? '[a-z0-9.]' : '[a-z0-9]';
    return new RegExp('(?<!'+left+')'+escaped+'(?![a-z0-9])','u').test(query);
  });
}

// Give each page space, including the last one. Mark omissions in the model input.
export function excerpts(texts, budget) {
  const limit = Math.max(0, Math.floor(budget / Math.max(1,texts.length)));
  return texts.map(text => text.length <= limit ? text : text.slice(0,limit)+'〔节选〕');
}

export function shelfEvidence(name, pages, turns, budget) {
  const history = [...turns].sort((a,b)=>b.time-a.time);
  const questions = history.map(t=>'问：'+t.question+(t.answer?'\n当时的回答：'+t.answer:''));
  const pageText = excerpts(pages, budget*(questions.length ? .72 : 1))
    .map((text,i)=>'第'+(i+1)+'页 '+text).join('\n');
  return '【书架论文 '+name+'】\n'+(pages.length?'原文\n'+pageText:'原文见当前论文材料。')+'\n这篇论文已读取的历史问答\n'+
    (excerpts(questions,budget*.28).join('\n') || '无记录');
}
