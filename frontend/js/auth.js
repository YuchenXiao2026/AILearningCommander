import { apiRequest, sendFormRequest, sendJsonRequest } from "./api.js";
import { t } from "./i18n.js";
import { screens, showScreen } from "./screens.js";
import { clearState, getLoggedInUser, setLoggedInUser } from "./state.js";

const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const changePasswordForm = document.querySelector("#change-password-form");
const loginMessage = document.querySelector("#login-message");
const registerMessage = document.querySelector("#register-message");
const changePasswordMessage = document.querySelector("#change-password-message");
const currentUser = document.querySelector("#current-user");
const teacherClassesButton = document.querySelector("#class-overview-button");
const studentClassesButton = document.querySelector("#student-classes-button");
const adminPanelButton = document.querySelector("#admin-panel-button");
const logoutButton = document.querySelector("#logout-button");
const forgotPasswordButton = document.querySelector("#forgot-password-button");
const changePasswordButton = document.querySelector("#change-password-button");
const backToLoginFromPasswordButton = document.querySelector("#back-to-login-from-password-button");
const loginPasswordInput = document.querySelector("#login-password");
const toggleLoginPasswordButton = document.querySelector("#toggle-login-password-button");
const authCharacterButton = document.querySelector("#auth-character-button");
const authCharacterDialog = document.querySelector("#auth-character-dialog");
const BROWSER_SESSION_KEY = "aiCommanderLoggedInThisBrowserSession";

const messages = {
  accountActivated: "账号已创建并激活，现在可以登录。",
  accountPending: "账号已创建，需要管理员激活后才能登录。",
  duplicateUsername: "这个用户名已被使用，请换一个。",
  forgotPassword: "如果忘记旧密码，请联系管理员重置。",
  invalidLogin: "用户名或密码不正确。",
  passwordChanged: "密码已修改，请用新密码登录。",
  passwordMismatch: "两次输入的新密码不一致。"
};

function setRoleButtons(user) {
  teacherClassesButton.classList.toggle("hidden", user?.role !== "teacher");
  studentClassesButton.classList.toggle("hidden", user?.role !== "student");
  adminPanelButton.classList.toggle("hidden", user?.role !== "admin");
  logoutButton.classList.toggle("hidden", !user);
}

function markBrowserSessionActive() {
  sessionStorage.setItem(BROWSER_SESSION_KEY, "true");
}

function clearBrowserSession() {
  sessionStorage.removeItem(BROWSER_SESSION_KEY);
}

function hasActiveBrowserSession() {
  return sessionStorage.getItem(BROWSER_SESSION_KEY) === "true";
}

function notifyUserChanged(user) {
  document.dispatchEvent(new CustomEvent("ai:user-changed", { detail: { user } }));
}

function renderCurrentUser(user = getLoggedInUser()) {
  currentUser.textContent = user
    ? t("questMap.user.signedInAs", { name: user.real_name })
    : "";
}

function applyLoggedInUser(user) {
  markBrowserSessionActive();
  setLoggedInUser(user);
  renderCurrentUser(user);
  setRoleButtons(user);
  notifyUserChanged(user);
  showScreen(screens.questMap);
}

function showLoginForm() {
  changePasswordForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
}

function showChangePasswordForm() {
  loginMessage.textContent = "";
  changePasswordMessage.textContent = "";
  changePasswordForm.elements.username.value = loginForm.elements.username.value;
  loginForm.classList.add("hidden");
  changePasswordForm.classList.remove("hidden");
}

function clearLocalAuthState() {
  clearState();
  clearBrowserSession();
  currentUser.textContent = "";
  setRoleButtons(null);
  notifyUserChanged(null);
}

function initAuthCharacter() {
  if (!authCharacterButton || !authCharacterDialog) return;

  let dragState = null;
  let suppressNextClick = false;

  function setDialogOpen(open) {
    if (open) {
      positionDialog();
    }
    authCharacterDialog.classList.toggle("hidden", !open);
    authCharacterButton.setAttribute("aria-expanded", String(open));
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function positionDialog() {
    const stage = authCharacterButton.closest(".aiw-auth__stage");
    if (!stage) return;

    const stageRect = stage.getBoundingClientRect();
    const authRect = authCharacterButton.closest(".aiw-auth")?.getBoundingClientRect() || stageRect;
    const buttonRect = authCharacterButton.getBoundingClientRect();
    const dialogRect = authCharacterDialog.getBoundingClientRect();
    const dialogWidth = dialogRect.width || 360;
    const dialogHeight = dialogRect.height || 240;
    const leftCandidate = buttonRect.left - stageRect.left + buttonRect.width * 0.72;
    const topCandidate = buttonRect.top - stageRect.top - dialogHeight * 0.42;

    authCharacterDialog.style.left = `${clamp(
      leftCandidate,
      authRect.left - stageRect.left + 18,
      authRect.right - stageRect.left - dialogWidth - 18
    )}px`;
    authCharacterDialog.style.top = `${clamp(
      topCandidate,
      authRect.top - stageRect.top + 18,
      authRect.bottom - stageRect.top - dialogHeight - 18
    )}px`;
    authCharacterDialog.style.right = "auto";
    authCharacterDialog.style.bottom = "auto";
  }

  authCharacterButton.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;

    const stage = authCharacterButton.closest(".aiw-auth__stage");
    if (!stage) return;

    const authRect = stage.closest(".aiw-auth")?.getBoundingClientRect() || stage.getBoundingClientRect();
    const buttonRect = authCharacterButton.getBoundingClientRect();

    dragState = {
      authRect,
      offsetX: event.clientX - buttonRect.left,
      offsetY: event.clientY - buttonRect.top,
      startX: event.clientX,
      startY: event.clientY,
      stage
    };

    authCharacterButton.classList.add("is-dragging");
    authCharacterButton.setPointerCapture(event.pointerId);
  });

  authCharacterButton.addEventListener("pointermove", (event) => {
    if (!dragState) return;

    const moved = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
    if (moved > 4) {
      suppressNextClick = true;
    }

    const stageRect = dragState.stage.getBoundingClientRect();
    const authRect = dragState.stage.closest(".aiw-auth")?.getBoundingClientRect() || dragState.authRect;
    const buttonRect = authCharacterButton.getBoundingClientRect();
    const left = event.clientX - stageRect.left - dragState.offsetX;
    const top = event.clientY - stageRect.top - dragState.offsetY;
    const minLeft = authRect.left - stageRect.left + 8;
    const minTop = authRect.top - stageRect.top + 8;
    const maxLeft = authRect.right - stageRect.left - buttonRect.width - 8;
    const maxTop = authRect.bottom - stageRect.top - buttonRect.height - 8;

    authCharacterButton.style.left = `${clamp(left, minLeft, maxLeft)}px`;
    authCharacterButton.style.top = `${clamp(top, minTop, maxTop)}px`;
    authCharacterButton.style.right = "auto";
    authCharacterButton.style.bottom = "auto";

    if (!authCharacterDialog.classList.contains("hidden")) {
      positionDialog();
    }
  });

  function endDrag(event) {
    if (!dragState) return;
    dragState = null;
    authCharacterButton.classList.remove("is-dragging");
    if (authCharacterButton.hasPointerCapture(event.pointerId)) {
      authCharacterButton.releasePointerCapture(event.pointerId);
    }
  }

  authCharacterButton.addEventListener("pointerup", endDrag);
  authCharacterButton.addEventListener("pointercancel", endDrag);

  authCharacterButton.addEventListener("click", () => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }

    setDialogOpen(authCharacterDialog.classList.contains("hidden"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setDialogOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (!authCharacterDialog.classList.contains("hidden")) {
      positionDialog();
    }
  });
}

export function initAuth() {
  initAuthCharacter();

  document.addEventListener("ai:locale-changed", () => {
    renderCurrentUser();
  });

  document.querySelector("#show-register-button").addEventListener("click", () => {
    loginMessage.textContent = "";
    showScreen(screens.register);
  });

  document.querySelector("#show-login-button").addEventListener("click", () => {
    registerMessage.textContent = "";
    showScreen(screens.auth);
  });

  forgotPasswordButton.addEventListener("click", () => {
    loginMessage.textContent = messages.forgotPassword;
  });

  changePasswordButton.addEventListener("click", () => {
    showChangePasswordForm();
  });

  backToLoginFromPasswordButton.addEventListener("click", () => {
    changePasswordForm.reset();
    changePasswordMessage.textContent = "";
    showLoginForm();
  });

  toggleLoginPasswordButton.addEventListener("click", () => {
    const shouldShow = loginPasswordInput.type === "password";
    loginPasswordInput.type = shouldShow ? "text" : "password";
    toggleLoginPasswordButton.textContent = shouldShow ? "🙈" : "👁";
    toggleLoginPasswordButton.setAttribute("aria-pressed", String(shouldShow));
    toggleLoginPasswordButton.setAttribute("aria-label", shouldShow ? "隐藏密码" : "显示密码");
    loginPasswordInput.focus();
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    registerMessage.textContent = "";

    try {
      const result = await sendFormRequest("/api/users", registerForm);
      loginForm.elements.username.value = result.data.user.username;
      registerForm.reset();
      loginMessage.textContent = result.data.user.is_active
        ? messages.accountActivated
        : messages.accountPending;
      showScreen(screens.auth);
    } catch (error) {
      registerMessage.textContent =
        error.status === 409 ? messages.duplicateUsername : error.message;
    }
  });

  changePasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    changePasswordMessage.textContent = "";

    const values = Object.fromEntries(new FormData(changePasswordForm));
    if (values.new_password !== values.confirm_password) {
      changePasswordMessage.textContent = messages.passwordMismatch;
      return;
    }

    try {
      await sendJsonRequest("/api/change-password", values);
      loginForm.elements.username.value = values.username;
      loginForm.elements.password.value = "";
      changePasswordForm.reset();
      showLoginForm();
      loginMessage.textContent = messages.passwordChanged;
    } catch (error) {
      changePasswordMessage.textContent = error.message;
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.textContent = "";

    try {
      const result = await sendFormRequest("/api/login", loginForm);
      applyLoggedInUser(result.data.user);
    } catch (error) {
      loginMessage.textContent =
        error.status === 401 ? messages.invalidLogin : error.message;
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      await sendJsonRequest("/api/logout", {});
    } catch {
      // Local state still needs to be cleared if the session is already gone.
    }

    clearLocalAuthState();
    loginForm.reset();
    showLoginForm();
    showScreen(screens.auth);
  });
}

export async function restoreSession() {
  if (!hasActiveBrowserSession()) {
    try {
      await sendJsonRequest("/api/logout", {});
    } catch {
      // If there is no valid server session, the local login screen is still correct.
    }

    clearLocalAuthState();
    showLoginForm();
    showScreen(screens.auth);
    return;
  }

  try {
    const result = await apiRequest("/api/me");
    applyLoggedInUser(result.data.user);
  } catch {
    clearLocalAuthState();
    showLoginForm();
    showScreen(screens.auth);
  }
}
