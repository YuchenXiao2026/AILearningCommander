const dictionaries = new Map();
let activeLocale = "zh-CN";
let fallbackLocale = "zh-CN";

function interpolate(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match;
  });
}

async function loadLocale(locale) {
  if (dictionaries.has(locale)) {
    return dictionaries.get(locale);
  }

  const response = await fetch(`i18n/${locale}.json`);
  if (!response.ok) {
    throw new Error(`Failed to load locale: ${locale}`);
  }

  const dictionary = await response.json();
  dictionaries.set(locale, dictionary);
  return dictionary;
}

export async function initI18n(locale = "zh-CN") {
  fallbackLocale = "zh-CN";
  await loadLocale(fallbackLocale);
  activeLocale = locale;
  if (locale !== fallbackLocale) {
    await loadLocale(locale);
  }
}

export async function setLocale(locale) {
  await loadLocale(locale);
  activeLocale = locale;
  applyTranslations();
  document.dispatchEvent(new CustomEvent("ai:locale-changed", { detail: { locale } }));
}

export function getLocale() {
  return activeLocale;
}

export function t(key, params = {}) {
  const activeDictionary = dictionaries.get(activeLocale) || {};
  const fallbackDictionary = dictionaries.get(fallbackLocale) || {};
  const value = activeDictionary[key] ?? fallbackDictionary[key];
  if (value === undefined) {
    return key;
  }

  return interpolate(value, params);
}

export function applyTranslations(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });

  root.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.setAttribute("placeholder", t(node.dataset.i18nPlaceholder));
  });

  root.querySelectorAll("[data-i18n-aria-label]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAriaLabel));
  });
}
