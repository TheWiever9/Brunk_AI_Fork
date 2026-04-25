import type { Drink, MarketConfig } from "@/types/market";
import { getDrinkImageSearchTerm } from "./drink-image-terms";

export const defaultMarketConfig: MarketConfig = {
  bumpPercent: 0.025,
  decayPercentPerMinute: 0.005,
  fluctuationChance: 0.2,
  fluctuationVolatility: 0.004,
  crossDrinkDropPercent: 0.012,
  paymentRoundingStep: 0.05,
  currencyCode: "EUR",
  currencySymbol: "€",
  minMultiplier: 0.6,
  maxMultiplier: 1.8,
  decayTickMs: 60000,
  historyLimit: 240,
};

export function clampDrinkPrice(
  drink: Drink,
  config: MarketConfig,
  price: number,
) {
  const fallbackFloor = drink.basePrice * config.minMultiplier;
  const fallbackCeiling = drink.basePrice * config.maxMultiplier;
  const floor = Math.max(0, drink.minPrice ?? fallbackFloor);
  const ceiling = Math.max(floor, drink.maxPrice ?? fallbackCeiling);
  return clamp(price, floor, ceiling);
}

export function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

export function roundToIncrement(value: number, increment: number) {
  const normalizedIncrement = increment > 0 ? increment : 0.01;
  return roundCurrency(
    Math.round(value / normalizedIncrement) * normalizedIncrement,
  );
}

export function registerSale(
  drink: Drink,
  config: MarketConfig,
  now: number,
): Drink {
  const nextRaw = drink.currentPrice * (1 + config.bumpPercent);
  const nextPrice = clampDrinkPrice(drink, config, nextRaw);

  return {
    ...drink,
    currentPrice: nextPrice,
    lastSoldAt: now,
    totalSales: drink.totalSales + 1,
    history: pushHistory(drink.history, config.historyLimit, now, nextPrice),
  };
}

export function lowerAfterOtherSale(
  drink: Drink,
  config: MarketConfig,
  now: number,
): Drink {
  const dropPercent = config.crossDrinkDropPercent;
  const proportionalDrop = drink.currentPrice * dropPercent;
  const minVisibleDrop = 0.01;
  const desiredDrop = Math.max(proportionalDrop, minVisibleDrop);
  const nextRaw = drink.currentPrice - desiredDrop;
  const nextPrice = clampDrinkPrice(drink, config, nextRaw);

  if (Math.abs(nextPrice - drink.currentPrice) < 1e-6) {
    return drink;
  }

  return {
    ...drink,
    currentPrice: nextPrice,
    history: pushHistory(drink.history, config.historyLimit, now, nextPrice),
  };
}

export function applyDecay(
  drink: Drink,
  config: MarketConfig,
  now: number,
): Drink {
  const intervalMinutes = config.decayTickMs / 60000;
  const reversionRate = clamp(
    config.decayPercentPerMinute * intervalMinutes,
    0,
    1,
  );
  if (reversionRate <= 0) {
    return drink;
  }

  const saleCooldownMs = Math.max(config.decayTickMs * 2, 120000);
  const soldRecently =
    drink.lastSoldAt !== null && now - drink.lastSoldAt < saleCooldownMs;
  if (soldRecently && drink.currentPrice > drink.basePrice) {
    return drink;
  }

  // Pull the price toward base smoothly without snapping directly to it.
  const distanceToBase = drink.currentPrice - drink.basePrice;
  if (Math.abs(distanceToBase) < 1e-6) {
    return drink;
  }

  const candidate = drink.currentPrice - distanceToBase * reversionRate;
  const nextPrice = clampDrinkPrice(drink, config, candidate);

  if (Math.abs(nextPrice - drink.currentPrice) < 1e-6) {
    return drink;
  }

  return {
    ...drink,
    currentPrice: nextPrice,
    history: pushHistory(drink.history, config.historyLimit, now, nextPrice),
  };
}

export function applyRandomFluctuation(
  drink: Drink,
  config: MarketConfig,
  now: number,
  randomness: () => number = Math.random,
): Drink {
  const chance = randomness();
  if (chance >= config.fluctuationChance) {
    return drink;
  }

  const volatility = config.fluctuationVolatility;
  if (volatility <= 0) {
    return drink;
  }

  const drift = (randomness() * 2 - 1) * volatility;
  const candidate = drink.currentPrice * (1 + drift);
  const nextPrice = clampDrinkPrice(drink, config, candidate);

  if (Math.abs(nextPrice - drink.currentPrice) < 1e-6) {
    return drink;
  }

  return {
    ...drink,
    currentPrice: nextPrice,
    history: pushHistory(drink.history, config.historyLimit, now, nextPrice),
  };
}

export function createDrink(
  id: string,
  name: string,
  basePrice: number,
  now: number,
  imageUrl?: string,
): Drink {
  const normalized = roundCurrency(basePrice);
  const minPrice = roundCurrency(
    normalized * defaultMarketConfig.minMultiplier,
  );
  const maxPrice = roundCurrency(
    normalized * defaultMarketConfig.maxMultiplier,
  );

  return {
    id,
    name,
    imageUrl: imageUrl?.trim() ? imageUrl.trim() : generateDrinkImageUrl(name),
    basePrice: normalized,
    minPrice,
    maxPrice,
    currentPrice: normalized,
    lastSoldAt: null,
    totalSales: 0,
    history: [{ timestamp: now, price: normalized }],
  };
}

export function resetDrink(
  drink: Drink,
  now: number,
  historyLimit: number,
): Drink {
  return {
    ...drink,
    currentPrice: drink.basePrice,
    history: pushHistory(drink.history, historyLimit, now, drink.basePrice),
  };
}

export function crashDrinkPrice(
  drink: Drink,
  now: number,
  historyLimit: number,
  progress = 1,
  randomness: () => number = Math.random,
): Drink {
  const normalizedProgress = clamp(progress, 0, 1);
  const crashRange = Math.max(0.02, (drink.basePrice - drink.minPrice) * 0.12);
  const crashFloorTarget = drink.minPrice + crashRange * randomness();
  const target =
    drink.basePrice - (drink.basePrice - crashFloorTarget) * normalizedProgress;
  const pressure = drink.currentPrice > target ? 0.28 : 0.12;
  const nextRaw = drink.currentPrice + (target - drink.currentPrice) * pressure;
  const nextPrice = roundCurrency(
    clampDrinkPrice(drink, defaultMarketConfig, nextRaw),
  );
  if (Math.abs(nextPrice - drink.currentPrice) < 1e-6) {
    return drink;
  }

  return {
    ...drink,
    currentPrice: nextPrice,
    history: pushHistory(drink.history, historyLimit, now, nextPrice),
  };
}

export function restoreDrinkPriceAfterCrash(
  drink: Drink,
  now: number,
  config: MarketConfig,
): Drink {
  return applyCrashRecovery(drink, config, now);
}

export function applyCrashRecovery(
  drink: Drink,
  config: MarketConfig,
  now: number,
): Drink {
  const intervalMinutes = config.decayTickMs / 60000;
  const recoveryRate = clamp(
    Math.max(config.decayPercentPerMinute * 9, 0.06) * intervalMinutes,
    0,
    0.4,
  );
  const distanceToBase = drink.currentPrice - drink.basePrice;
  if (distanceToBase >= 0) {
    return drink;
  }

  if (Math.abs(distanceToBase) < 0.01) {
    return drink;
  }

  const candidate = drink.currentPrice - distanceToBase * recoveryRate;
  const nextPrice = clampDrinkPrice(drink, config, candidate);

  if (Math.abs(nextPrice - drink.currentPrice) < 1e-6) {
    return drink;
  }

  return {
    ...drink,
    currentPrice: nextPrice,
    history: pushHistory(drink.history, config.historyLimit, now, nextPrice),
  };
}

export function registerCrashSale(
  drink: Drink,
  now: number,
  historyLimit: number,
  progress = 1,
): Drink {
  const crashed = crashDrinkPrice(drink, now, historyLimit, progress);

  return {
    ...crashed,
    lastSoldAt: now,
    totalSales: crashed.totalSales + 1,
  };
}

function pushHistory(
  history: Drink["history"],
  limit: number,
  timestamp: number,
  price: number,
) {
  const next = [...history, { timestamp, price }];
  if (next.length <= limit) {
    return next;
  }
  return next.slice(next.length - limit);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function generateDrinkImageUrl(name: string) {
  const canonical = getDrinkImageSearchTerm(name);
  const seed = encodeURIComponent(`beursfuif-${canonical.toLowerCase()}`);
  return `https://picsum.photos/seed/${seed}/600/400`;
}
