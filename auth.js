(() => {


const SUPABASE_URL = "https://njjfufhjmbhpvxdumwvn.supabase.co";

const SUPABASE_KEY = "sb_publishable_f99Rwz5pqKBVyxLPJAJw8g_gWrJmDZ0";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

  window.humaniaSupabase = supabaseClient;
  window.dispatchEvent(new Event("humania-auth-ready"));
const accountBtn = document.getElementById("accountBtn");
const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalContent = document.getElementById("modalContent");
// CERRAR VENTANA DE CUENTA
const modalClose = document.getElementById("modalClose");

function closeAuthModal() {
  modalOverlay.classList.add("hidden");
}

modalClose.addEventListener("click", closeAuthModal);

// Cerrar al pulsar fuera de la ventana
modalOverlay.addEventListener("click", (event) => {
  if (event.target === modalOverlay) {
    closeAuthModal();
  }
});

// Cerrar con la tecla Escape
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeAuthModal();
  }
});
function showAuth(mode = "login") {
  modalOverlay.classList.remove("hidden");

  modalTitle.textContent =
    mode === "register" ? "Crear cuenta" : "Iniciar sesión";

  modalContent.innerHTML = `
    <div class="auth-box">
      <p class="auth-description">
        Accede a tu espacio personal de HumanIA.
      </p>

      <button id="googleLogin" class="auth-google" type="button">
        Continuar con Google
      </button>

      <div class="auth-divider">o con tu correo electrónico</div>

      <form id="authForm">
        <label for="authEmail">Correo electrónico</label>
        <input id="authEmail" type="email"
          placeholder="Tu correo electrónico" required>

        <label for="authPassword">Contraseña</label>
        <input id="authPassword" type="password"
          placeholder="Tu contraseña" minlength="8" required>

        <button class="auth-submit" type="submit">
          ${mode === "register" ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </form>

      <p id="authStatus" class="auth-status"></p>

      <button id="authSwitch" class="auth-switch" type="button">
        ${mode === "register"
          ? "¿Ya tienes cuenta? Inicia sesión"
          : "¿No tienes cuenta? Regístrate"}
      </button>
    </div>
  `;

  document.getElementById("authSwitch").onclick = () => {
    showAuth(mode === "register" ? "login" : "register");
  };

  document.getElementById("googleLogin").onclick =
    async () => {
      const { error } =
        await supabaseClient.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.location.origin
          }
        });

      if (error) showStatus(error.message);
    };

  document.getElementById("authForm").onsubmit =
    async (event) => {
      event.preventDefault();

      const email =
        document.getElementById("authEmail").value.trim();

      const password =
        document.getElementById("authPassword").value;

      const button =
        document.querySelector(".auth-submit");

      button.disabled = true;
      button.textContent = "Procesando...";

      try {
        if (mode === "register") {
          const { data, error } =
            await supabaseClient.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: window.location.origin
              }
            });

          if (error) throw error;

          if (data.session) {
            showAccount(data.user);
          } else {
            showStatus(
              "Cuenta creada. Revisa tu correo para confirmar el registro."
            );
          }
        } else {
          const { data, error } =
            await supabaseClient.auth.signInWithPassword({
              email,
              password
            });

          if (error) throw error;

          showAccount(data.user);
        }
      } catch (error) {
        showStatus(error.message);
      } finally {
        if (document.body.contains(button)) {
          button.disabled = false;
          button.textContent =
            mode === "register" ? "Crear cuenta" : "Iniciar sesión";
        }
      }
    };
}

function showStatus(message) {
  const status = document.getElementById("authStatus");
  if (status) status.textContent = message;
}

function showAccount(user) {
  modalTitle.textContent = "Mi cuenta";

  modalContent.innerHTML = `
    <div class="auth-box">
      <div class="auth-user-icon">✓</div>
      <h3>¡Bienvenido a HumanIA!</h3>
      <p id="authUserEmail" class="auth-description"></p>
      <button id="logoutBtn" class="auth-submit" type="button">
        Cerrar sesión
      </button>
    </div>
  `;

  document.getElementById("authUserEmail").textContent =
    user.email || "";

  document.getElementById("logoutBtn").onclick =
    async () => {
      const { error } = await supabaseClient.auth.signOut();

      if (error) {
        showStatus(error.message);
        return;
      }

      showAuth("login");
    };
}

accountBtn.addEventListener("click", async () => {
  const { data } = await supabaseClient.auth.getUser();

  if (data.user) {
    showAccount(data.user);
  } else {
    showAuth("login");
  }
});

supabaseClient.auth.onAuthStateChange((_event, session) => {
  window.dispatchEvent(
    new CustomEvent("humania-session-changed", {
      detail: {
        user: session?.user || null
      }
    })
  );

  if (session?.user && !modalOverlay.classList.contains("hidden")) {
    showAccount(session.user);
  }
});
