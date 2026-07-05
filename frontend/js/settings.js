import { getLocale, setLocale } from "./i18n.js";
import { getLoggedInUser } from "./state.js";

const THEME_NAMES = ["day", "dusk", "night"];
const THEME_STORAGE_KEY = "aiCommanderTheme";
const MUSIC_VOLUME_STORAGE_KEY = "aiCommanderMusicVolume";
const DEFAULT_LOCALE = "zh-CN";
const VALID_LOCALES = new Set(["zh-CN", "en", "zh-TW"]);

function applyTheme(themeName, themeRange) {
  const theme = THEME_NAMES.includes(themeName) ? themeName : "dusk";
  document.body.dataset.theme = theme;
  if (themeRange) {
    themeRange.value = String(THEME_NAMES.indexOf(theme));
  }
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function languageStorageKey(user) {
  if (!user) {
    return null;
  }

  return `aiCommanderLanguage:${user.id || user.username}`;
}

function getStoredUserLocale(user) {
  const key = languageStorageKey(user);
  if (!key) {
    return DEFAULT_LOCALE;
  }

  const locale = localStorage.getItem(key);
  return VALID_LOCALES.has(locale) ? locale : DEFAULT_LOCALE;
}

function storeUserLocale(user, locale) {
  const key = languageStorageKey(user);
  if (key && VALID_LOCALES.has(locale)) {
    localStorage.setItem(key, locale);
  }
}

export function initSettings() {
  const settingsButton = document.querySelector("#settings-button");
  const settingsPopup = document.querySelector("#settings-popup");
  const settingsCloseButton = document.querySelector("#settings-close-button");
  const themeRange = document.querySelector("#theme-preview-range");
  const musicVolumeRange = document.querySelector("#music-volume-range");
  const languageSelect = document.querySelector("#language-select");

  function setSettingsOpen(isOpen) {
    settingsPopup?.classList.toggle("hidden", !isOpen);
    settingsButton?.setAttribute("aria-expanded", String(isOpen));
  }

  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || "dusk", themeRange);

  if (musicVolumeRange) {
    musicVolumeRange.value = localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY) || musicVolumeRange.value;
  }

  async function applyUserLocale(user = getLoggedInUser()) {
    const locale = user ? getStoredUserLocale(user) : DEFAULT_LOCALE;
    if (languageSelect) {
      languageSelect.value = locale;
    }
    if (locale !== getLocale()) {
      await setLocale(locale);
    }
  }

  if (languageSelect) {
    languageSelect.value = getLocale();
  }

  document.addEventListener("ai:user-changed", (event) => {
    applyUserLocale(event.detail.user);
  });

  settingsButton?.addEventListener("click", () => {
    setSettingsOpen(settingsPopup?.classList.contains("hidden"));
  });

  settingsCloseButton?.addEventListener("click", () => {
    setSettingsOpen(false);
  });

  themeRange?.addEventListener("input", (event) => {
    applyTheme(THEME_NAMES[Number(event.target.value)] || "dusk", themeRange);
  });

  musicVolumeRange?.addEventListener("input", (event) => {
    localStorage.setItem(MUSIC_VOLUME_STORAGE_KEY, event.target.value);
  });

  languageSelect?.addEventListener("change", async (event) => {
    const locale = event.target.value;
    await setLocale(locale);
    storeUserLocale(getLoggedInUser(), locale);
  });
}
