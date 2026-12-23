const $ = (selector) => document.querySelector(selector);

const form = $("#composer");
const question = $("#question");
const messages = $("#messages");
const imageInput = $("#imageInput");
const preview = $("#preview");
const previewWrap = $("#previewWrap");
const removeImage = $("#removeImage");
const historyContainer = $("#chatHistory");
const sendButton = $("#send");
const micButton = $("#micBtn");
const sidebar = $("#sidebar");
const menuButton = $("#menuBtn");
const modalOverlay = $("#modalOverlay");
const modalTitle = $("#modalTitle");
const modalContent = $("#modalContent");
const modalClose = $("#modalClose");

// HUMANIA STUDY
const studyBtn = $("#studyBtn");
const studyView = $("#studyView");
const studyImage = $("#studyImage");
const studyPreview = $("#studyPreview");
const studyPreviewWrap = $("#studyPreviewWrap");
const studyRemoveImage = $("#studyRemoveImage");
const generateStudy = $("#generateStudy");
const studyStatus = $("#studyStatus");
const studyResults = $("#studyResults");

let attachedImage = null;
let studyAttachedImage = null;
let recognition = null;

const STORAGE_KEY = "humania_chats_v1";

let chats = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let currentChat = null;

// ==========================================
// CONEXIÓN CON SUPABASE AUTH
// ==========================================

let humaniaUser = null;

async function initializeHumanIAAuth() {
  const client = window.humaniaSupabase;

  if (!client) {
    console.error("HumanIA: Supabase no está disponible.");
    return;
  }

  const { data, error } = await client.auth.getSession();

  if (error) {
    console.error("Error al obtener la sesión:", error);
    return;
  }

  humaniaUser = data.session?.user || null;

  console.log(
    humaniaUser
      ? "HumanIA: usuario reconocido."
      : "HumanIA: no hay una sesión iniciada."
  );
}

window.addEventListener(
  "humania-auth-ready",
  initializeHumanIAAuth
);
window.addEventListener("humania-session-changed", (event) => {
  humaniaUser = event.detail.user;

  console.log(
    humaniaUser
      ? "HumanIA: sesión iniciada."
      : "HumanIA: sesión cerrada."
  );
});
// ==========================================
// CHAT HISTORY
// ==========================================

function saveChats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "Nuevo chat",
    messages: [],
    updatedAt: Date.now()
  };

  chats.unshift(chat);
  currentChat = chat;

  saveChats();
  renderHistory();
  renderMessages();

  return chat;
}

function renderHistory() {
  historyContainer.innerHTML = "";

  chats.forEach((chat) => {
    const item = document.createElement("div");
    item.className = "history-item";

    const title = document.createElement("button");
    title.type = "button";
    title.className = "history-chat";
    title.textContent = chat.title;

    title.addEventListener("click", () => {
      currentChat = chat;
      showChat();
      renderMessages();
      renderHistory();
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "history-delete";
    deleteButton.textContent = "×";
    deleteButton.title = "Eliminar chat";

    deleteButton.addEventListener("click", () => {
      chats = chats.filter((item) => item.id !== chat.id);

      if (currentChat?.id === chat.id) {
        currentChat = null;
      }

      saveChats();

      if (!currentChat) {
        createChat();
      } else {
        renderHistory();
        renderMessages();
      }
    });

    item.append(title, deleteButton);
    historyContainer.appendChild(item);
  });
}

// ==========================================
// RENDER MESSAGES + EDITING
// ==========================================

function renderMessages() {
  messages.innerHTML = "";

  if (!currentChat) return;

  currentChat.messages.forEach((message, index) => {
    const node = document.createElement("div");
    node.className = `message ${message.role}`;

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = message.content;

    node.appendChild(content);

    // Mantener presionado un mensaje del usuario para editarlo
    if (message.role === "user") {
      let pressTimer = null;
      let longPressTriggered = false;

      const startPress = () => {
        longPressTriggered = false;

        pressTimer = setTimeout(() => {
          longPressTriggered = true;
          editMessage(index);
        }, 650);
      };

      const cancelPress = () => {
        clearTimeout(pressTimer);
      };

      node.addEventListener("touchstart", startPress, {
        passive: true
      });

      node.addEventListener("touchend", cancelPress);
      node.addEventListener("touchmove", cancelPress);
      node.addEventListener("touchcancel", cancelPress);

      node.addEventListener("contextmenu", (event) => {
        event.preventDefault();

        if (!longPressTriggered) {
          editMessage(index);
        }
      });

      node.addEventListener("mousedown", (event) => {
        if (event.button === 0) {
          startPress();
        }
      });

      node.addEventListener("mouseup", cancelPress);
      node.addEventListener("mouseleave", cancelPress);
    }

    messages.appendChild(node);
  });

  messages.scrollTop = messages.scrollHeight;
}

function addMessage(role, content) {
  if (!currentChat) {
    createChat();
  }

  currentChat.messages.push({ role, content });
  currentChat.updatedAt = Date.now();

  if (currentChat.title === "Nuevo chat" && role === "user") {
    currentChat.title = content.slice(0, 35);
  }

  saveChats();
  renderHistory();
  renderMessages();
}

// ==========================================
// EDIT MESSAGE
// ==========================================

async function editMessage(index) {
  if (!currentChat || sendButton.disabled) return;

  const message = currentChat.messages[index];

  if (!message || message.role !== "user") return;

  const newText = prompt(
    "Edita tu mensaje:",
    message.content
  );

  if (newText === null) return;

  const editedText = newText.trim();

  if (!editedText) {
    alert("El mensaje no puede estar vacío.");
    return;
  }

  if (editedText === message.content) return;

  // Reemplaza el mensaje editado y elimina las respuestas posteriores
  currentChat.messages = currentChat.messages.slice(0, index + 1);
  currentChat.messages[index].content = editedText;
  currentChat.updatedAt = Date.now();

  saveChats();
  renderMessages();
  renderHistory();

  // Regenera la respuesta usando el contexto anterior
  await requestAssistant(editedText, null);
}

// ==========================================
// SHOW CHAT
// ==========================================

function showChat() {
  studyView.classList.add("hidden");

  $("#intro").classList.toggle(
    "hidden",
    currentChat && currentChat.messages.length > 0
  );

  messages.classList.remove("hidden");
  form.classList.remove("hidden");
}

function openStudy() {
  $("#intro").classList.add("hidden");
  messages.classList.add("hidden");
  form.classList.add("hidden");
  studyView.classList.remove("hidden");

  sidebar.classList.remove("open");
}

$("#newChat").addEventListener("click", () => {
  createChat();
  showChat();
  sidebar.classList.remove("open");
});

studyBtn.addEventListener("click", openStudy);

$("#studyBtn").addEventListener("click", () => {
  studyStatus.textContent = "";
});

// ==========================================
// CHAT API + CONTEXT MEMORY
// ==========================================

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const text = question.value.trim();

  if (!text && !attachedImage) return;

  const userText = text || "Analiza la imagen que adjunté.";

  const imageToSend = attachedImage;

addMessage("user", userText);

question.value = "";
sendButton.disabled = true;

clearAttachedImage();

await requestAssistant(userText, imageToSend);
});

async function requestAssistant(text, image = null) {
  if (!currentChat) {
    createChat();
  }

  sendButton.disabled = true;

  const loading = document.createElement("div");
  loading.className = "message assistant";
  loading.textContent = "HumanIA está pensando...";
  messages.appendChild(loading);

  messages.scrollTop = messages.scrollHeight;

  try {
    // Enviar los mensajes anteriores del chat actual
    const history = currentChat.messages.map((message) => ({
      role: message.role,
      content: message.content
    }));

    const response = await fetch("/api/ask", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question: text,
        history: history,
        image: image
      })
    });

    const data = await response.json();

    loading.remove();

    if (!response.ok) {
      addMessage("assistant", data.error || "Ocurrió un error.");
      return;
    }

    addMessage(
      "assistant",
      data.answer || "No recibí una respuesta."
    );

  } catch (error) {
    loading.remove();

    addMessage(
      "assistant",
      "No pude conectarme con el servidor. Comprueba tu conexión e inténtalo de nuevo."
    );

    console.error("Error al conectar con HumanIA:", error);

  } finally {
    sendButton.disabled = false;
    clearAttachedImage();
  }
}

// ==========================================
// CHAT IMAGE
// ==========================================

imageInput.addEventListener("change", () => {
  const file = imageInput.files[0];

  if (!file) return;

  if (file.size > 4 * 1024 * 1024) {
    alert("La imagen debe pesar menos de 4 MB.");
    imageInput.value = "";
    return;
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("Selecciona una imagen JPG, PNG o WEBP.");
    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    attachedImage = reader.result;
    preview.src = attachedImage;
    previewWrap.classList.remove("hidden");
  };

  reader.readAsDataURL(file);
});

function clearAttachedImage() {
  attachedImage = null;
  imageInput.value = "";
  preview.src = "";
  previewWrap.classList.add("hidden");
}

removeImage.addEventListener("click", clearAttachedImage);

// ==========================================
// HUMANIA STUDY IMAGE
// ==========================================

studyImage.addEventListener("change", () => {
  const file = studyImage.files[0];

  if (!file) return;

  if (file.size > 4 * 1024 * 1024) {
    studyStatus.textContent = "La imagen debe pesar menos de 4 MB.";
    studyImage.value = "";
    return;
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    studyStatus.textContent = "Selecciona una imagen JPG, PNG o WEBP.";
    studyImage.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    studyAttachedImage = reader.result;
    studyPreview.src = studyAttachedImage;
    studyPreviewWrap.classList.remove("hidden");
    studyStatus.textContent = "Apuntes listos para estudiar.";
  };

  reader.readAsDataURL(file);
});

studyRemoveImage.addEventListener("click", () => {
  studyAttachedImage = null;
  studyImage.value = "";
  studyPreview.src = "";
  studyPreviewWrap.classList.add("hidden");
  studyStatus.textContent = "";
});

// ==========================================
// GENERATE STUDY ACTIVITIES
// ==========================================

generateStudy.addEventListener("click", async () => {
  if (!studyAttachedImage) {
    studyStatus.textContent = "Primero selecciona una foto de tus apuntes.";
    return;
  }

  const selectedTypes = Array.from(
    document.querySelectorAll('input[name="studyType"]:checked')
  ).map((input) => input.value);

  if (selectedTypes.length === 0) {
    studyStatus.textContent = "Selecciona al menos una actividad.";
    return;
  }

  generateStudy.disabled = true;
  generateStudy.textContent = "✦ Creando actividades...";
  studyStatus.textContent = "HumanIA Study está analizando tus apuntes...";
  studyResults.classList.add("hidden");
  studyResults.innerHTML = "";

  try {
    const response = await fetch("/api/study/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        image: studyAttachedImage,
        activityTypes: selectedTypes
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "No se pudieron generar las actividades.");
    }

    renderStudyActivities(data.activities);

    studyStatus.textContent = "¡Tus actividades están listas!";
    studyResults.classList.remove("hidden");

  } catch (error) {
    studyStatus.textContent = error.message || "Ocurrió un error.";
  } finally {
    generateStudy.disabled = false;
    generateStudy.textContent = "✦ Generar actividades";
  }
});

// ==========================================
// RENDER STUDY RESULTS
// ==========================================

function createStudyElement(tag, text, className) {
  const element = document.createElement(tag);

  if (text !== undefined && text !== null) {
    element.textContent = text;
  }

  if (className) {
    element.className = className;
  }

  return element;
}

function renderStudyActivities(activities) {
  studyResults.innerHTML = "";

  if (!activities) {
    studyResults.textContent = "No se recibieron actividades.";
    return;
  }

  studyResults.appendChild(
    createStudyElement("h2", activities.title || "Actividades de estudio")
  );

  if (activities.summary) {
    studyResults.appendChild(
      createStudyElement("p", activities.summary, "study-summary")
    );
  }

  // EXAM
  if (activities.quiz?.length) {
    const section = createStudyElement("section", null, "study-result-card");
    section.appendChild(createStudyElement("h3", "📝 Examen"));

    activities.quiz.forEach((item, index) => {
      const questionCard = createStudyElement("div", null, "study-question");

      questionCard.appendChild(
        createStudyElement("h4", `${index + 1}. ${item.question}`)
      );

      const options = document.createElement("div");
      options.className = "study-answer-options";

      (item.options || []).forEach((option) => {
        const button = createStudyElement("button", option, "study-answer");
        button.type = "button";

        button.addEventListener("click", () => {
          const buttons = options.querySelectorAll("button");

          buttons.forEach((b) => {
            b.disabled = true;
          });

          const correct = option === item.correctAnswer;

          button.classList.add(correct ? "correct" : "incorrect");

          const feedback = createStudyElement(
            "p",
            correct
              ? `¡Correcto! ${item.explanation || ""}`
              : `La respuesta correcta es: ${item.correctAnswer}. ${item.explanation || ""}`,
            "study-feedback"
          );

          questionCard.appendChild(feedback);
        });

        options.appendChild(button);
      });

      questionCard.appendChild(options);
      section.appendChild(questionCard);
    });

    studyResults.appendChild(section);
  }

  // FLASHCARDS
  if (activities.flashcards?.length) {
    const section = createStudyElement("section", null, "study-result-card");
    section.appendChild(createStudyElement("h3", "🗂️ Tarjetas de memoria"));

    activities.flashcards.forEach((card) => {
      const flashcard = createStudyElement("button", card.front, "study-flashcard");
      flashcard.type = "button";

      let showingAnswer = false;

      flashcard.addEventListener("click", () => {
        showingAnswer = !showingAnswer;

        flashcard.textContent = showingAnswer
          ? card.back
          : card.front;
      });

      section.appendChild(flashcard);
    });

    studyResults.appendChild(section);
  }

  // TRUE OR FALSE
  if (activities.true_false?.length) {
    const section = createStudyElement("section", null, "study-result-card");
    section.appendChild(createStudyElement("h3", "✓ Verdadero o falso"));

    activities.true_false.forEach((item, index) => {
      const card = createStudyElement("div", null, "study-question");

      card.appendChild(
        createStudyElement("h4", `${index + 1}. ${item.statement}`)
      );

      const options = document.createElement("div");
      options.className = "study-answer-options";

      [true, false].forEach((value) => {
        const button = createStudyElement(
          "button",
          value ? "Verdadero" : "Falso",
          "study-answer"
        );

        button.type = "button";

        button.addEventListener("click", () => {
          options.querySelectorAll("button").forEach((b) => {
            b.disabled = true;
          });

          const correct = value === item.answer;

          button.classList.add(correct ? "correct" : "incorrect");

          card.appendChild(
            createStudyElement(
              "p",
              `${correct ? "¡Correcto!" : "Respuesta incorrecta."} ${
                item.explanation || ""
              }`,
              "study-feedback"
            )
          );
        });

        options.appendChild(button);
      });

      card.appendChild(options);
      section.appendChild(card);
    });

    studyResults.appendChild(section);
  }

  // FILL BLANK
  if (activities.fill_blank?.length) {
    const section = createStudyElement("section", null, "study-result-card");
    section.appendChild(createStudyElement("h3", "✏️ Completa los espacios"));

    activities.fill_blank.forEach((item, index) => {
      const card = createStudyElement("div", null, "study-question");

      card.appendChild(
        createStudyElement("h4", `${index + 1}. ${item.sentence}`)
      );

      const input = document.createElement("input");
      input.type = "text";
      input.className = "study-fill-input";
      input.placeholder = "Escribe tu respuesta";

      const check = createStudyElement("button", "Comprobar", "study-answer");
      check.type = "button";

      check.addEventListener("click", () => {
        const correct =
          input.value.trim().toLowerCase() ===
          String(item.answer).trim().toLowerCase();

        card.appendChild(
          createStudyElement(
            "p",
            correct
              ? "¡Correcto!"
              : `La respuesta es: ${item.answer}`,
            "study-feedback"
          )
        );

        check.disabled = true;
      });

      card.append(input, check);
      section.appendChild(card);
    });

    studyResults.appendChild(section);
  }

  // MATCHING
  if (activities.matching?.length) {
    const section = createStudyElement("section", null, "study-result-card");
    section.appendChild(createStudyElement("h3", "🔗 Relaciona conceptos"));

    activities.matching.forEach((group) => {
      (group.pairs || []).forEach((pair) => {
        const card = createStudyElement("div", null, "study-matching-item");

        card.appendChild(createStudyElement("strong", pair.left));
        card.appendChild(createStudyElement("p", pair.right));

        section.appendChild(card);
      });
    });

    studyResults.appendChild(section);
  }
}

// ==========================================
// SUGGESTION BUTTONS
// ==========================================

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    question.value = button.dataset.prompt;
    question.focus();
  });
});

// ==========================================
// VOICE DICTATION
// ==========================================

micButton.addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Tu navegador no admite dictado por voz.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "es-MX";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = (event) => {
    question.value += event.results[0][0].transcript;
  };

  recognition.onerror = () => {
    alert("No se pudo reconocer la voz.");
  };

  recognition.start();
});

// ==========================================
// SIDEBAR
// ==========================================

menuButton.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

document.addEventListener("click", (event) => {
  if (
    window.innerWidth <= 768 &&
    sidebar.classList.contains("open") &&
    !sidebar.contains(event.target) &&
    !menuButton.contains(event.target)
  ) {
    sidebar.classList.remove("open");
  }
});

// =============================
