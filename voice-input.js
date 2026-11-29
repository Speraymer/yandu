const messages = {
  'not-allowed': '麦克风未获许可，请在浏览器中允许后重试。',
  'service-not-allowed': '浏览器未允许语音识别服务。',
  'audio-capture': '找不到可用的麦克风，请检查设备。',
  'no-speech': '没有听到语音，请再试一次。',
  network: '语音识别服务暂不可用，请检查网络。',
  'language-not-supported': '浏览器不支持中文语音识别。'
};

export function addVoiceInput(input, send) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'voice-button';
  button.innerHTML = '<img src="./icons/mic.svg" alt="">';
  button.setAttribute('aria-label', '开始语音输入');
  button.title = '语音输入可能由浏览器的在线语音服务处理';
  send.before(button);

  const status = document.createElement('small');
  status.className = 'voice-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  if (send.parentElement.classList.contains('float-form')) send.parentElement.append(status);
  else send.parentElement.after(status);

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    button.title = '当前浏览器不支持语音输入';
    button.addEventListener('click', () => {
      status.textContent = input.disabled ? '请先打开一篇论文。' : '当前浏览器不支持网页语音识别，可以使用系统键盘的麦克风。';
      status.hidden = false;
    });
    return {stop() {}};
  }

  let recognition = null;
  let recognized = false;
  let failed = false;
  let discard = false;
  const show = message => { status.textContent = message; status.hidden = !message; };
  const reset = () => {
    recognition = null;
    button.disabled = false;
    button.setAttribute('aria-label', '开始语音输入');
    button.removeAttribute('aria-pressed');
    button.title = '语音输入可能由浏览器的在线语音服务处理';
  };
  const stop = () => {
    if (recognition) { discard = true; recognition.abort(); }
  };

  button.addEventListener('click', () => {
    if (recognition) {
      button.disabled = true;
      show('正在结束语音输入…');
      recognition.stop();
      return;
    }
    if (input.disabled) { show('请先打开一篇论文。'); return; }
    const session = new SpeechRecognition();
    recognition = session;
    recognized = false;
    failed = false;
    discard = false;
    session.lang = 'zh-CN';
    session.continuous = true;
    session.interimResults = true;
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', '停止语音输入');
    button.title = '停止语音输入';
    show('正在请求麦克风权限…');
    session.onstart = () => show('正在听，请说出问题；再次点击麦克风可结束。');
    session.onresult = event => {
      if (discard) return;
      let final = '', interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) final += result[0].transcript;
        else interim += result[0].transcript;
      }
      if (final.trim()) {
        const from = input.selectionStart ?? input.value.length;
        const to = input.selectionEnd ?? from;
        const prefix = from && !/\s/.test(input.value[from - 1]) ? ' ' : '';
        const available = input.maxLength > 0 ? Math.max(0, input.maxLength - input.value.length + to - from) : Infinity;
        const words = (prefix + final.trim()).slice(0, available);
        if (words) {
          input.setRangeText(words, from, to, 'end');
          input.dispatchEvent(new Event('input', {bubbles: true}));
          recognized = true;
        }
      }
      show(interim ? '识别中：' + interim.slice(-80) : '已写入问题框，可以继续说。');
    };
    session.onerror = event => {
      if (event.error === 'aborted') return;
      failed = true;
      show(messages[event.error] || '语音识别失败，请重试。');
    };
    session.onend = () => {
      if (recognition !== session) return;
      reset();
      if (discard) show('');
      else if (!failed) show(recognized ? '语音已写入问题框，请检查后发送。' : '语音输入已结束。');
    };
    try { session.start(); }
    catch {
      failed = true;
      reset();
      show('无法启动语音输入，请重试。');
    }
  });
  input.form?.addEventListener('submit', stop);
  return {stop};
}
