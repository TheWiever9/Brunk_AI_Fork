import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  applyDecay,
  applyCrashRecovery,
  applyRandomFluctuation,
  clampDrinkPrice,
  createDrink,
  crashDrinkPrice,
  defaultMarketConfig,
  lowerAfterOtherSale,
  registerCrashSale,
  registerSale,
  resetDrink,
  restoreDrinkPriceAfterCrash,
  roundCurrency,
  roundToIncrement,
} from "@/lib/market-engine";
import {
  emptyState,
  getStorageKey,
  loadMarketState,
  saveMarketState,
} from "@/lib/storage";
import { findDrinkImageUrl } from "@/lib/drink-image";
import type {
  Drink,
  MarketConfig,
  MarketState,
  Order,
  StockCrashState,
  UiLanguage,
  UiMode,
} from "@/types/market";

type AddDrinkInput = {
  name: string;
  basePrice: number;
  imageUrl?: string;
};

type MarketContextValue = {
  state: MarketState;
  setLanguage: (language: UiLanguage) => void;
  setUiMode: (mode: UiMode) => void;
  addDrink: (input: AddDrinkInput) => void;
  updateDrink: (
    drinkId: string,
    patch: { name: string; basePrice: number },
  ) => void;
  updateDrinkBounds: (
    drinkId: string,
    patch: { minPrice: number; maxPrice: number },
  ) => void;
  removeDrink: (drinkId: string) => void;
  buyDrink: (drinkId: string) => void;
  createOrder: (label: string) => void;
  addDrinkToOrder: (orderId: string, drinkId: string) => void;
  removeOrderItem: (orderId: string, drinkId: string) => void;
  markOrderPaid: (orderId: string) => void;
  resetDrinkPrice: (drinkId: string) => void;
  startStockCrash: () => void;
  stopStockCrash: () => void;
  updateConfig: (patch: Partial<MarketConfig>) => void;
  clearAll: () => void;
};

const MarketContext = createContext<MarketContextValue | null>(null);
const STOCK_CRASH_DROP_MS = 2 * 60 * 1000;
const STOCK_CRASH_RECOVERY_MS = 8 * 60 * 1000;
const STOCK_CRASH_FAST_TICK_MS = 5000;

export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MarketState>(() => loadMarketState());
  const hydratedImageIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    saveMarketState(state);
  }, [state]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    document.documentElement.lang = state.ui.language;
    document.documentElement.setAttribute("data-mode", state.ui.mode);
    document.documentElement.style.colorScheme = state.ui.mode;
  }, [state.ui.language, state.ui.mode]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== getStorageKey() || !event.newValue) {
        return;
      }
      setState(loadMarketState());
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    const isRecovering =
      state.stockCrash.recoveryUntil !== null &&
      state.stockCrash.recoveryUntil > Date.now();
    const tickMs =
      state.stockCrash.active || isRecovering
        ? Math.min(STOCK_CRASH_FAST_TICK_MS, state.config.decayTickMs)
        : state.config.decayTickMs;

    const tick = window.setInterval(() => {
      setState((prev) => {
        const now = Date.now();
        const crashProgress = getStockCrashProgress(prev.stockCrash, now);
        const drinks = prev.stockCrash.active
          ? prev.drinks.map((drink) =>
              crashDrinkPrice(
                drink,
                now,
                prev.config.historyLimit,
                crashProgress,
              ),
            )
          : prev.stockCrash.recoveryUntil && now < prev.stockCrash.recoveryUntil
            ? prev.drinks.map((drink) => {
                const recovered = applyCrashRecovery(drink, prev.config, now);
                return applyRandomFluctuation(recovered, prev.config, now);
              })
          : prev.drinks.map((drink) => {
              const decayed = applyDecay(drink, prev.config, now);
              return applyRandomFluctuation(decayed, prev.config, now);
            });
        return {
          ...prev,
          stockCrash:
            prev.stockCrash.recoveryUntil && now >= prev.stockCrash.recoveryUntil
              ? {
                  ...prev.stockCrash,
                  recoveryUntil: null,
                }
              : prev.stockCrash,
          drinks,
          updatedAt: now,
        };
      });
    }, tickMs);

    return () => window.clearInterval(tick);
  }, [
    state.config.decayTickMs,
    state.stockCrash.active,
    state.stockCrash.recoveryUntil,
  ]);

  useEffect(() => {
    for (const drink of state.drinks) {
      const needsHydration = drink.imageUrl.includes("picsum.photos");
      if (!needsHydration || hydratedImageIds.current.has(drink.id)) {
        continue;
      }

      hydratedImageIds.current.add(drink.id);
      void hydrateDrinkImage(drink.id, drink.name, setState);
    }
  }, [state.drinks]);

  const value = useMemo<MarketContextValue>(() => {
    return {
      state,
      setLanguage: (language) => {
        setState((prev) => ({
          ...prev,
          ui: {
            ...prev.ui,
            language,
          },
          updatedAt: Date.now(),
        }));
      },
      setUiMode: (mode) => {
        setState((prev) => ({
          ...prev,
          ui: {
            ...prev.ui,
            mode,
          },
          updatedAt: Date.now(),
        }));
      },
      addDrink: ({ name, basePrice, imageUrl }) => {
        const now = Date.now();
        const cleanName = name.trim();
        if (!cleanName) {
          return;
        }
        const drinkId = crypto.randomUUID();

        setState((prev) => ({
          ...prev,
          drinks: [
            ...prev.drinks,
            prev.stockCrash.active
              ? crashDrinkPrice(
                  createDrink(drinkId, cleanName, basePrice, now, imageUrl),
                  now,
                  prev.config.historyLimit,
                  getStockCrashProgress(prev.stockCrash, now),
                )
              : createDrink(drinkId, cleanName, basePrice, now, imageUrl),
          ],
          updatedAt: now,
        }));

        if (!imageUrl?.trim()) {
          void hydrateDrinkImage(drinkId, cleanName, setState);
        }
      },
      updateDrink: (drinkId, patch) => {
        const now = Date.now();
        const cleanName = patch.name.trim();
        if (!cleanName) {
          return;
        }

        setState((prev) => ({
          ...prev,
          drinks: prev.drinks.map((drink) => {
            if (drink.id !== drinkId) {
              return drink;
            }

            const normalizedBase = roundCurrency(patch.basePrice);
            const fallbackMin = roundCurrency(
              normalizedBase * prev.config.minMultiplier,
            );
            const fallbackMax = roundCurrency(
              normalizedBase * prev.config.maxMultiplier,
            );
            const nextMin = Math.max(
              0,
              roundCurrency(drink.minPrice ?? fallbackMin),
            );
            const nextMax = Math.max(
              nextMin,
              roundCurrency(drink.maxPrice ?? fallbackMax),
            );
            const nextCurrent = roundCurrency(
              prev.stockCrash.active
                ? nextMin
                : clampDrinkPrice(
                    {
                      ...drink,
                      basePrice: normalizedBase,
                      minPrice: nextMin,
                      maxPrice: nextMax,
                    },
                    prev.config,
                    drink.currentPrice,
                  ),
            );

            return {
              ...drink,
              name: cleanName,
              basePrice: normalizedBase,
              minPrice: nextMin,
              maxPrice: nextMax,
              currentPrice: nextCurrent,
              history: [
                ...drink.history,
                {
                  timestamp: now,
                  price: nextCurrent,
                },
              ],
            };
          }),
          updatedAt: now,
        }));
      },
      updateDrinkBounds: (drinkId, patch) => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          drinks: prev.drinks.map((drink) => {
            if (drink.id !== drinkId) {
              return drink;
            }

            const nextMin = Math.max(0, roundCurrency(patch.minPrice));
            const nextMax = Math.max(nextMin, roundCurrency(patch.maxPrice));
            const nextCurrent = roundCurrency(
              prev.stockCrash.active
                ? nextMin
                : clampDrinkPrice(
                    {
                      ...drink,
                      minPrice: nextMin,
                      maxPrice: nextMax,
                    },
                    prev.config,
                    drink.currentPrice,
                  ),
            );

            return {
              ...drink,
              minPrice: nextMin,
              maxPrice: nextMax,
              currentPrice: nextCurrent,
              history: [
                ...drink.history,
                {
                  timestamp: now,
                  price: nextCurrent,
                },
              ],
            };
          }),
          updatedAt: now,
        }));
      },
      removeDrink: (drinkId) => {
        setState((prev) => ({
          ...prev,
          drinks: prev.drinks.filter((drink) => drink.id !== drinkId),
          updatedAt: Date.now(),
        }));
      },
      buyDrink: (drinkId) => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          drinks: prev.stockCrash.active
            ? applyCrashSaleImpact(
                prev.drinks,
                drinkId,
                prev.config,
                now,
                getStockCrashProgress(prev.stockCrash, now),
              )
            : applySaleImpact(prev.drinks, drinkId, prev.config, now),
          updatedAt: now,
        }));
      },
      createOrder: (label) => {
        const now = Date.now();
        setState((prev) => {
          const normalizedLabel =
            label.trim() || nextOrderLabel(prevOrderNumber(prev.orders));
          const nextOrder: Order = {
            id: crypto.randomUUID(),
            label: normalizedLabel,
            status: "open",
            items: [],
            total: 0,
            createdAt: now,
            updatedAt: now,
          };

          return {
            ...prev,
            orders: [nextOrder, ...prev.orders],
            updatedAt: now,
          };
        });
      },
      addDrinkToOrder: (orderId, drinkId) => {
        const now = Date.now();
        setState((prev) => {
          const drink = prev.drinks.find((entry) => entry.id === drinkId);
          if (!drink) {
            return prev;
          }

          const capturedPrice = roundCurrency(drink.currentPrice);

          const nextOrders = prev.orders.map((order) => {
            if (order.id !== orderId || order.status !== "open") {
              return order;
            }

            const existing = order.items.find(
              (item) => item.drinkId === drinkId,
            );
            const nextItems = existing
              ? order.items.map((item) =>
                  item.drinkId === drinkId
                    ? { ...item, quantity: item.quantity + 1 }
                    : item,
                )
              : [
                  ...order.items,
                  {
                    drinkId,
                    drinkName: drink.name,
                    quantity: 1,
                    unitPrice: capturedPrice,
                  },
                ];

            const total = roundCurrency(
              nextItems.reduce(
                (sum, item) => sum + item.quantity * item.unitPrice,
                0,
              ),
            );

            return {
              ...order,
              items: nextItems,
              total,
              updatedAt: now,
            };
          });

          return {
            ...prev,
            orders: nextOrders,
            updatedAt: now,
          };
        });
      },
      removeOrderItem: (orderId, drinkId) => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((order) => {
            if (order.id !== orderId || order.status !== "open") {
              return order;
            }

            const current = order.items.find(
              (item) => item.drinkId === drinkId,
            );
            if (!current) {
              return order;
            }

            const nextItems =
              current.quantity <= 1
                ? order.items.filter((item) => item.drinkId !== drinkId)
                : order.items.map((item) =>
                    item.drinkId === drinkId
                      ? { ...item, quantity: item.quantity - 1 }
                      : item,
                  );

            return {
              ...order,
              items: nextItems,
              total: roundCurrency(
                nextItems.reduce(
                  (sum, item) => sum + item.quantity * item.unitPrice,
                  0,
                ),
              ),
              updatedAt: now,
            };
          }),
          updatedAt: now,
        }));
      },
      markOrderPaid: (orderId) => {
        const now = Date.now();
        setState((prev) => {
          const orderToPay = prev.orders.find((order) => order.id === orderId);
          if (!orderToPay || orderToPay.status !== "open") {
            return prev;
          }

          const protectedDrinkIds = new Set(
            orderToPay.items
              .filter((item) => item.quantity > 0)
              .map((item) => item.drinkId),
          );

          let nextDrinks = prev.drinks;
          let saleOffset = 0;

          for (const paidItem of orderToPay.items) {
            if (paidItem.quantity <= 0) {
              continue;
            }

            for (let count = 0; count < paidItem.quantity; count += 1) {
              nextDrinks = applySaleImpact(
                nextDrinks,
                paidItem.drinkId,
                prev.config,
                now + saleOffset,
                protectedDrinkIds,
                prev.stockCrash.active,
                getStockCrashProgress(prev.stockCrash, now + saleOffset),
              );
              saleOffset += 1;
            }
          }

          const nextOrders: Order[] = prev.orders.map((order): Order => {
            if (order.id !== orderId) {
              return order;
            }

            return {
              ...order,
              status: "paid" as const,
              total: roundToIncrement(
                order.total,
                prev.config.paymentRoundingStep,
              ),
              updatedAt: now,
            };
          });

          const hasOpenOrder = nextOrders.some(
            (order) => order.status === "open",
          );
          if (!hasOpenOrder) {
            nextOrders.unshift(
              createOpenOrder(nextOrderLabel(prevOrderNumber(nextOrders)), now),
            );
          }

          return {
            ...prev,
            drinks: nextDrinks,
            orders: nextOrders,
            updatedAt: now,
          };
        });
      },
      resetDrinkPrice: (drinkId) => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          drinks: prev.drinks.map((drink) =>
            drink.id === drinkId
              ? prev.stockCrash.active
                ? crashDrinkPrice(drink, now, prev.config.historyLimit)
                : resetDrink(drink, now, prev.config.historyLimit)
              : drink,
          ),
          updatedAt: now,
        }));
      },
      startStockCrash: () => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          stockCrash: {
            active: true,
            startedAt: prev.stockCrash.active
              ? prev.stockCrash.startedAt
              : now,
            crashUntil: prev.stockCrash.active
              ? prev.stockCrash.crashUntil
              : now + STOCK_CRASH_DROP_MS,
            recoveryUntil: null,
          },
          drinks: prev.drinks.map((drink) =>
            crashDrinkPrice(drink, now, prev.config.historyLimit, 0),
          ),
          updatedAt: now,
        }));
      },
      stopStockCrash: () => {
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          stockCrash: {
            active: false,
            startedAt: null,
            crashUntil: null,
            recoveryUntil: now + STOCK_CRASH_RECOVERY_MS,
          },
          drinks: prev.drinks.map((drink) =>
            restoreDrinkPriceAfterCrash(drink, now, prev.config),
          ),
          updatedAt: now,
        }));
      },
      updateConfig: (patch) => {
        setState((prev) => ({
          ...prev,
          config: {
            ...prev.config,
            ...patch,
          },
          updatedAt: Date.now(),
        }));
      },
      clearAll: () => {
        setState({
          ...emptyState,
          config: defaultMarketConfig,
        });
      },
    };
  }, [state]);

  return (
    <MarketContext.Provider value={value}>{children}</MarketContext.Provider>
  );
}

async function hydrateDrinkImage(
  drinkId: string,
  drinkName: string,
  setState: React.Dispatch<React.SetStateAction<MarketState>>,
) {
  const resolvedImage = await findDrinkImageUrl(drinkName);
  if (!resolvedImage) {
    return;
  }

  setState((prev) => ({
    ...prev,
    drinks: prev.drinks.map((drink) =>
      drink.id === drinkId ? { ...drink, imageUrl: resolvedImage } : drink,
    ),
    updatedAt: Date.now(),
  }));
}

export function useMarket() {
  const context = useContext(MarketContext);
  if (!context) {
    throw new Error("useMarket must be used inside MarketProvider");
  }
  return context;
}

function createOpenOrder(label: string, now: number): Order {
  return {
    id: crypto.randomUUID(),
    label,
    status: "open",
    items: [],
    total: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function prevOrderNumber(orders: Order[]) {
  return orders.length + 1;
}

function nextOrderLabel(orderNumber: number) {
  return `Bestelling ${orderNumber}`;
}

function applySaleImpact(
  drinks: Drink[],
  soldDrinkId: string,
  config: MarketConfig,
  now: number,
  protectedDrinkIds: ReadonlySet<string> = new Set(),
  crashActive = false,
  crashProgress = 1,
) {
  if (crashActive) {
    return applyCrashSaleImpact(
      drinks,
      soldDrinkId,
      config,
      now,
      crashProgress,
    );
  }

  return drinks.map((drink) =>
    drink.id === soldDrinkId
      ? registerSale(drink, config, now)
      : protectedDrinkIds.has(drink.id)
        ? drink
        : lowerAfterOtherSale(drink, config, now),
  );
}

function applyCrashSaleImpact(
  drinks: Drink[],
  soldDrinkId: string,
  config: MarketConfig,
  now: number,
  crashProgress = 1,
) {
  return drinks.map((drink) =>
    drink.id === soldDrinkId
      ? registerCrashSale(drink, now, config.historyLimit, crashProgress)
      : crashDrinkPrice(drink, now, config.historyLimit, crashProgress),
  );
}

function getStockCrashProgress(stockCrash: StockCrashState, now: number) {
  if (!stockCrash.active) {
    return 0;
  }

  const startedAt = stockCrash.startedAt ?? now;
  const crashUntil = stockCrash.crashUntil ?? startedAt + STOCK_CRASH_DROP_MS;
  const duration = Math.max(1, crashUntil - startedAt);
  return Math.min(Math.max((now - startedAt) / duration, 0), 1);
}
