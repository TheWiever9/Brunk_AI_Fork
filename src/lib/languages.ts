import type { UiLanguage } from "@/types/market";

export type LanguageOption = {
  code: UiLanguage;
  label: string;
  locale: string;
};

export const DEFAULT_LANGUAGE: UiLanguage = "nl";

// Add new languages here; UI selector and storage validation follow automatically.
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "nl", label: "Nederlands", locale: "nl-BE" },
  { code: "en", label: "English", locale: "en-GB" },
  { code: "fr", label: "Francais", locale: "fr-FR" },
];

type TranslationCatalog = Record<string, string>;

// Keep catalogs language-scoped so adding many languages remains a data task.
const TRANSLATION_CATALOGS: Record<string, TranslationCatalog> = {
  fr: {
    "Beursfuif Market": "Marche Beursfuif",
    Clients: "Clients",
    Bar: "Bar",
    Updated: "Mis a jour",
    "Live prices": "Prix en direct",
    Page: "Page",
    "over time": "dans le temps",
    Trend: "Tendance",
    Current: "Actuel",
    Base: "Base",
    "No data to display yet.": "Aucune donnee a afficher pour le moment.",
    "Tips for market settings": "Conseils pour les parametres du marche",
    "Tips for theme and style": "Conseils pour le theme et le style",
    "Could not apply preset.": "Impossible d'appliquer le preset.",
    "Currency settings saved.": "Parametres de devise enregistres.",
    "No items to pay for.": "Aucun article a payer.",
    "Bar controls": "Commandes du bar",
    "Choose what to do": "Choisissez quoi faire",
    "Simple mode: ON": "Mode simple: ACTIVE",
    "Simple mode: OFF": "Mode simple: DESACTIVE",
    "Quick POS": "Caisse rapide",
    Drinks: "Boissons",
    Analytics: "Statistiques",
    Settings: "Parametres",
    "Show advanced options": "Afficher les options avancees",
    "Open order": "Commande ouverte",
    lines: "lignes",
    None: "Aucun",
    "Ready to checkout": "Pret a encaisser",
    "Start with New order": "Commencez par Nouvelle commande",
    "To pay": "A payer",
    "Live total of current order": "Total en direct de la commande actuelle",
    "Paid today": "Paye aujourd'hui",
    "Total paid orders": "Total des commandes payees",
    "New order": "Nouvelle commande",
    "No active order yet.": "Aucune commande active pour le moment.",
    Click: "Cliquez",
    "and then tap drinks.": "puis appuyez sur les boissons.",
    "More expensive": "Plus cher",
    Cheaper: "Moins cher",
    "Order lines": "Lignes de commande",
    "Total to pay": "Total a payer",
    "Mark as paid": "Marquer comme paye",
    "Recently paid orders": "Commandes recemment payees",
    "Full overview": "Apercu complet",
    "No paid orders yet.": "Aucune commande payee pour le moment.",
    "Market settings": "Parametres du marche",
    Theme: "Theme",
    "Colors and style": "Couleurs et style",
    "Theme and style": "Theme et style",
    Language: "Langue",
    "Color mode": "Mode couleur",
    Dark: "Sombre",
    Light: "Clair",
    "Accent color": "Couleur d'accent",
    "Surface style": "Style de surface",
    "Corner style": "Style des coins",
  },
};

const LANGUAGE_SET = new Set(LANGUAGE_OPTIONS.map((language) => language.code));

export function isSupportedLanguage(value: unknown): value is UiLanguage {
  return typeof value === "string" && LANGUAGE_SET.has(value);
}

export function resolveLanguageCode(value: unknown): UiLanguage {
  if (isSupportedLanguage(value)) {
    return value;
  }

  return DEFAULT_LANGUAGE;
}

export function getLocaleForLanguage(language: UiLanguage): string {
  return (
    LANGUAGE_OPTIONS.find((option) => option.code === language)?.locale ??
    LANGUAGE_OPTIONS.find((option) => option.code === DEFAULT_LANGUAGE)
      ?.locale ??
    "en-GB"
  );
}

export function createTranslator(language: UiLanguage) {
  const catalog = TRANSLATION_CATALOGS[language];

  return (
    nl: string,
    en: string,
    fr?: string,
    extraTranslations?: Record<string, string>,
  ) => {
    if (extraTranslations?.[language]) {
      return extraTranslations[language];
    }

    if (language === "en") {
      return en;
    }

    if (language === "fr") {
      if (fr) {
        return fr;
      }

      return catalog?.[en] ?? en;
    }

    return nl;
  };
}
