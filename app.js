const $ = (s) => document.querySelector(s);

const form = $('#composer');
const question = $('#question');
const messages = $('#messages');
const imageInput = $('#imageInput');
const previewWrap = $('#previewWrap');
const preview = $('#preview');

const historyContainer = $('#chatHistory');
const sendButton = $('#send');
const micButton = $('#micBtn');

let imageData = null;
let busy = false;
let currentChat = null;

const STORAGE_KEY = 'humania_chats_v1';

function createChat() {
  return {
    id: Date.now().toString(),
    title: 'Nueva conversación',
    messages: [],
    updatedAt: Date.now()
  };
}

function loadChats() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

let chats = loadChats();

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch {
    alert('No se pudo guardar el historial. El almacenamiento del navegador puede estar lleno.');
  }
}

function updateChat() {
  if (!currentChat) return;

  currentChat.updatedAt = Date.now();

  const firstUserMessage = currentChat.messages.find(m => m.role === 'user');

  if (firstUserMessage) {
    currentChat.title = firstUserMessage.text.slice(0, 40) || 'Conversación';
  }

  saveChats();
  renderHistory();
}

function startNewChat() {
  currentChat = createChat();

  messages.replaceChildren();
  question.value = '';

  imageData = null;
  imageInput.value = '';
  previewWrap.classList.add('hidden');

  fitTextarea();
  question.focus();
}

function openChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;

  currentChat = chat;
  renderMessages();
  question.value = '';
  fitTextarea();
}

function renderHistory() {
  if (!historyContainer) return;

  historyContainer.replaceChildren();

  const sortedChats = [...chats].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );

  sortedChats.forEach(chat => {
    const item = document.createElement('div');
    item.className = 'chat-item';

    const openButton = document.createElement('button');
    openButton.textContent = chat.title || 'Conversación';
    openButton.title = chat.title;
    openButton.style.flex = '1';
    openButton.style.minWidth = '0';
    openButton.style.overflow = 'hidden';
    openButton.style.textOverflow = 'ellipsis';
    openButton.style.whiteSpace = 'nowrap';

    openButton.addEventListener('click', () => openChat(chat.id));

    const deleteButton = document.createElement('button');
    deleteButton.textContent = '×';
    deleteButton.title = 'Eliminar conversación';
    deleteButton.style.width = '30px';
    deleteButton.style.flexShrink = '0';

    deleteButton.addEventListener('click', (e) => {
      e.stopPropagation();

      if (!confirm('¿Eliminar esta conversación?')) return;

      chats = chats.filter(c => c.id !== chat.id);

      if (currentChat && currentChat.id === chat.id) {
        currentChat = null;
        startNewChat();
      }

      saveChats();
      renderHistory();
    });

    item.style.display = 'flex';
    item.style.alignItems = 'center';
    item.style.gap = '5px';

    item.append(openButton, deleteButton);
    historyContainer.appendChild(item);
  });
}

function createMessageNode(message, index) {
  const node = document.createElement('div');
  node.className = `message ${message.role}`;

  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = message.role === 'user' ? 'Tú' : 'HumanIA';

  const content = document.createElement('div');
  content.className = 'message-content';
  content.textContent = message.text;

  node.append(label, content);

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.gap = '8px';
  actions.style.marginTop = '10px';

  if (message.role === 'user') {
    const editButton = document.createElement('button');
    editButton.textContent = '✎ Editar';
    editButton.className = 'side-button';

    editButton.addEventListener('click', () => {
      if (busy) return;

      question.value = message.text;

      currentChat.messages = currentChat.messages.slice(0, index);

      renderMessages();
      fitTextarea();
      question.focus();
    });

    actions.appendChild(editButton);
  }

  if (message.role === 'ai') {
    const speakButton = document.createElement('button');
    speakButton.textContent = '🔊 Leer respuesta';
    speakButton.className = 'side-button';

    speakButton.addEventListener('click', () => {
      speakText(message.text);
    });

    actions.appendChild(speakButton);
  }

  if (actions.children.length) {
    node.appendChild(actions);
  }

  return node;
}

function renderMessages() {
  messages.replaceChildren();

  if (!currentChat) return;

  currentChat.messages.forEach((message, index) => {
    messages.appendChild(createMessageNode(message, index));
  });

  messages.scrollTop = messages.scrollHeight;
}

function addMessage(text, role) {
  if (!currentChat) {
    currentChat = createChat();
  }

  const message = {
    text,
    role,
    createdAt: Date.now()
  };

  currentChat.messages.push(message);

  messages.appendChild(
    createMessageNode(message, currentChat.messages.length - 1)
  );

  messages.scrollTop = messages.scrollHeight;

  updateChat();

  return message;
}

function fitTextarea() {
  question.style.height = 'auto';
  question.style.height = Math.min(question.scrollHeight, 160) + 'px';
}

question.addEventListener('input', fitTextarea);

document.querySelectorAll('[data-prompt]').forEach(btn => {
  btn.addEventListener('click', () => {
    question.value = btn.dataset.prompt;
    question.focus();
    fitTextarea();
  });
});

$('#newChat').addEventListener('click', startNewChat);

imageInput.addEventListener('change', () => {
  const file = imageInput.files?.[0];

  if (!file) return;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    alert('Elige una imagen JPG, PNG o WEBP.');
    imageInput.value = '';
    return;
  }

  if (file.size > 4 * 1024 * 1024) {
    alert('La imagen debe pesar menos de 4 MB.');
    imageInput.value = '';
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    imageData = reader.result;
    preview.src = imageData;
    previewWrap.classList.remove('hidden');
  };

  reader.readAsDataURL(file);
});

$('#removeImage').addEventListener('click', () => {
  imageData = null;
  imageInput.value = '';
  previewWrap.classList.add('hidden');
});

// ENVIAR PREGUNTAS

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (busy) return;

  const text = question.value.trim();

  if (!text && !imageData) {
    alert('Escribe una pregunta o adjunta una imagen.');
    return;
  }

  busy = true;
  sendButton.disabled = true;

  const userText = text || 'Analiza la imagen adjunta y ayúdame a comprenderla.';

  addMessage(
    userText + (imageData ? '\n📷 Imagen adjunta' : ''),
    'user'
  );

  question.value = '';
  fitTextarea();

  const answerMessage = addMessage(
    'HumanIA está pensando…',
    'ai'
  );

  const answerNode = messages.lastElementChild.querySelector('.message-content');

  answerNode.textContent = 'HumanIA está pensando…';

  answerNode.parentElement.classList.add('loading');

  const payload = {
    question: text,
    mode: $('#mode').value,
    level: $('#level').value,
    tone: $('#tone').value,
    image: imageData
  };

  imageData = null;
  imageInput.value = '';
  previewWrap.classList.add('hidden');

  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Error ${response.status}`);
    }

    answerMessage.text = data.answer || 'No recibí una respuesta.';

    updateChat();
    renderMessages();

  } catch (err) {
    answerMessage.text =
      'No pude conectar con HumanIA. ' +
      (err.message || 'Revisa la configuración del servidor.');

    updateChat();
    renderMessages();

  } finally {
    busy = false;
    sendButton.disabled = false;
    question.focus();
  }
});

// LEER RESPUESTAS EN VOZ ALTA

function speakText(text) {
  if (!('speechSynthesis' in window)) {
    alert('Tu navegador no admite la lectura en voz alta.');
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = 'es-MX';
  utterance.rate = 0.95;
  utterance.pitch = 1;

  window.speechSynthesis.speak(utterance);
}

// MICRÓFONO

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (micButton) {
  if (SpeechRecognition) {
    const recognition = new SpeechRecognition();

    recognition.lang = 'es-MX';
    recognition.continuous = false;
    recognition.interimResults = false;

    micButton.addEventListener('click', () => {
      if (busy) return;

      try {
        recognition.start();
      } catch {
        alert('El micrófono ya está activo.');
      }
    });

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;

      question.value +=
        (question.value ? ' ' : '') + spokenText;

      fitTextarea();
      question.focus();
    };

    recognition.onerror = () => {
      alert('No se pudo utilizar el micrófono. Revisa sus permisos.');
    };

  } else {
    micButton.disabled = true;
    micButton.title = 'Tu navegador no admite dictado por voz';
  }
}

// MENÚ MÓVIL

const menuButton = $('#menuBtn');
const sidebar = $('.sidebar');

if (menuButton && sidebar) {
  menuButton.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });
}

// INICIALIZAR

if (chats.length > 0) {
  currentChat = [...chats].sort(
    (a, b) => b.updatedAt - a.updatedAt
  )[0];

  renderMessages();
} else {
  currentChat = createChat();
}

renderHistory();
fitTextarea();
