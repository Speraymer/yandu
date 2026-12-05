export function takePairingLink(href=location.href, browserHistory=history) {
  const url=new URL(href);
  if(!url.hash.startsWith('#codex-pair='))return '';
  const token=new URLSearchParams(url.hash.slice(1)).get('codex-pair') || '';
  browserHistory.replaceState(browserHistory.state,'',url.pathname+url.search);
  return /^[A-Za-z0-9_-]{32,128}$/.test(token)?token:'';
}
