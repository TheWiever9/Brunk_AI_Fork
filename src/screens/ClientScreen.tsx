import { useEffect, useMemo, useState } from "react";
import { TrendingDown, TrendingUp, Zap } from "lucide-react";
import { DrinkChart } from "@/components/charts/DrinkChart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createTranslator, getLocaleForLanguage } from "@/lib/languages";
import { roundCurrency } from "@/lib/market-engine";
import { useMarket } from "@/state/market-provider";
import type { Drink } from "@/types/market";

const VISIBLE_DRINKS_LIMIT = 7;
const RECOVERY_EFFECT_MS = 25000;

export function ClientScreen() {
  const { state } = useMarket();
  const language = state.ui.language;
  const tr = createTranslator(language);
  const locale = getLocaleForLanguage(language);
  const currencyLabel =
    state.config.currencyCode === "EUR"
      ? "€"
      : state.config.currencyCode === "USD"
        ? "$"
        : state.config.currencyCode === "GBP"
          ? "£"
          : state.config.currencySymbol;
  const formatMoney = (value: number) =>
    `${currencyLabel} ${roundCurrency(value).toFixed(2)}`;
  const roundingLabel = formatMoney(state.config.paymentRoundingStep);

  const displayDrinks = state.drinks;
  const drinkOrderKey = useMemo(
    () => displayDrinks.map((drink) => drink.id).join("|"),
    [displayDrinks],
  );
  const drinkOrderIds = useMemo(
    () => (drinkOrderKey ? drinkOrderKey.split("|") : []),
    [drinkOrderKey],
  );

  const drinkPages = useMemo(() => {
    if (displayDrinks.length === 0) {
      return [] as Drink[][];
    }

    if (displayDrinks.length <= VISIBLE_DRINKS_LIMIT) {
      return [displayDrinks];
    }

    const pages: Drink[][] = [];
    for (
      let index = 0;
      index < displayDrinks.length;
      index += VISIBLE_DRINKS_LIMIT
    ) {
      const page = Array.from({ length: VISIBLE_DRINKS_LIMIT }, (_, offset) => {
        const drinkIndex = (index + offset) % displayDrinks.length;
        return displayDrinks[drinkIndex];
      }).filter((drink): drink is Drink => Boolean(drink));

      pages.push(page);
    }
    return pages;
  }, [displayDrinks]);
  const tickerDrinks = useMemo(
    () =>
      displayDrinks.length > 0
        ? [...displayDrinks, ...displayDrinks].map((drink) => drink.id)
        : [],
    [displayDrinks],
  );
  const latestDrinkById = useMemo(
    () => new Map(displayDrinks.map((drink) => [drink.id, drink])),
    [displayDrinks],
  );

  const [featuredDrinkId, setFeaturedDrinkId] = useState<string | null>(null);
  const featuredIndex =
    featuredDrinkId === null
      ? 0
      : displayDrinks.findIndex((drink) => drink.id === featuredDrinkId);
  const safeFeaturedIndex =
    featuredIndex >= 0 && displayDrinks.length > 0 ? featuredIndex : 0;
  const featuredDrink = displayDrinks[safeFeaturedIndex] ?? null;
  const pageIndex = Math.floor(safeFeaturedIndex / VISIBLE_DRINKS_LIMIT);
  const visibleDrinks = drinkPages[pageIndex] ?? [];
  const isCrashActive = state.stockCrash.active;
  const recoveryStartedAt =
    state.stockCrash.recoveryUntil === null
      ? null
      : state.stockCrash.recoveryUntil - 8 * 60 * 1000;
  const isCrashRecovering =
    !state.stockCrash.active &&
    recoveryStartedAt !== null &&
    state.updatedAt - recoveryStartedAt <= RECOVERY_EFFECT_MS;
  const updatedTimeLabel = useMemo(
    () =>
      new Date(state.updatedAt).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }),
    [locale, state.updatedAt],
  );

  useEffect(() => {
    if (displayDrinks.length === 0) {
      setFeaturedDrinkId(null);
      return;
    }

    if (
      featuredDrinkId === null ||
      !displayDrinks.some((drink) => drink.id === featuredDrinkId)
    ) {
      setFeaturedDrinkId(displayDrinks[0]?.id ?? null);
    }
  }, [displayDrinks, featuredDrinkId]);

  useEffect(() => {
    if (drinkOrderIds.length <= 1) {
      return;
    }

    const chartRotation = window.setInterval(() => {
      setFeaturedDrinkId((currentDrinkId) => {
        const currentIndex =
          currentDrinkId === null
            ? -1
            : drinkOrderIds.findIndex((drinkId) => drinkId === currentDrinkId);
        const nextIndex =
          currentIndex < 0 || currentIndex + 1 >= drinkOrderIds.length
            ? 0
            : currentIndex + 1;
        return drinkOrderIds[nextIndex] ?? null;
      });
    }, 10000);

    return () => window.clearInterval(chartRotation);
  }, [drinkOrderIds]);

  return (
    <div
      className={[
        "relative h-full w-full overflow-hidden text-foreground",
        isCrashActive
          ? "bg-[linear-gradient(180deg,hsl(var(--background))_0%,hsl(150_70%_8%)_48%,hsl(var(--background))_100%)]"
          : "bg-[radial-gradient(circle_at_20%_0%,hsl(var(--primary)/0.2),transparent_35%),radial-gradient(circle_at_80%_10%,hsl(var(--glow-secondary)/0.2),transparent_45%),linear-gradient(180deg,hsl(var(--background))_0%,hsl(var(--background)/0.93)_100%)]",
      ].join(" ")}
    >
      {(isCrashActive || isCrashRecovering) && (
        <div
          className={[
            "pointer-events-none absolute inset-0 z-20 animate-pulse",
            isCrashActive
              ? "shadow-[inset_0_0_42px_12px_rgba(52,211,153,0.62)]"
              : "shadow-[inset_0_0_42px_12px_rgba(248,113,113,0.62)]",
          ].join(" ")}
        />
      )}
      <div className="mx-auto grid h-full max-w-[1900px] grid-rows-[1fr_auto] gap-2 px-1 py-2 sm:px-1.5">
        {(isCrashActive || isCrashRecovering) && (
          <div
            className={[
              "pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-lg border px-4 py-2 text-center shadow-xl backdrop-blur sm:top-4",
              isCrashActive
                ? "animate-pulse border-emerald-300/60 bg-emerald-400/20 text-emerald-100"
                : "animate-pulse border-red-300/50 bg-red-400/15 text-red-100",
            ].join(" ")}
          >
            <p className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider sm:text-base">
              {isCrashActive ? (
                <TrendingDown className="h-5 w-5" />
              ) : (
                <TrendingUp className="h-5 w-5" />
              )}
              {isCrashActive
                ? tr("Stock crash: koop de dip", "Stock crash: buy the dip")
                : tr("Markt stabiliseert", "Market stabilizing")}
              {isCrashActive && <Zap className="h-5 w-5" />}
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute right-3 top-3 z-20 rounded-lg border border-border/70 bg-card/80 px-3 py-1.5 text-right shadow-lg backdrop-blur sm:right-4 sm:top-4">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
            {tr("Bijgewerkt", "Updated")}
          </p>
          <p className="text-lg font-black text-foreground sm:text-xl">
            {updatedTimeLabel}
          </p>
        </div>

        <main className="grid h-full min-h-0 items-stretch gap-2 xl:grid-cols-[0.75fr_1.25fr]">
          <Card className="flex h-full min-h-0 flex-col border-border/70 bg-card/60 shadow-xl">
            <CardHeader className="pb-3">
              <CardTitle className="inline-flex items-center gap-2 text-foreground">
                <TrendingUp className="h-5 w-5 text-emerald-300" />
                {tr("Live prijzen", "Live prices")}
                {drinkPages.length > 1 && (
                  <span className="ml-2 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                    {tr("Pagina", "Page")} {pageIndex + 1}/{drinkPages.length}
                  </span>
                )}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {tr(
                  `Kassatotalen worden afgerond op ${roundingLabel}.`,
                  `Checkout totals are rounded to ${roundingLabel}.`,
                )}
              </p>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-hidden">
              {visibleDrinks.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border text-base text-muted-foreground">
                  {tr(
                    "Wachten op drankjes van de bar.",
                    "Waiting for drinks from the bar.",
                  )}
                </div>
              ) : (
                <div className="grid h-full grid-rows-7 gap-2">
                  {visibleDrinks.map((drink) => {
                    const baseDelta = drink.currentPrice - drink.basePrice;
                    const isMoreExpensive = baseDelta > 0;
                    const isCheaper = baseDelta < 0;
                    const isSelected = featuredDrink?.id === drink.id;

                    return (
                      <button
                        type="button"
                        key={drink.id}
                        onClick={() => setFeaturedDrinkId(drink.id)}
                        className={[
                          "flex items-center justify-between rounded-lg border px-3 py-2 text-left transition",
                          isSelected
                            ? isMoreExpensive
                              ? "border-red-400 bg-red-400/10"
                              : isCheaper
                                ? isCrashActive
                                  ? "border-emerald-200 bg-emerald-400/25 shadow-lg shadow-emerald-400/20"
                                  : "border-emerald-400 bg-emerald-400/10"
                                : "border-border bg-muted/40"
                            : isCrashActive && isCheaper
                              ? "border-emerald-400/60 bg-emerald-400/12"
                              : "border-border bg-card/70",
                        ].join(" ")}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <img
                            src={drink.imageUrl}
                            alt={drink.name}
                            className="h-12 w-12 rounded-md object-cover"
                            loading="lazy"
                          />
                          <p className="truncate text-xl font-black text-foreground">
                            {drink.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={
                              isMoreExpensive
                                  ? "text-2xl font-black text-red-300"
                                  : isCheaper
                                  ? isCrashActive
                                    ? "text-2xl font-black text-emerald-100"
                                    : "text-2xl font-black text-emerald-300"
                                  : "text-2xl font-black text-foreground"
                            }
                          >
                            {formatMoney(drink.currentPrice)}
                          </p>
                          {isCrashActive && isCheaper ? (
                            <p className="text-xs font-black uppercase tracking-wide text-emerald-200">
                              {tr("Crash deal", "Crash deal")}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              {baseDelta > 0 ? "+" : baseDelta < 0 ? "-" : ""}
                              {formatMoney(Math.abs(baseDelta))}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="flex h-full min-h-0 flex-col border-border/70 bg-card/60 shadow-xl">
            <CardHeader className="pb-1">
              <CardTitle className="text-foreground">
                {featuredDrink
                  ? `${featuredDrink.name} ${tr("over tijd", "over time")}`
                  : tr("Trend", "Trend")}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {tr("Laatste uur, wisselt elke 10 seconden", "Last hour, rotates every 10 seconds")}
              </p>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-hidden">
              {featuredDrink ? (
                <div className="grid h-full grid-rows-[auto_1fr_auto] gap-2">
                  <div className="flex items-center gap-3 rounded-lg border border-border bg-card/80 p-2">
                    <img
                      src={featuredDrink.imageUrl}
                      alt={featuredDrink.name}
                      className="h-16 w-16 rounded-md object-cover"
                      loading="lazy"
                    />
                    <div>
                      <p className="text-2xl font-black text-foreground">
                        {featuredDrink.name}
                      </p>
                      {isCrashActive && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-400/20 px-2 py-1 text-xs font-black uppercase tracking-wide text-emerald-100">
                          <Zap className="h-3.5 w-3.5" />
                          {tr("Nu goedkoop", "Cheap now")}
                        </p>
                      )}
                    </div>
                  </div>

                  <DrinkChart
                    drink={featuredDrink}
                    heightClassName="h-full"
                    extendToTimestamp={state.updatedAt}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border bg-card/80 p-2">
                      <p className="text-sm uppercase text-muted-foreground">
                        {tr("Huidig", "Current")}
                      </p>
                      <p
                        className={
                          featuredDrink.currentPrice > featuredDrink.basePrice
                            ? "text-2xl font-black text-red-300"
                            : featuredDrink.currentPrice <
                                featuredDrink.basePrice
                              ? "text-2xl font-black text-emerald-300"
                              : "text-2xl font-black text-foreground"
                        }
                      >
                        {formatMoney(featuredDrink.currentPrice)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card/80 p-2">
                      <p className="text-sm uppercase text-muted-foreground">
                        {tr("Basis", "Base")}
                      </p>
                      <p className="text-2xl font-black text-foreground">
                        {formatMoney(featuredDrink.basePrice)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  {tr("Nog geen gegevens om te tonen.", "No data to display yet.")}
                </div>
              )}
            </CardContent>
          </Card>
        </main>

        {tickerDrinks.length > 0 && (
          <div className="relative z-10 overflow-hidden rounded-lg border border-border/80 bg-slate-950/95 shadow-xl">
            <div className="flex items-center border-b border-slate-700/80 bg-slate-200 px-3 py-0.5 text-[11px] font-black uppercase tracking-wide text-slate-950">
              <span className="mr-3 rounded-sm bg-slate-950 px-1.5 py-0.5 text-slate-100">
                BAR MARKET
              </span>
              <span>{tr("Live drankprijzen", "Live drink prices")}</span>
            </div>
            <div className="relative h-8 overflow-hidden bg-slate-950">
              <div className="market-ticker-track flex h-full w-max items-center whitespace-nowrap">
                {tickerDrinks.map((drinkId, index) => {
                  const drink = latestDrinkById.get(drinkId);
                  if (!drink) {
                    return null;
                  }

                  const delta = roundCurrency(
                    drink.currentPrice - drink.basePrice,
                  );
                  const direction =
                    delta > 0 ? "up" : delta < 0 ? "down" : "flat";

                  return (
                    <div
                      key={`${drink.id}-${index}`}
                      className="flex h-full items-center border-r border-slate-700/80 px-4 text-sm font-bold"
                    >
                      <span className="mr-2 max-w-36 truncate text-sky-200">
                        {drink.name}
                      </span>
                      <span className="mr-2 text-slate-50">
                        {formatMoney(drink.currentPrice)}
                      </span>
                      <span
                        className={[
                          "inline-flex items-center gap-1 text-xs font-black",
                          direction === "up"
                            ? "text-emerald-300"
                            : direction === "down"
                              ? "text-red-300"
                              : "text-slate-400",
                        ].join(" ")}
                      >
                        <span aria-hidden="true">
                          {direction === "up"
                            ? "▲"
                            : direction === "down"
                              ? "▼"
                              : "■"}
                        </span>
                        {formatMoney(Math.abs(delta))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
