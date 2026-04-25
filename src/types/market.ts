export type PriceHistoryPoint = {
  timestamp: number;
  price: number;
};

export type Drink = {
  id: string;
  name: string;
  imageUrl: string;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
  currentPrice: number;
  lastSoldAt: number | null;
  totalSales: number;
  history: PriceHistoryPoint[];
};

export type OrderItem = {
  drinkId: string;
  drinkName: string;
  quantity: number;
  unitPrice: number;
};

export type OrderStatus = "open" | "paid";

export type Order = {
  id: string;
  label: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  createdAt: number;
  updatedAt: number;
};

export type MarketConfig = {
  bumpPercent: number;
  decayPercentPerMinute: number;
  fluctuationChance: number;
  fluctuationVolatility: number;
  crossDrinkDropPercent: number;
  paymentRoundingStep: number;
  currencyCode: "EUR" | "USD" | "GBP" | "OTHER";
  currencySymbol: string;
  minMultiplier: number;
  maxMultiplier: number;
  decayTickMs: number;
  historyLimit: number;
};

export type UiLanguage = string;

export type UiMode = "dark" | "light";

export type UiPreferences = {
  language: UiLanguage;
  mode: UiMode;
};

export type StockCrashState = {
  active: boolean;
  startedAt: number | null;
  crashUntil: number | null;
  recoveryUntil: number | null;
};

export type MarketState = {
  version: number;
  drinks: Drink[];
  orders: Order[];
  config: MarketConfig;
  ui: UiPreferences;
  stockCrash: StockCrashState;
  updatedAt: number;
};
