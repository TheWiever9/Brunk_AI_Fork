import type { MarketState } from "@/types/market";
import { DEFAULT_LANGUAGE, resolveLanguageCode } from "@/lib/languages";
import {
  defaultMarketConfig,
  generateDrinkImageUrl,
  roundCurrency,
} from "./market-engine";

const STORAGE_KEY = "beursfuif.market.v2";
const VERSION = 7;

export const emptyState: MarketState = {
  version: VERSION,
  drinks: [],
  orders: [],
  config: defaultMarketConfig,
  ui: {
    language: DEFAULT_LANGUAGE,
    mode: "dark",
  },
  stockCrash: {
    active: false,
    startedAt: null,
    crashUntil: null,
    recoveryUntil: null,
  },
  updatedAt: Date.now(),
};

export function loadMarketState(): MarketState {
  if (typeof window === "undefined") {
    return emptyState;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return emptyState;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<MarketState> & {
      version?: number;
    };
    if (!parsed || !Array.isArray(parsed.drinks)) {
      return emptyState;
    }

    const isKnownVersion =
      parsed.version === 3 ||
      parsed.version === 4 ||
      parsed.version === 5 ||
      parsed.version === 6 ||
      parsed.version === VERSION;
    if (!isKnownVersion) {
      return emptyState;
    }

    const mergedConfigBase = {
      ...defaultMarketConfig,
      ...parsed.config,
      decayTickMs: Math.max(
        30000,
        parsed.config?.decayTickMs ?? defaultMarketConfig.decayTickMs,
      ),
    };

    const mergedConfig: MarketState["config"] =
      parsed.version === 3
        ? {
            ...mergedConfigBase,
            bumpPercent: Math.min(mergedConfigBase.bumpPercent, 0.05),
            decayPercentPerMinute: Math.min(
              mergedConfigBase.decayPercentPerMinute,
              0.01,
            ),
            fluctuationChance: Math.min(
              mergedConfigBase.fluctuationChance,
              0.25,
            ),
            fluctuationVolatility: Math.min(
              mergedConfigBase.fluctuationVolatility,
              0.006,
            ),
            crossDrinkDropPercent: Math.min(
              mergedConfigBase.crossDrinkDropPercent,
              0.006,
            ),
            decayTickMs: Math.max(45000, mergedConfigBase.decayTickMs),
          }
        : {
            ...mergedConfigBase,
            paymentRoundingStep:
              mergedConfigBase.paymentRoundingStep > 0
                ? mergedConfigBase.paymentRoundingStep
                : defaultMarketConfig.paymentRoundingStep,
            currencyCode:
              mergedConfigBase.currencyCode === "USD" ||
              mergedConfigBase.currencyCode === "GBP" ||
              mergedConfigBase.currencyCode === "OTHER"
                ? (mergedConfigBase.currencyCode as "USD" | "GBP" | "OTHER")
                : "EUR",
            currencySymbol:
              typeof mergedConfigBase.currencySymbol === "string" &&
              mergedConfigBase.currencySymbol.trim().length > 0
                ? mergedConfigBase.currencySymbol.trim()
                : defaultMarketConfig.currencySymbol,
          };

    return {
      ...emptyState,
      ...parsed,
      version: VERSION,
      drinks: parsed.drinks.map((drink) => ({
        ...drink,
        minPrice: Math.max(
          0,
          roundCurrency(
            drink.minPrice ??
              drink.basePrice * defaultMarketConfig.minMultiplier,
          ),
        ),
        maxPrice: Math.max(
          Math.max(
            0,
            roundCurrency(
              drink.minPrice ??
                drink.basePrice * defaultMarketConfig.minMultiplier,
            ),
          ),
          roundCurrency(
            drink.maxPrice ??
              drink.basePrice * defaultMarketConfig.maxMultiplier,
          ),
        ),
        imageUrl:
          typeof drink.imageUrl === "string" &&
          drink.imageUrl.trim().length > 0 &&
          !drink.imageUrl.includes("source.unsplash.com")
            ? drink.imageUrl
            : generateDrinkImageUrl(drink.name),
      })),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      config: mergedConfig,
      ui: {
        language: resolveLanguageCode(parsed.ui?.language),
        mode: parsed.ui?.mode === "light" ? "light" : "dark",
      },
      stockCrash: {
        active: parsed.stockCrash?.active === true,
        startedAt:
          typeof parsed.stockCrash?.startedAt === "number"
            ? parsed.stockCrash.startedAt
            : null,
        crashUntil:
          typeof parsed.stockCrash?.crashUntil === "number"
            ? parsed.stockCrash.crashUntil
            : null,
        recoveryUntil:
          typeof parsed.stockCrash?.recoveryUntil === "number"
            ? parsed.stockCrash.recoveryUntil
            : null,
      },
    };
  } catch {
    return emptyState;
  }
}

export function saveMarketState(state: MarketState) {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getStorageKey() {
  return STORAGE_KEY;
}
