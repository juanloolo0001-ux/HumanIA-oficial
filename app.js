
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

const sidebar = $('.sidebar');
const menuButton = $('#menuBtn');

const modalOverlay = $('#modalOverlay');
const modalTitle = $('#modalTitle');
const modalContent = $('#modalContent');
const modalClose = $('#modalClose');

let imageData = null;
let busy = false;
let currentChat = null;

const STORAGE_KEY = 'humania_chats_v1';

// CREAR Y GUARDAR CONVERSACIONES

function createChat() {
  return {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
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

function closeSidebar() {
  if (sidebar) {
    sidebar.classList.remove('open');
  }
}

function updateChat() {
  if (!currentChat) return;

  currentChat.updatedAt = Date.now();

  const firstUserMessage = currentChat.messages.find(
    m => m.role === 'user'
  );

  if (firstUserMessage) {
    currentChat.title =
      firstUserMessage.text.slice(0, 40) || 'Conversación';
  }

  const existingIndex = chats.findIndex(
    c => c.id === currentChat.id
  );

  if (existingIndex === -1) {
    chats.push(currentChat);
  } else {
    chats[existingIndex] = currentChat;
  }

  saveChats();
  renderHistory();
}

function startNewChat() {
  if (busy) return;

  currentChat = createChat();

  messages.replaceChildren();
  question.value = '';

  imageData = null;
  imageInput.value = '';
  previewWrap.classList.add('hidden');

  $('#intro').classList.remove('hidden');

  fitTextarea();
  question.focus();

  closeSidebar();
  renderHistory();
}

function openChat(id) {
  if (busy) return;

  const chat = chats.find(c => c.id === id);
  if (!chat) return;

  currentChat = chat;

  $('#intro').classList.add('hidden');

  renderMessages();

  question.value = '';
  fitTextarea();

  closeSidebar();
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

    openButton.addEventListener('click', () => {
      openChat(chat.id);
    });

    const deleteButton = document.createElement('button');

    deleteButton.textContent = '×';
    deleteButton.title = 'Eliminar conversación';
    deleteButton.setAttribute('aria-label', 'Eliminar conversación');
    deleteButton.style.width = '30px';
    deleteButton.style.flexShrink = '0';

    deleteButton.addEventListener('click', (e) => {
      e.stopPropagation();

      if (!confirm('¿Eliminar esta conversación?')) return;

      chats = chats.filter(c => c.id !== chat.id);

      if (currentChat && currentChat.id === chat.id) {
        currentChat = createChat();
        messages.replaceChildren();
        $('#intro').classList.remove('hidden');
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

// MENSAJES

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

      question.value = message.text.replace('\n📷 Imagen adjunta', '');

      currentChat.messages = currentChat.messages.slice(0, index);

      updateChat();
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

// CAMPO DE TEXTO

function fitTextarea() {
  question.style.height = 'auto';
  question.style.height =
    Math.min(question.scrollHeight, 160) + 'px';
}

question.addEventListener('input', fitTextarea);

document.querySelectorAll('[data-prompt]').forEach(btn => {
  btn.addEventListener('click', () => {
    question.value = btn.dataset.prompt;

    $('#intro').classList.add('hidden');

    question.focus();
    fitTextarea();
  });
});

$('#newChat').addEventListener('click', startNewChat);

// IMÁGENES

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

// ENVIAR PREGUNTAS A HUMANIA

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

  $('#intro').classList.add('hidden');

  const userText =
    text || 'Analiza la imagen adjunta y ayúdame a comprenderla.';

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

  const answerNode =
    messages.lastElementChild.querySelector('.message-content');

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

// LEER RESPUESTAS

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

// DICTADO POR MICRÓFONO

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

if (menuButton && sidebar) {
  menuButton.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebar.classList.toggle('open');
  });

  // Cerrar al tocar cualquier parte fuera del menú.
  document.addEventListener('click', (e) => {
    if (!sidebar.classList.contains('open')) return;

    if (
      !sidebar.contains(e.target) &&
      !menuButton.contains(e.target)
    ) {
      closeSidebar();
    }
  });
}

// VENTANAS DE CONFIGURACIÓN, AYUDA, CUENTA Y PREMIUM

function openModal(title, content) {
  if (!modalOverlay || !modalTitle || !modalContent) return;

  modalTitle.textContent = title;
  modalContent.innerHTML = content;

  modalOverlay.classList.remove('hidden');
}

function closeModal() {
  if (!modalOverlay) return;

  modalOverlay.classList.add('hidden');
}

if (modalClose) {
  modalClose.addEventListener('click', closeModal);
}

if (modalOverlay) {
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      closeModal();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    closeSidebar();
  }
});

// CONFIGURACIÓN

const settingsBtn = $('#settingsBtn');

if (settingsBtn) {
  settingsBtn.addEventListener('click', () => {
    openModal(
      'Configuración',
      `
        <div class="modal-section">
          <label for="settingsMode">Modo de ayuda</label>
          <select id="settingsMode">
            <option value="tarea">Ayuda con tareas</option>
            <option value="trabajo">Crear trabajo escolar</option>
            <option value="redaccion">Redacción natural</option>
            <option value="explicacion">Explicar paso a paso</option>
          </select>
        </div>

        <div class="modal-section">
          <label for="settingsLevel">Nivel escolar</label>
          <select id="settingsLevel">
            <option>Primaria</option>
            <option>Secundaria</option>
            <option>Preparatoria</option>
          </select>
        </div>

        <div class="modal-section">
          <label for="settingsTone">Estilo de respuesta</label>
          <select id="settingsTone">
            <option>Sencillo y natural</option>
            <option>Detallado</option>
            <option>Divertido</option>
            <option>Formal</option>
          </select>
        </div>

        <button id="saveSettings" class="send" type="button">
          Guardar cambios
        </button>
      `
    );

    $('#settingsMode').value = $('#mode').value;
    $('#settingsLevel').value = $('#level').value;
    $('#settingsTone').value = $('#tone').value;

    $('#saveSettings').addEventListener('click', () => {
      $('#mode').value = $('#settingsMode').value;
      $('#level').value = $('#settingsLevel').value;
      $('#tone').value = $('#settingsTone').value;

      closeModal();
      alert('¡Configuración guardada!');
    });
  });
}

// AYUDA

const helpBtn = $('#helpBtn');

if (helpBtn) {
  helpBtn.addEventListener('click', () => {
    openModal(
      'Centro de ayuda',
      `
        <div class="help-content">
          <h3>¿Cómo usar HumanIA?</h3>
          <p>Escribe tu pregunta en el cuadro de texto y presiona la flecha para enviarla.</p>

          <h3>¿Cómo adjuntar una imagen?</h3>
          <p>Presiona el botón + junto al cuadro de texto y selecciona una imagen.</p>

          <h3>¿Cómo usar el micrófono?</h3>
          <p>Presiona el icono del micrófono y dicta tu pregunta. Tu navegador debe permitir el acceso.</p>

          <h3>¿Cómo guardar mis conversaciones?</h3>
          <p>HumanIA guarda tu historial en el almacenamiento de este navegador. Si borras los datos del navegador, podrías perderlo.</p>

          <h3>¿HumanIA siempre tiene la razón?</h3>
          <p>No. Verifica la información importante con tus libros, maestros u otras fuentes confiables.</p>
        </div>
      `
    );
  });
}

// MI CUENTA

const accountBtn = $('#accountBtn');

if (accountBtn) {
  accountBtn.addEventListener('click', () => {
    openModal(
      'Mi cuenta',
      `
        <div class="account-content">
          <div class="account-avatar">H</div>

          <h3>Bienvenido a HumanIA</h3>

          <p>En el futuro podrás iniciar sesión para sincronizar tus conversaciones y preferencias.</p>

          <button id="googleLoginBtn" class="google-button" type="button">
            <span>G</span>
            Continuar con Google
          </button>

          <p class="account-note">
            El inicio de sesión con Google requiere una configuración de autenticación.
          </p>
        </div>
      `
    );

    $('#googleLoginBtn').addEventListener('click', () => {
      alert('El inicio de sesión con Google todavía necesita configurarse.');
    });
  });
}

// HUMANIA PREMIUM

const premiumBtn = $('#premiumBtn');

if (premiumBtn) {
  premiumBtn.addEventListener('click', () => {
    openModal(
      'HumanIA Premium',
      `
        <div class="premium-content">
          <div class="premium-price">$100 <small>MXN / mes</small></div>

          <p>Una experiencia de aprendizaje más completa.</p>

          <ul>
            <li>✦ Sin anuncios</li>
            <li>✦ Explicaciones más detalladas</li>
            <li>✦ Más preguntas disponibles</li>
            <li>✦ Más archivos, fotos y documentos</li>
            <li>✦ Nuevas funciones Premium</li>
          </ul>

          <button id="premiumSubscribeBtn" class="send" type="button">
            Próximamente
          </button>

          <p class="account-note">
            La suscripción todavía no está disponible.
          </p>
        </div>
      `
    );

    $('#premiumSubscribeBtn').addEventListener('click', () => {
      alert('¡HumanIA Premium estará disponible próximamente!');
    });
  });
}

// INICIALIZAR

if (chats.length > 0) {
  currentChat = [...chats].sort(
    (a, b) => b.updatedAt - a.updatedAt
  )[0];

  $('#intro').classList.add('hidden');

  renderMessages();

} else {
  currentChat = createChat();
}

renderHistory();
fitTextarea();
