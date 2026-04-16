import { useEffect, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import { DrinkChart } from "@/components/charts/DrinkChart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createTranslator, getLocaleForLanguage } from "@/lib/languages";
import { roundCurrency } from "@/lib/market-engine";
import { useMarket } from "@/state/market-provider";

const VISIBLE_DRINKS_LIMIT = 7;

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

  const sorted = useMemo(
    () => [...state.drinks].sort((a, b) => b.currentPrice - a.currentPrice),
    [state.drinks],
  );

  const drinkPages = useMemo(() => {
    if (sorted.length === 0) {
      return [] as (typeof sorted)[];
    }

    const pages: (typeof sorted)[] = [];
    for (let index = 0; index < sorted.length; index += VISIBLE_DRINKS_LIMIT) {
      pages.push(sorted.slice(index, index + VISIBLE_DRINKS_LIMIT));
    }
    return pages;
  }, [sorted]);

  const [featuredIndex, setFeaturedIndex] = useState(0);
  const safeFeaturedIndex =
    sorted.length > 0
      ? Math.min(Math.max(featuredIndex, 0), sorted.length - 1)
      : 0;
  const featuredDrink = sorted[safeFeaturedIndex] ?? null;
  const pageIndex = Math.floor(safeFeaturedIndex / VISIBLE_DRINKS_LIMIT);
  const visibleDrinks = drinkPages[pageIndex] ?? [];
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
    if (sorted.length === 0) {
      setFeaturedIndex(0);
      return;
    }

    if (featuredIndex >= sorted.length) {
      setFeaturedIndex(0);
    }
  }, [featuredIndex, sorted.length]);

  useEffect(() => {
    if (sorted.length <= 1) {
      return;
    }

    const chartRotation = window.setInterval(() => {
      setFeaturedIndex((currentIndex) =>
        currentIndex + 1 >= sorted.length ? 0 : currentIndex + 1,
      );
    }, 10000);

    return () => window.clearInterval(chartRotation);
  }, [sorted.length]);

  return (
    <div className="h-full w-full overflow-hidden bg-[radial-gradient(circle_at_20%_0%,hsl(var(--primary)/0.2),transparent_35%),radial-gradient(circle_at_80%_10%,hsl(var(--glow-secondary)/0.2),transparent_45%),linear-gradient(180deg,hsl(var(--background))_0%,hsl(var(--background)/0.93)_100%)] text-foreground">
      <div className="mx-auto grid h-full max-w-[1800px] grid-rows-[1fr] gap-3 px-2 py-3 sm:px-3">
        <div className="pointer-events-none absolute right-3 top-3 z-20 rounded-lg border border-border/70 bg-card/80 px-3 py-1.5 text-right shadow-lg backdrop-blur sm:right-4 sm:top-4">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
            {tr("Bijgewerkt", "Updated")}
          </p>
          <p className="text-lg font-black text-foreground sm:text-xl">
            {updatedTimeLabel}
          </p>
        </div>

        <main className="grid h-full min-h-0 items-stretch gap-3 xl:grid-cols-[0.9fr_1.1fr]">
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
                        onClick={() => {
                          const selectedIndex = sorted.findIndex(
                            (item) => item.id === drink.id,
                          );
                          if (selectedIndex >= 0) {
                            setFeaturedIndex(selectedIndex);
                          }
                        }}
                        className={[
                          "flex items-center justify-between rounded-lg border px-3 py-2 text-left transition",
                          isSelected
                            ? isMoreExpensive
                              ? "border-red-400 bg-red-400/10"
                              : isCheaper
                                ? "border-emerald-400 bg-emerald-400/10"
                                : "border-border bg-muted/40"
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
                                  ? "text-2xl font-black text-emerald-300"
                                  : "text-2xl font-black text-foreground"
                            }
                          >
                            {formatMoney(drink.currentPrice)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {baseDelta > 0 ? "+" : baseDelta < 0 ? "-" : ""}
                            {formatMoney(Math.abs(baseDelta))}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="flex h-full min-h-0 flex-col border-border/70 bg-card/60 shadow-xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-foreground">
                {featuredDrink
                  ? `${featuredDrink.name} ${tr("over tijd", "over time")}`
                  : tr("Trend", "Trend")}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {tr(
                  "Wisselt automatisch om de 10 seconden",
                  "Auto-rotates every 10 seconds",
                )}
              </p>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-hidden">
              {featuredDrink ? (
                <div className="grid h-full grid-rows-[auto_1fr_auto] gap-3">
                  <div className="flex items-center gap-3 rounded-lg border border-border bg-card/80 p-3">
                    <img
                      src={featuredDrink.imageUrl}
                      alt={featuredDrink.name}
                      className="h-20 w-20 rounded-md object-cover"
                      loading="lazy"
                    />
                    <div>
                      <p className="text-3xl font-black text-foreground">
                        {featuredDrink.name}
                      </p>
                    </div>
                  </div>

                  <DrinkChart
                    drink={featuredDrink}
                    heightClassName="h-full"
                    extendToTimestamp={state.updatedAt}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border bg-card/80 p-3">
                      <p className="text-sm uppercase text-muted-foreground">
                        {tr("Huidig", "Current")}
                      </p>
                      <p
                        className={
                          featuredDrink.currentPrice > featuredDrink.basePrice
                            ? "text-3xl font-black text-red-300"
                            : featuredDrink.currentPrice <
                                featuredDrink.basePrice
                              ? "text-3xl font-black text-emerald-300"
                              : "text-3xl font-black text-foreground"
                        }
                      >
                        {formatMoney(featuredDrink.currentPrice)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card/80 p-3">
                      <p className="text-sm uppercase text-muted-foreground">
                        {tr("Basis", "Base")}
                      </p>
                      <p className="text-3xl font-black text-foreground">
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
      </div>
    </div>
  );
}
