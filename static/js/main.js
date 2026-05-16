let mode = 'chat';
let chatHistory = [];
let pdfLoaded = false;
let welcomeVisible = true;

function setMode(m) {
  mode = m;
  document.getElementById('btn-chat').classList.toggle('active', m === 'chat');
  document.getElementById('btn-rag').classList.toggle('active', m === 'rag');
  document.getElementById('pdf-section').style.display = m === 'rag' ? 'flex' : 'none';
  document.getElementById('user-input').placeholder = m === 'chat' ? 'Message SMART GPT' : 'Ask a question about the PDF';
}

function suggest(text) {
  document.getElementById('user-input').value = text;
  sendMessage();
}

function hideWelcome() {
  if (welcomeVisible) {
    const welcome = document.querySelector('.welcome');
    if (welcome) welcome.remove();
    welcomeVisible = false;
  }
}

async function sendMessage() {
  const input = document.getElementById('user-input');
  const text = input.value.trim();
  if (!text) return;

  if (mode === 'rag' && !pdfLoaded) {
    addBotMessage('Please upload a PDF first before asking questions in PDF Q&A mode.');
    return;
  }

  hideWelcome();
  addUserMessage(text);
  chatHistory.push({ role: 'user', content: text });
  input.value = '';
  input.style.height = 'auto';

  const typingId = showTyping();
  setBtn(true);

  try {
    const endpoint = mode === 'chat' ? '/api/chat' : '/api/rag-query';
    const body = mode === 'chat'
      ? { message: text, history: chatHistory.slice(-20) }
      : { query: text };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    removeTyping(typingId);

    if (data.status === 'success') {
      addBotMessage(data.response, data.sources || []);
      chatHistory.push({ role: 'assistant', content: data.response });
    } else {
      addBotMessage('Error: ' + (data.error || 'Something went wrong.'));
    }
  } catch {
    removeTyping(typingId);
    addBotMessage('Network error. Please check your connection and try again.');
  }

  setBtn(false);
}

function addUserMessage(text) {
  const container = document.getElementById('messages');
  const row = document.createElement('div');
  row.className = 'message-row user-row';
  row.innerHTML = `
    <div class="message-inner">
      <div class="msg-avatar user-avatar">U</div>
      <div class="msg-content">${escapeHtml(text)}</div>
    </div>`;
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
}

function addBotMessage(text, sources = []) {
  const container = document.getElementById('messages');
  const row = document.createElement('div');
  row.className = 'message-row bot-row';

  let sourcesHtml = '';
  if (sources.length > 0) {
    const chips = sources.slice(0, 3).map((s, i) =>
      `<span>Source ${i + 1}: ${s.substring(0, 50)}...</span>`
    ).join('');
    sourcesHtml = `<div class="sources-block"><p>From document:</p>${chips}</div>`;
  }

  row.innerHTML = `
    <div class="message-inner">
      <div class="msg-avatar bot-avatar">
        <svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#10a37f"/><path d="M13 27 L20 11 L27 27" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 22 H24.5" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>
      </div>
      <div class="msg-content">${formatText(text)}${sourcesHtml}</div>
    </div>`;
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
}

function escapeHtml(text) {
  return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
}

function formatText(text) {
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.*?)\*/g,'<em>$1</em>')
    .replace(/`(.*?)`/g,'<code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:13px">$1</code>')
    .replace(/\n/g,'<br>');
}

let typingCount = 0;
function showTyping() {
  const id = 'typing-' + (++typingCount);
  const container = document.getElementById('messages');
  const row = document.createElement('div');
  row.className = 'message-row bot-row';
  row.id = id;
  row.innerHTML = `
    <div class="message-inner">
      <div class="msg-avatar bot-avatar">
        <svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#10a37f"/><path d="M13 27 L20 11 L27 27" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 22 H24.5" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>
      </div>
      <div class="msg-content"><div class="typing-dots"><span></span><span></span><span></span></div></div>
    </div>`;
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function setBtn(disabled) {
  document.getElementById('send-btn').disabled = disabled;
}

async function uploadPDF() {
  const file = document.getElementById('pdf-input').files[0];
  if (!file) return;

  const status = document.getElementById('upload-status');
  const area = document.getElementById('upload-area');
  const labelText = document.getElementById('upload-label-text');

  status.textContent = 'Uploading...';
  labelText.textContent = file.name.length > 20 ? file.name.substring(0, 20) + '...' : file.name;

  const form = new FormData();
  form.append('file', file);

  try {
    const res = await fetch('/api/upload-pdf', { method: 'POST', body: form });
    const data = await res.json();
    if (data.status === 'success') {
      pdfLoaded = true;
      area.classList.add('loaded');
      status.textContent = 'Ready';
      hideWelcome();
      addBotMessage(file.name + ' has been uploaded and indexed. You can now ask questions about it.');
    } else {
      status.textContent = 'Failed: ' + (data.error || 'Unknown error');
    }
  } catch {
    status.textContent = 'Upload failed';
  }
}

async function clearChat() {
  chatHistory = [];
  pdfLoaded = false;
  welcomeVisible = false;

  const container = document.getElementById('messages');
  container.innerHTML = `
    <div class="welcome">
      <div class="welcome-logo">
        <svg width="48" height="48" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="20" fill="#10a37f"/>
          <path d="M13 27 L20 11 L27 27" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M15.5 22 H24.5" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      </div>
      <h1 class="welcome-title">How can I help you today?</h1>
      <div class="suggestions">
        <button class="suggestion-btn" onclick="suggest('Explain what machine learning is')">Explain what machine learning is</button>
        <button class="suggestion-btn" onclick="suggest('What is the difference between AI and ML?')">What is the difference between AI and ML?</button>
        <button class="suggestion-btn" onclick="suggest('How does a neural network work?')">How does a neural network work?</button>
        <button class="suggestion-btn" onclick="suggest('Write a summary of deep learning')">Write a summary of deep learning</button>
      </div>
    </div>`;
  welcomeVisible = true;

  document.getElementById('upload-status').textContent = '';
  document.getElementById('upload-label-text').textContent = 'Upload PDF';
  document.getElementById('upload-area').classList.remove('loaded');

  await fetch('/api/clear', { method: 'POST' });
}

function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 200) + 'px';
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('user-input').focus();
  document.getElementById('pdf-section').style.display = 'none';
});
