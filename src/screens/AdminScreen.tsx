import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Gauge,
  ImagePlus,
  ListChecks,
  Plus,
  Receipt,
  Save,
  Search,
  SlidersHorizontal,
  TrendingDown,
  Trash2,
  Upload,
  WalletCards,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createTranslator,
  getLocaleForLanguage,
  LANGUAGE_OPTIONS,
} from "@/lib/languages";
import { searchDrinkImageOptions } from "@/lib/drink-image";
import {
  lowerAfterOtherSale,
  registerSale,
  roundCurrency,
  roundToIncrement,
} from "@/lib/market-engine";
import { useMarket } from "@/state/market-provider";
import type { Drink, MarketConfig, Order } from "@/types/market";

type AdminTab = "kassa" | "prijzen" | "analytics" | "instellingen";
type MarketPreset = "rustig" | "normaal" | "volatiel";
type ThemeChoice =
  | "amber"
  | "emerald"
  | "sky"
  | "rose"
  | "orange"
  | "teal"
  | "indigo"
  | "lime"
  | "violet"
  | "cyan"
  | "red"
  | "fuchsia";
type ThemeSurface = "midnight" | "slate" | "graphite";
type RadiusChoice = "soft" | "round" | "pill";
type SettingsCategory = "markt" | "thema";
const POS_PAGE_SIZE = 30;
const DEFAULT_DRINK_TABLE_PAGE_SIZE = 10;
const THEME_STORAGE_KEY = "beursfuif.theme";
const THEME_SURFACE_STORAGE_KEY = "beursfuif.theme-surface";
const THEME_RADIUS_STORAGE_KEY = "beursfuif.theme-radius";
const BARTENDER_MODE_STORAGE_KEY = "beursfuif.bartender-mode";

function readBartenderMode(): boolean {
  if (typeof window === "undefined") {
    return true;
  }

  const raw = window.localStorage.getItem(BARTENDER_MODE_STORAGE_KEY);
  if (raw === "true") {
    return true;
  }
  if (raw === "false") {
    return false;
  }

  return true;
}

function readThemeChoice(): ThemeChoice {
  if (typeof window === "undefined") {
    return "amber";
  }

  const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (
    raw === "amber" ||
    raw === "emerald" ||
    raw === "sky" ||
    raw === "rose" ||
    raw === "orange" ||
    raw === "teal" ||
    raw === "indigo" ||
    raw === "lime" ||
    raw === "violet" ||
    raw === "cyan" ||
    raw === "red" ||
    raw === "fuchsia"
  ) {
    return raw;
  }

  return "amber";
}

function applyThemeChoice(theme: ThemeChoice) {
  if (typeof window === "undefined") {
    return;
  }

  document.documentElement.setAttribute("data-theme", theme);
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function readThemeSurface(): ThemeSurface {
  if (typeof window === "undefined") {
    return "midnight";
  }

  const raw = window.localStorage.getItem(THEME_SURFACE_STORAGE_KEY);
  if (raw === "midnight" || raw === "slate" || raw === "graphite") {
    return raw;
  }

  return "midnight";
}

function applyThemeSurface(surface: ThemeSurface) {
  if (typeof window === "undefined") {
    return;
  }

  document.documentElement.setAttribute("data-surface", surface);
  window.localStorage.setItem(THEME_SURFACE_STORAGE_KEY, surface);
}

function readRadiusChoice(): RadiusChoice {
  if (typeof window === "undefined") {
    return "soft";
  }

  const raw = window.localStorage.getItem(THEME_RADIUS_STORAGE_KEY);
  if (raw === "soft" || raw === "round" || raw === "pill") {
    return raw;
  }

  return "soft";
}

function applyRadiusChoice(radius: RadiusChoice) {
  if (typeof window === "undefined") {
    return;
  }

  document.documentElement.setAttribute("data-radius", radius);
  window.localStorage.setItem(THEME_RADIUS_STORAGE_KEY, radius);
}

type ConfirmAction =
  | {
      type: "delete-drink";
      payload: { id: string; name: string };
    }
  | null;

export function AdminScreen() {
  const {
    state,
    setLanguage,
    setUiMode,
    addDrink,
    createOrder,
    addDrinkToOrder,
    removeOrderItem,
    markOrderPaid,
    removeDrink,
    updateDrinkBounds,
    updateConfig,
    startStockCrash,
    stopStockCrash,
    clearAll,
  } = useMarket();
  const language = state.ui.language;
  const uiMode = state.ui.mode;
  const locale = getLocaleForLanguage(language);
  const tr = createTranslator(language);

  const [activeTab, setActiveTab] = useState<AdminTab>("kassa");
  const [name, setName] = useState("");
  const [basePrice, setBasePrice] = useState("3.00");
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false);
  const [imageQuery, setImageQuery] = useState("");
  const [imageResults, setImageResults] = useState<string[]>([]);
  const [isSearchingImages, setIsSearchingImages] = useState(false);
  const [imageSearchError, setImageSearchError] = useState<string | null>(null);
  const [customImageUrl, setCustomImageUrl] = useState("");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isPayDialogOpen, setIsPayDialogOpen] = useState(false);
  const [isAddDrinkDialogOpen, setIsAddDrinkDialogOpen] = useState(false);
  const [isCrashDialogOpen, setIsCrashDialogOpen] = useState(false);
  const [resetConfirmStep, setResetConfirmStep] = useState<0 | 1 | 2>(0);
  const [drinkSearchQuery, setDrinkSearchQuery] = useState("");
  const [drinkTablePage, setDrinkTablePage] = useState(0);
  const [drinkTablePageSize, setDrinkTablePageSize] = useState(
    DEFAULT_DRINK_TABLE_PAGE_SIZE,
  );
  const [isPaidOrdersOverviewOpen, setIsPaidOrdersOverviewOpen] =
    useState(false);
  const [reopenOverviewAfterOrderDetails, setReopenOverviewAfterOrderDetails] =
    useState(false);
  const [selectedPaidOrder, setSelectedPaidOrder] = useState<Order | null>(
    null,
  );
  const [productPage, setProductPage] = useState(0);
  const [bartenderMode, setBartenderMode] = useState(() => readBartenderMode());
  const [settingsCategory, setSettingsCategory] =
    useState<SettingsCategory>("markt");
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() =>
    readThemeChoice(),
  );
  const [themeSurface, setThemeSurface] = useState<ThemeSurface>(() =>
    readThemeSurface(),
  );
  const [radiusChoice, setRadiusChoice] = useState<RadiusChoice>(() =>
    readRadiusChoice(),
  );
  const [configDraft, setConfigDraft] = useState(() => ({
    bumpPercent: (state.config.bumpPercent * 100).toFixed(2),
    decayPercentPerMinute: (state.config.decayPercentPerMinute * 100).toFixed(
      2,
    ),
    fluctuationChance: (state.config.fluctuationChance * 100).toFixed(2),
    fluctuationVolatility: (state.config.fluctuationVolatility * 100).toFixed(
      2,
    ),
    crossDrinkDropPercent: (state.config.crossDrinkDropPercent * 100).toFixed(
      2,
    ),
    decayTickSeconds: String(Math.round(state.config.decayTickMs / 1000)),
    paymentRoundingStep: state.config.paymentRoundingStep.toFixed(2),
    currencyCode: state.config.currencyCode,
    currencySymbol: state.config.currencySymbol,
  }));
  const [boundDrafts, setBoundDrafts] = useState<
    Record<string, { minPrice: string; maxPrice: string }>
  >({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const drinks = state.drinks;

  const productPagesCount = Math.max(
    1,
    Math.ceil(drinks.length / POS_PAGE_SIZE),
  );
  const pagedDrinks = useMemo(() => {
    const startIndex = productPage * POS_PAGE_SIZE;
    return drinks.slice(startIndex, startIndex + POS_PAGE_SIZE);
  }, [drinks, productPage]);

  useEffect(() => {
    if (productPage >= productPagesCount) {
      setProductPage(0);
    }
  }, [productPage, productPagesCount]);

  useEffect(() => {
    if (bartenderMode && activeTab !== "kassa") {
      setActiveTab("kassa");
    }
  }, [activeTab, bartenderMode]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      BARTENDER_MODE_STORAGE_KEY,
      String(bartenderMode),
    );
  }, [bartenderMode]);

  useEffect(() => {
    applyThemeChoice(themeChoice);
  }, [themeChoice]);

  useEffect(() => {
    applyThemeSurface(themeSurface);
  }, [themeSurface]);

  useEffect(() => {
    applyRadiusChoice(radiusChoice);
  }, [radiusChoice]);

  useEffect(() => {
    setBoundDrafts((current) => {
      const next = { ...current };
      for (const drink of drinks) {
        if (!next[drink.id]) {
          next[drink.id] = {
            minPrice: drink.minPrice.toFixed(2),
            maxPrice: drink.maxPrice.toFixed(2),
          };
        }
      }

      for (const drinkId of Object.keys(next)) {
        if (!drinks.some((drink) => drink.id === drinkId)) {
          delete next[drinkId];
        }
      }

      return next;
    });
  }, [drinks]);

  useEffect(() => {
    setConfigDraft({
      bumpPercent: (state.config.bumpPercent * 100).toFixed(2),
      decayPercentPerMinute: (state.config.decayPercentPerMinute * 100).toFixed(
        2,
      ),
      fluctuationChance: (state.config.fluctuationChance * 100).toFixed(2),
      fluctuationVolatility: (state.config.fluctuationVolatility * 100).toFixed(
        2,
      ),
      crossDrinkDropPercent: (state.config.crossDrinkDropPercent * 100).toFixed(
        2,
      ),
      decayTickSeconds: String(Math.round(state.config.decayTickMs / 1000)),
      paymentRoundingStep: state.config.paymentRoundingStep.toFixed(2),
      currencyCode: state.config.currencyCode,
      currencySymbol: state.config.currencySymbol,
    });
  }, [state.config]);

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

  const openOrder = useMemo(
    () => state.orders.find((order) => order.status === "open") ?? null,
    [state.orders],
  );
  const isCrashRecovering =
    !state.stockCrash.active &&
    state.stockCrash.recoveryUntil !== null &&
    state.stockCrash.recoveryUntil > state.updatedAt;

  const paidOrders = useMemo(
    () =>
      state.orders
        .filter((order) => order.status === "paid")
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 9),
    [state.orders],
  );

  const allPaidOrders = useMemo(
    () =>
      state.orders
        .filter((order) => order.status === "paid")
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [state.orders],
  );

  const filteredDrinks = useMemo(() => {
    const query = drinkSearchQuery.trim().toLowerCase();
    if (!query) {
      return drinks;
    }

    return drinks.filter((drink) => drink.name.toLowerCase().includes(query));
  }, [drinkSearchQuery, drinks]);

  const drinkTableTotalPages = Math.max(
    1,
    Math.ceil(filteredDrinks.length / drinkTablePageSize),
  );

  const pagedTableDrinks = useMemo(() => {
    const startIndex = drinkTablePage * drinkTablePageSize;
    return filteredDrinks.slice(startIndex, startIndex + drinkTablePageSize);
  }, [drinkTablePage, drinkTablePageSize, filteredDrinks]);

  const drinkTableStartItem =
    filteredDrinks.length === 0 ? 0 : drinkTablePage * drinkTablePageSize + 1;
  const drinkTableEndItem = Math.min(
    filteredDrinks.length,
    (drinkTablePage + 1) * drinkTablePageSize,
  );

  useEffect(() => {
    setDrinkTablePage(0);
  }, [drinkSearchQuery]);

  useEffect(() => {
    setDrinkTablePage(0);
  }, [drinkTablePageSize]);

  useEffect(() => {
    if (drinkTablePage >= drinkTableTotalPages) {
      setDrinkTablePage(0);
    }
  }, [drinkTablePage, drinkTableTotalPages]);

  const closePaidOrderDetails = () => {
    setSelectedPaidOrder(null);
    if (reopenOverviewAfterOrderDetails) {
      setIsPaidOrdersOverviewOpen(true);
      setReopenOverviewAfterOrderDetails(false);
    }
  };

  const paymentPreview = useMemo(() => {
    if (!openOrder) {
      return null;
    }

    const simulatedDrinks = simulateOrderPayment(
      state.drinks,
      openOrder,
      state.config,
      state.stockCrash.active,
    );
    const byId = new Map(state.drinks.map((drink) => [drink.id, drink]));
    const quantityById = new Map<string, number>();
    for (const item of openOrder.items) {
      quantityById.set(
        item.drinkId,
        (quantityById.get(item.drinkId) ?? 0) + item.quantity,
      );
    }
    const soldIds = [...new Set(openOrder.items.map((item) => item.drinkId))];

    const priceChanges = soldIds
      .map((drinkId) => {
        const current = byId.get(drinkId);
        const next = simulatedDrinks.find((drink) => drink.id === drinkId);
        if (!current || !next) {
          return null;
        }

        return {
          id: drinkId,
          name: current.name,
          quantity: quantityById.get(drinkId) ?? 0,
          before: current.currentPrice,
          after: next.currentPrice,
          delta: next.currentPrice - current.currentPrice,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const originalTotal = openOrder.total;
    const roundedTotal = roundToIncrement(
      openOrder.total,
      state.config.paymentRoundingStep,
    );
    const roundingDelta = roundCurrency(roundedTotal - originalTotal);
    const lineCount = openOrder.items.length;
    const itemCount = openOrder.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );

    return {
      orderLabel: openOrder.label,
      lineCount,
      itemCount,
      originalTotal,
      roundedTotal,
      roundingDelta,
      priceChanges,
    };
  }, [openOrder, state.config, state.drinks, state.stockCrash.active]);

  const analytics = useMemo(() => {
    const paidOrdersAll = state.orders.filter(
      (order) => order.status === "paid",
    );
    const totalSales = drinks.reduce((sum, drink) => sum + drink.totalSales, 0);

    const salesChartData = [...drinks]
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 8)
      .map((drink) => ({
        name: drink.name,
        value: drink.totalSales,
      }));

    const priceDeltaData = [...drinks].slice(0, 10).map((drink) => ({
      name: drink.name,
      value: roundCurrency(drink.currentPrice - drink.basePrice),
    }));

    const totalRevenue = paidOrdersAll.reduce(
      (sum, order) => sum + order.total,
      0,
    );
    const avgOrderValue = paidOrdersAll.length
      ? totalRevenue / paidOrdersAll.length
      : 0;
    const paidOrdersCount = paidOrdersAll.length;
    const openItemsCount = openOrder
      ? openOrder.items.reduce((sum, item) => sum + item.quantity, 0)
      : 0;

    const now = Date.now();
    const intervalMs = 15 * 60 * 1000;
    const intervalCount = 24;
    const alignedNow = Math.floor(now / intervalMs) * intervalMs;
    const intervalBuckets = Array.from(
      { length: intervalCount },
      (_, index) => {
        const bucketStart =
          alignedNow - (intervalCount - 1 - index) * intervalMs;
        const label = new Date(bucketStart).toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });

        return {
          label,
          sales: 0,
          revenue: 0,
        };
      },
    );

    for (const order of paidOrdersAll) {
      const ageIntervals = Math.floor(
        (alignedNow - order.updatedAt) / intervalMs,
      );
      if (ageIntervals < 0 || ageIntervals >= intervalCount) {
        continue;
      }

      const bucketIndex = intervalCount - 1 - ageIntervals;
      const bucket = intervalBuckets[bucketIndex];
      if (!bucket) {
        continue;
      }
      const quantity = order.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      );
      bucket.sales += quantity;
      bucket.revenue = roundCurrency(bucket.revenue + order.total);
    }

    const topRevenueDrinks = [...drinks]
      .map((drink) => ({
        name: drink.name,
        revenueEstimate: roundCurrency(drink.totalSales * drink.currentPrice),
      }))
      .sort((a, b) => b.revenueEstimate - a.revenueEstimate)
      .slice(0, 5);

    const openTotal = openOrder?.total ?? 0;

    return {
      totalSales,
      salesChartData,
      priceDeltaData,
      totalRevenue,
      avgOrderValue,
      paidOrdersCount,
      openItemsCount,
      intervalBuckets,
      topRevenueDrinks,
      openTotal,
    };
  }, [drinks, locale, openOrder, state.orders]);

  const chartTooltipStyle = {
    background: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "10px",
    color: "hsl(var(--foreground))",
  };

  const updateConfigDraft = (
    patch: Partial<{
      bumpPercent: string;
      decayPercentPerMinute: string;
      fluctuationChance: string;
      fluctuationVolatility: string;
      crossDrinkDropPercent: string;
      decayTickSeconds: string;
      paymentRoundingStep: string;
      currencyCode: "EUR" | "USD" | "GBP" | "OTHER";
      currencySymbol: string;
    }>,
  ) => {
    setConfigDraft((current) => ({ ...current, ...patch }));
  };

  const getPresetDraft = (preset: MarketPreset) => {
    if (preset === "rustig") {
      return {
        bumpPercent: "1.25",
        decayPercentPerMinute: "0.60",
        fluctuationChance: "12.00",
        fluctuationVolatility: "0.25",
        crossDrinkDropPercent: "1.80",
        decayTickSeconds: "75",
        paymentRoundingStep: configDraft.paymentRoundingStep,
        currencyCode: configDraft.currencyCode,
        currencySymbol: configDraft.currencySymbol,
      };
    }

    if (preset === "normaal") {
      return {
        bumpPercent: "2.00",
        decayPercentPerMinute: "0.85",
        fluctuationChance: "20.00",
        fluctuationVolatility: "0.40",
        crossDrinkDropPercent: "2.50",
        decayTickSeconds: "60",
        paymentRoundingStep: configDraft.paymentRoundingStep,
        currencyCode: configDraft.currencyCode,
        currencySymbol: configDraft.currencySymbol,
      };
    }

    return {
      bumpPercent: "3.00",
      decayPercentPerMinute: "1.20",
      fluctuationChance: "35.00",
      fluctuationVolatility: "0.80",
      crossDrinkDropPercent: "3.50",
      decayTickSeconds: "45",
      paymentRoundingStep: configDraft.paymentRoundingStep,
      currencyCode: configDraft.currencyCode,
      currencySymbol: configDraft.currencySymbol,
    };
  };

  const toConfigPatch = (draft: {
    bumpPercent: string;
    decayPercentPerMinute: string;
    fluctuationChance: string;
    fluctuationVolatility: string;
    crossDrinkDropPercent: string;
    decayTickSeconds: string;
    paymentRoundingStep: string;
    currencyCode: "EUR" | "USD" | "GBP" | "OTHER";
    currencySymbol: string;
  }) => {
    const bumpPercent = Number(draft.bumpPercent) / 100;
    const decayPercentPerMinute = Number(draft.decayPercentPerMinute) / 100;
    const fluctuationChance = Number(draft.fluctuationChance) / 100;
    const fluctuationVolatility = Number(draft.fluctuationVolatility) / 100;
    const crossDrinkDropPercent = Number(draft.crossDrinkDropPercent) / 100;
    const decayTickSeconds = Number(draft.decayTickSeconds);
    const paymentRoundingStep = Number(draft.paymentRoundingStep);

    const allowedSteps = [0.05, 0.1, 0.5, 1];
    const normalizedRoundingStep = allowedSteps.includes(paymentRoundingStep)
      ? paymentRoundingStep
      : 0.05;

    const normalizedCurrencyCode: "EUR" | "USD" | "GBP" | "OTHER" =
      draft.currencyCode === "USD" ||
      draft.currencyCode === "GBP" ||
      draft.currencyCode === "OTHER"
        ? draft.currencyCode
        : "EUR";

    const normalizedCurrencySymbol =
      normalizedCurrencyCode === "EUR"
        ? "€"
        : normalizedCurrencyCode === "USD"
          ? "$"
          : normalizedCurrencyCode === "GBP"
            ? "£"
            : draft.currencySymbol.trim() || "VAL";

    if (
      [
        bumpPercent,
        decayPercentPerMinute,
        fluctuationChance,
        fluctuationVolatility,
        crossDrinkDropPercent,
        decayTickSeconds,
        paymentRoundingStep,
      ].some((value) => Number.isNaN(value))
    ) {
      return null;
    }

    return {
      bumpPercent: Math.min(Math.max(bumpPercent, 0), 0.2),
      decayPercentPerMinute: Math.min(Math.max(decayPercentPerMinute, 0), 0.2),
      fluctuationChance: Math.min(Math.max(fluctuationChance, 0), 1),
      fluctuationVolatility: Math.min(Math.max(fluctuationVolatility, 0), 0.2),
      crossDrinkDropPercent: Math.min(Math.max(crossDrinkDropPercent, 0), 0.2),
      decayTickMs: Math.max(15000, Math.round(decayTickSeconds * 1000)),
      paymentRoundingStep: normalizedRoundingStep,
      currencyCode: normalizedCurrencyCode,
      currencySymbol: normalizedCurrencySymbol,
    };
  };

  const selectedPreset = useMemo<MarketPreset | null>(() => {
    const current = toConfigPatch(configDraft);
    if (!current) {
      return null;
    }

    const presets: MarketPreset[] = ["rustig", "normaal", "volatiel"];
    for (const preset of presets) {
      const presetPatch = toConfigPatch(getPresetDraft(preset));
      if (!presetPatch) {
        continue;
      }

      const isMatch =
        current.bumpPercent === presetPatch.bumpPercent &&
        current.decayPercentPerMinute === presetPatch.decayPercentPerMinute &&
        current.fluctuationChance === presetPatch.fluctuationChance &&
        current.fluctuationVolatility === presetPatch.fluctuationVolatility &&
        current.crossDrinkDropPercent === presetPatch.crossDrinkDropPercent &&
        current.decayTickMs === presetPatch.decayTickMs;

      if (isMatch) {
        return preset;
      }
    }

    return null;
  }, [configDraft]);

  const settingsTips: Record<
    SettingsCategory,
    { title: string; description: string; tips: string[] }
  > = {
    markt: {
      title: tr("Tips voor marktinstellingen", "Tips for market settings"),
      description: tr(
        "Profielen, valuta en geavanceerde marktdynamiek zitten samen in deze categorie.",
        "Profiles, currency, and advanced market dynamics live together in this category.",
      ),
      tips: [
        tr(
          "Voor een jeugdcafe werkt een lagere bump met hogere cross-drop vaak beter voor betaalbare prijzen.",
          "For youth events, a lower bump with a higher cross-drop often keeps prices more affordable.",
        ),
        tr(
          "Gebruik profielen voor snelle wissels tijdens rustige en drukke momenten.",
          "Use profiles to switch quickly between calm and busy moments.",
        ),
        tr(
          "Controleer valuta en afronding in dezelfde flow zodat kassabedragen meteen kloppen.",
          "Check currency and rounding in the same flow so cashier totals are instantly correct.",
        ),
      ],
    },
    thema: {
      title: tr("Tips voor thema en stijl", "Tips for theme and style"),
      description: tr(
        "Kies een combinatie die duidelijk leesbaar blijft op afstand, ook in drukke baromgevingen.",
        "Choose a combination that stays readable from a distance, even in busy bar environments.",
      ),
      tips: [
        tr(
          "Gebruik felle accentkleuren als call-to-actions snel gezien moeten worden door personeel.",
          "Use vivid accent colors when call-to-actions need to be spotted quickly by staff.",
        ),
        tr(
          "Kies Midnight of Slate voor betere contrasten op TV- of kiosk-schermen.",
          "Pick Midnight or Slate for stronger contrast on TV or kiosk screens.",
        ),
        tr(
          "Soft of Round is meestal het best voor leesbaarheid; Pill oogt speelser maar vraagt meer ruimte.",
          "Soft or Round is usually best for readability; Pill looks playful but needs more space.",
        ),
      ],
    },
  };

  const applyPresetInstant = (preset: MarketPreset) => {
    const nextDraft = getPresetDraft(preset);
    const patch = toConfigPatch(nextDraft);
    if (!patch) {
      toast.error(tr("Kon preset niet toepassen.", "Could not apply preset."));
      return;
    }

    setConfigDraft(nextDraft);
    updateConfig(patch);
    toast.success(
      tr(
        `Preset ${preset} toegepast.`,
        `Preset ${preset} applied.`,
        `Preset ${preset} applique.`,
      ),
    );
  };

  const saveValutaSettings = () => {
    const patch = toConfigPatch(configDraft);
    if (!patch) {
      toast.error(
        tr(
          "Gebruik enkel geldige waarden voor valuta-instellingen.",
          "Use only valid values for currency settings.",
        ),
      );
      return;
    }

    const currencyPatch: Partial<MarketConfig> = {
      paymentRoundingStep: patch.paymentRoundingStep,
      currencyCode: patch.currencyCode,
      currencySymbol: patch.currencySymbol,
    };

    updateConfig(currencyPatch);
    toast.success(
      tr("Valuta-instellingen opgeslagen.", "Currency settings saved."),
    );
  };

  const saveAdvancedSettings = () => {
    const patch = toConfigPatch(configDraft);
    if (!patch) {
      toast.error(
        tr(
          "Gebruik enkel geldige getallen in geavanceerde instellingen.",
          "Use only valid numbers in advanced settings.",
        ),
      );
      return;
    }

    const advancedPatch: Partial<MarketConfig> = {
      bumpPercent: patch.bumpPercent,
      decayPercentPerMinute: patch.decayPercentPerMinute,
      fluctuationChance: patch.fluctuationChance,
      fluctuationVolatility: patch.fluctuationVolatility,
      crossDrinkDropPercent: patch.crossDrinkDropPercent,
      decayTickMs: patch.decayTickMs,
    };

    updateConfig(advancedPatch);
    toast.success(
      tr(
        "Geavanceerde instellingen opgeslagen.",
        "Advanced settings saved.",
      ),
    );
  };

  const onAddDrink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const price = Number(basePrice);
    if (!name.trim() || Number.isNaN(price) || price <= 0) {
      toast.error(
        tr(
          "Voer een geldige naam en prijs in.",
          "Enter a valid name and price.",
        ),
      );
      return;
    }

    const drinkName = name.trim();
    addDrink({
      name: drinkName,
      basePrice: price,
      imageUrl: selectedImageUrl ?? undefined,
    });
    toast.success(
      tr(`${drinkName} toegevoegd.`, `${drinkName} added.`, `${drinkName} ajoute.`),
    );
    setName("");
    setBasePrice("3.00");
    setSelectedImageUrl(null);
    setImageResults([]);
    setImageQuery("");
    setCustomImageUrl("");
    setIsAddDrinkDialogOpen(false);
  };

  const runImageSearch = async (rawQuery?: string) => {
    const query = (rawQuery ?? imageQuery).trim() || name.trim() || "cocktail";
    setImageSearchError(null);
    setIsSearchingImages(true);
    const results = await searchDrinkImageOptions(query, 16);
    setIsSearchingImages(false);

    if (results.length === 0) {
      setImageResults([]);
      setImageSearchError(
        "Geen afbeeldingen gevonden. Probeer een andere zoekterm.",
      );
      return;
    }

    setImageResults(results);
  };

  const onPickDeviceImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setImageSearchError("Selecteer een afbeeldingsbestand.");
      return;
    }

    try {
      const dataUrl = await fileToDataUrl(file);
      setSelectedImageUrl(dataUrl);
      setImageSearchError(null);
    } catch {
      setImageSearchError("Kon het afbeeldingsbestand niet inladen.");
    }
  };

  const openImageDialog = () => {
    setIsImageDialogOpen(true);
    if (imageResults.length === 0) {
      void runImageSearch(name);
    }
  };

  const startOrder = () => {
    if (!openOrder) {
      createOrder("");
    }
  };

  const payCurrentOrder = () => {
    if (!openOrder || openOrder.items.length === 0) {
      toast.error(tr("Geen items om te betalen.", "No items to pay for."));
      return;
    }
    setIsPayDialogOpen(true);
  };

  const confirmPayOrder = () => {
    if (!openOrder) {
      return;
    }

    markOrderPaid(openOrder.id);
    setIsPayDialogOpen(false);
    if (paymentPreview) {
      toast.success(
        tr(
          `Bestelling betaald voor ${formatMoney(paymentPreview.roundedTotal)}.`,
          `Order paid for ${formatMoney(paymentPreview.roundedTotal)}.`,
        ),
      );
      return;
    }
    toast.success(
      tr(
        "Bestelling is gemarkeerd als betaald.",
        "Order has been marked as paid.",
      ),
    );
  };

  const updateBoundDraft = (
    drinkId: string,
    patch: Partial<{ minPrice: string; maxPrice: string }>,
  ) => {
    setBoundDrafts((current) => ({
      ...current,
      [drinkId]: {
        minPrice: patch.minPrice ?? current[drinkId]?.minPrice ?? "",
        maxPrice: patch.maxPrice ?? current[drinkId]?.maxPrice ?? "",
      },
    }));
  };

  const saveBounds = (drinkId: string) => {
    const draft = boundDrafts[drinkId];
    if (!draft) {
      return;
    }

    const min = Number(draft.minPrice);
    const max = Number(draft.maxPrice);
    if (Number.isNaN(min) || Number.isNaN(max) || min < 0 || max <= 0) {
      toast.error("Gebruik geldige min/max prijzen.");
      return;
    }

    const drink = drinks.find((entry) => entry.id === drinkId);

    updateDrinkBounds(drinkId, {
      minPrice: min,
      maxPrice: Math.max(min, max),
    });
    toast.success(
      `${drink?.name ?? "Drank"}: limieten opgeslagen (EUR ${Math.max(0, min).toFixed(2)} - EUR ${Math.max(min, max).toFixed(2)}).`,
    );
  };

  const resetBoundsToDefault = (drinkId: string) => {
    const drink = drinks.find((entry) => entry.id === drinkId);
    if (!drink) {
      return;
    }

    const min = roundCurrency(drink.basePrice * state.config.minMultiplier);
    const max = roundCurrency(drink.basePrice * state.config.maxMultiplier);
    updateBoundDraft(drinkId, {
      minPrice: min.toFixed(2),
      maxPrice: max.toFixed(2),
    });
    updateDrinkBounds(drinkId, { minPrice: min, maxPrice: max });
    toast.success(`${drink.name}: standaard limieten hersteld.`);
  };

  const deleteDrinkWithConfirm = (drinkId: string, drinkName: string) => {
    setConfirmAction({
      type: "delete-drink",
      payload: { id: drinkId, name: drinkName },
    });
  };

  const confirmDialogAction = () => {
    if (!confirmAction) {
      return;
    }

    removeDrink(confirmAction.payload.id);
    toast.success(`${confirmAction.payload.name} verwijderd.`);
    setConfirmAction(null);
  };

  const toggleStockCrash = () => {
    if (state.stockCrash.active) {
      stopStockCrash();
      toast.success(
        tr(
          "Stock crash gestopt. De markt herstelt versneld.",
          "Stock crash stopped. The market is recovering faster.",
        ),
      );
      return;
    }

    setIsCrashDialogOpen(true);
  };

  const confirmStartStockCrash = () => {
    startStockCrash();
    setIsCrashDialogOpen(false);
    toast.success(
      tr(
        "Stock crash gestart. Prijzen duiken richting minimum.",
        "Stock crash started. Prices are dropping near minimum.",
      ),
    );
  };

  const resetEverything = async () => {
    clearAll();
    clearAppLocalStorage();
    await clearAppCaches();
    setResetConfirmStep(0);
    toast.success(
      tr(
        "Alles is gewist. Je kan opnieuw beginnen.",
        "Everything has been cleared. You can start over.",
      ),
    );
  };

  return (
    <div className="grid gap-5 lg:h-[calc(100dvh-120px)] lg:grid-cols-[280px_1fr] lg:overflow-hidden">
      <aside className="h-full rounded-xl border border-border bg-card p-3 lg:flex lg:h-full lg:flex-col">
        <div className="space-y-3">
          <div className="px-2 pt-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {tr("Bar bediening", "Bar controls")}
            </p>
            <p className="mt-1 text-sm font-medium">
              {tr("Kies wat je wil doen", "Choose what to do")}
            </p>
          </div>

          <Button
            type="button"
            variant={bartenderMode ? "default" : "outline"}
            className="w-full justify-start"
            onClick={() => setBartenderMode((current) => !current)}
          >
            {bartenderMode
              ? tr("Eenvoudige modus: AAN", "Simple mode: ON")
              : tr("Eenvoudige modus: UIT", "Simple mode: OFF")}
          </Button>

          <div className="space-y-2">
            <SidebarButton
              label={tr("Snelle kassa", "Quick POS")}
              icon={<WalletCards className="h-4 w-4" />}
              active={activeTab === "kassa"}
              onClick={() => setActiveTab("kassa")}
            />

            {!bartenderMode && (
              <>
                <SidebarButton
                  label={tr("Drankbeheer", "Drinks")}
                  icon={<ListChecks className="h-4 w-4" />}
                  active={activeTab === "prijzen"}
                  onClick={() => setActiveTab("prijzen")}
                />
                <SidebarButton
                  label={tr("Analytics", "Analytics")}
                  icon={<BarChart3 className="h-4 w-4" />}
                  active={activeTab === "analytics"}
                  onClick={() => setActiveTab("analytics")}
                />
                <SidebarButton
                  label={tr("Instellingen", "Settings")}
                  icon={<SlidersHorizontal className="h-4 w-4" />}
                  active={activeTab === "instellingen"}
                  onClick={() => setActiveTab("instellingen")}
                />
              </>
            )}

            {bartenderMode && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setBartenderMode(false)}
              >
                {tr("Toon geavanceerde opties", "Show advanced options")}
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-border/70 bg-muted/25 p-3 text-xs text-muted-foreground lg:mt-auto">
          {tr(
            "Tip: in eenvoudige modus ziet het team alleen de kassa. Dat maakt werken aan de toog sneller en duidelijker.",
            "Tip: in simple mode, the team only sees the POS. That keeps bar work faster and clearer.",
          )}
        </div>
      </aside>

      <section
        className={[
          "modern-scrollbar space-y-5 lg:h-full",
          activeTab === "prijzen"
            ? "lg:overflow-hidden lg:pr-0"
            : "lg:overflow-y-auto lg:pr-1",
        ].join(" ")}
      >
        <Card className="border-border/70">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div
                className={[
                  "flex h-10 w-10 items-center justify-center rounded-lg border",
                  state.stockCrash.active
                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                    : "border-border bg-muted/30 text-muted-foreground",
                ].join(" ")}
              >
                <TrendingDown className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  {tr("Stock crash", "Stock crash")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {state.stockCrash.active
                    ? tr(
                        "Actief: prijzen schommelen rond het minimum.",
                        "Active: prices are moving around minimum.",
                      )
                    : isCrashRecovering
                      ? tr(
                          "Herstel: de markt klimt sneller terug naar normaal.",
                          "Recovery: the market is climbing back faster.",
                        )
                    : tr(
                        "Niet actief: prijzen volgen de normale markt.",
                        "Inactive: prices follow the normal market.",
                      )}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant={state.stockCrash.active ? "outline" : "default"}
              className="gap-2 sm:min-w-44"
              onClick={toggleStockCrash}
              disabled={!state.stockCrash.active && drinks.length === 0}
            >
              <TrendingDown className="h-4 w-4" />
              {state.stockCrash.active
                ? tr("Crash stoppen", "Stop crash")
                : isCrashRecovering
                  ? tr("Nieuwe crash starten", "Start new crash")
                : tr("Crash starten", "Start crash")}
            </Button>
          </CardContent>
        </Card>

        {activeTab === "kassa" && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <MetricCard
                title={tr("Open bestelling", "Open order")}
                value={
                  openOrder
                    ? `${openOrder.items.length} ${tr("regels", "lines")}`
                    : tr("Geen", "None")
                }
                hint={
                  openOrder
                    ? tr("Klaar om af te rekenen", "Ready to checkout")
                    : tr("Start met Nieuwe bestelling", "Start with New order")
                }
              />
              <MetricCard
                title={tr("Te betalen", "To pay")}
                value={formatMoney(openOrder?.total ?? 0)}
                hint={tr("Live totaal van huidige order", "Live total of current order")}
              />
              <MetricCard
                title={tr("Betaald vandaag", "Paid today")}
                value={String(allPaidOrders.length)}
                hint={tr("Totaal betaalde orders", "Total paid orders")}
              />
            </div>

            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2">
                      <WalletCards className="h-5 w-5 text-primary" />
                      {tr("Snelle kassa", "Quick POS")}
                    </span>
                    {!openOrder && (
                      <Button size="sm" onClick={startOrder}>
                        {tr("Nieuwe bestelling", "New order")}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!openOrder ? (
                    <div className="rounded-lg border border-dashed border-border/70 bg-muted/20 p-5">
                      <p className="text-base font-medium">
                        {tr("Nog geen actieve bestelling.", "No active order yet.")}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {tr("Klik op", "Click")}{" "}
                        <strong>{tr("Nieuwe bestelling", "New order")}</strong>{" "}
                        {tr("en tik daarna op drankjes.", "and then tap drinks.")}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
                        <div className="rounded-lg border border-border/70 bg-card/60 p-3">
                          <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                              Producten
                            </h3>
                            <div className="inline-flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setProductPage((current) =>
                                    current <= 0
                                      ? productPagesCount - 1
                                      : current - 1,
                                  )
                                }
                                disabled={drinks.length <= POS_PAGE_SIZE}
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </Button>
                              <p className="text-xs text-muted-foreground">
                                {tr("Pagina", "Page")} {productPage + 1}/
                                {productPagesCount}
                              </p>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setProductPage((current) =>
                                    current + 1 >= productPagesCount
                                      ? 0
                                      : current + 1,
                                  )
                                }
                                disabled={drinks.length <= POS_PAGE_SIZE}
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 xl:grid-cols-6">
                            {pagedDrinks.map((drink) => {
                              const aboveBase =
                                drink.currentPrice > drink.basePrice;
                              return (
                                <button
                                  type="button"
                                  key={drink.id}
                                  onClick={() =>
                                    addDrinkToOrder(openOrder.id, drink.id)
                                  }
                                  className={[
                                    "rounded-md border px-1.5 py-1.5 text-left transition",
                                    aboveBase
                                      ? "border-red-500/35 bg-red-500/8 hover:bg-red-500/14"
                                      : "border-emerald-500/35 bg-emerald-500/8 hover:bg-emerald-500/14",
                                  ].join(" ")}
                                >
                                  <img
                                    src={drink.imageUrl}
                                    alt={drink.name}
                                    className="mb-1 h-12 w-full rounded object-cover"
                                    loading="lazy"
                                  />
                                  <div className="space-y-0.5">
                                    <p className="truncate text-[11px] font-semibold leading-tight">
                                      {drink.name}
                                    </p>
                                    <p className="text-[11px] font-bold">
                                      {formatMoney(drink.currentPrice)}
                                    </p>
                                    <p
                                      className={[
                                        "text-[9px] font-semibold uppercase tracking-wide",
                                        aboveBase
                                          ? "text-red-400"
                                          : "text-emerald-400",
                                      ].join(" ")}
                                    >
                                      {aboveBase
                                        ? tr("Duurder", "More expensive")
                                        : tr("Goedkoper", "Cheaper")}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-3 rounded-lg border border-border/70 bg-card p-4">
                          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            {tr("Bestelregels", "Order lines")}
                          </h3>
                          {openOrder.items.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              {tr(
                                "Voeg links drankjes toe aan de bestelling.",
                                "Add drinks from the left to this order.",
                              )}
                            </p>
                          ) : (
                            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                              {openOrder.items.map((item) => (
                                <div
                                  key={item.drinkId}
                                  className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2"
                                >
                                  <div>
                                    <p className="text-sm font-medium">
                                      {item.drinkName}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {item.quantity} x{" "}
                                      {formatMoney(item.unitPrice)}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <p className="min-w-20 text-right text-sm font-semibold">
                                      {formatMoney(
                                        item.quantity * item.unitPrice,
                                      )}
                                    </p>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      aria-label={`Verwijder 1 ${item.drinkName}`}
                                      onClick={() =>
                                        removeOrderItem(
                                          openOrder.id,
                                          item.drinkId,
                                        )
                                      }
                                    >
                                      -
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      aria-label={`Voeg 1 ${item.drinkName} toe`}
                                      onClick={() =>
                                        addDrinkToOrder(
                                          openOrder.id,
                                          item.drinkId,
                                        )
                                      }
                                    >
                                      +
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between border-t border-border/70 pt-3">
                            <p className="text-sm font-semibold">
                              {tr("Totaal te betalen", "Total to pay")}
                            </p>
                            <p className="text-xl font-bold text-primary">
                              {formatMoney(openOrder.total)}
                            </p>
                          </div>

                          <Button
                            className="w-full gap-2"
                            onClick={payCurrentOrder}
                            disabled={openOrder.items.length === 0}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {tr("Markeer als betaald", "Mark as paid")}
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-primary" />
                    {tr("Recent betaalde bestellingen", "Recently paid orders")}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsPaidOrdersOverviewOpen(true)}
                    disabled={allPaidOrders.length === 0}
                  >
                    {tr("Volledig overzicht", "Full overview")}
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {paidOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {tr("Nog geen betaalde bestellingen.", "No paid orders yet.")}
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {paidOrders.map((order) => (
                      <button
                        type="button"
                        key={order.id}
                        className="rounded-lg border border-border/70 bg-card p-4 text-left transition hover:border-primary/60 hover:bg-primary/10"
                        onClick={() => {
                          setReopenOverviewAfterOrderDetails(false);
                          setSelectedPaidOrder(order);
                        }}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <p className="font-semibold">{order.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(order.updatedAt).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                              hour12: false,
                            })}
                          </p>
                        </div>
                        <p className="mb-3 text-sm text-muted-foreground">
                          {order.items.reduce(
                            (sum, item) => sum + item.quantity,
                            0,
                          )}{" "}
                          items
                        </p>
                        <p className="text-lg font-bold text-primary">
                          {formatMoney(order.total)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === "prijzen" && (
          <>
            <Card className="overflow-hidden lg:flex lg:h-full lg:flex-col">
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="inline-flex items-center gap-2">
                    <Gauge className="h-5 w-5 text-primary" />
                    Drankbeheer en prijslimieten
                  </CardTitle>
                  <Button
                    type="button"
                    className="gap-2"
                    onClick={() => setIsAddDrinkDialogOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                    Drank toevoegen
                  </Button>
                </div>
                <div className="relative max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={drinkSearchQuery}
                    onChange={(event) => setDrinkSearchQuery(event.target.value)}
                    className="pl-9"
                    placeholder="Zoek drankje..."
                  />
                </div>
              </CardHeader>
              <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
                {drinks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Geen drankjes beschikbaar.
                  </p>
                ) : filteredDrinks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Geen drankjes gevonden voor deze zoekterm.
                  </p>
                ) : (
                  <>
                    <div className="modern-scrollbar min-h-0 flex-1 overflow-auto">
                      <table className="w-full min-w-[860px] border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="px-3 py-3">Drank</th>
                            <th className="px-3 py-3">Basis</th>
                            <th className="px-3 py-3">Huidig</th>
                            <th className="px-3 py-3">Min prijs</th>
                            <th className="px-3 py-3">Max prijs</th>
                            <th className="px-3 py-3">Status</th>
                            <th className="px-3 py-3">Acties</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedTableDrinks.map((drink) => {
                            const draft =
                              boundDrafts[drink.id] ??
                              ({
                                minPrice: drink.minPrice.toFixed(2),
                                maxPrice: drink.maxPrice.toFixed(2),
                              } as const);

                            const isBelow = drink.currentPrice < drink.minPrice;
                            const isAbove = drink.currentPrice > drink.maxPrice;
                            const statusLabel = isBelow
                              ? "Onder minimum"
                              : isAbove
                                ? "Boven maximum"
                                : "Binnen limiet";

                            return (
                              <tr
                                key={drink.id}
                                className="border-b border-border/60 last:border-b-0"
                              >
                                <td className="px-3 py-3">
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={drink.imageUrl}
                                      alt={drink.name}
                                      className="h-10 w-10 rounded-md object-cover"
                                      loading="lazy"
                                    />
                                    <span className="font-medium">{drink.name}</span>
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  {formatMoney(drink.basePrice)}
                                </td>
                                <td className="px-3 py-3">
                                  {formatMoney(drink.currentPrice)}
                                </td>
                                <td className="px-3 py-3">
                                  <Input
                                    type="number"
                                    step={0.05}
                                    min={0}
                                    value={draft.minPrice}
                                    onChange={(event) =>
                                      updateBoundDraft(drink.id, {
                                        minPrice: event.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td className="px-3 py-3">
                                  <Input
                                    type="number"
                                    step={0.05}
                                    min={0.05}
                                    value={draft.maxPrice}
                                    onChange={(event) =>
                                      updateBoundDraft(drink.id, {
                                        maxPrice: event.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td className="px-3 py-3">
                                  <span
                                    className={[
                                      "inline-flex rounded-full px-2 py-1 text-xs font-semibold",
                                      isBelow
                                        ? "bg-emerald-500/15 text-emerald-400"
                                        : isAbove
                                          ? "bg-red-500/15 text-red-400"
                                          : "bg-slate-500/20 text-slate-300",
                                    ].join(" ")}
                                  >
                                    {statusLabel}
                                  </span>
                                </td>
                                <td className="px-3 py-3 align-top">
                                  <div className="flex min-w-[220px] flex-wrap gap-2">
                                    <Button
                                      size="sm"
                                      className="gap-1"
                                      onClick={() => saveBounds(drink.id)}
                                    >
                                      <Save className="h-3.5 w-3.5" />
                                      Opslaan
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => resetBoundsToDefault(drink.id)}
                                    >
                                      Standaard
                                    </Button>
                                    <Button
                                      variant="destructive"
                                      size="sm"
                                      onClick={() =>
                                        deleteDrinkWithConfirm(
                                          drink.id,
                                          drink.name,
                                        )
                                      }
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-sm">
                      <p className="text-muted-foreground">
                        Pagina {drinkTablePage + 1} van {drinkTableTotalPages} | Toont {drinkTableStartItem}-{drinkTableEndItem} van {filteredDrinks.length}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2">
                          <Label className="text-xs text-muted-foreground">
                            Items per pagina
                          </Label>
                          <Select
                            value={String(drinkTablePageSize)}
                            onValueChange={(value: string) => {
                              const next = Number(value);
                              if (!Number.isNaN(next) && next > 0) {
                                setDrinkTablePageSize(next);
                              }
                            }}
                          >
                            <SelectTrigger className="h-8 w-[84px]">
                              <SelectValue placeholder="10" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="5">5</SelectItem>
                              <SelectItem value="10">10</SelectItem>
                              <SelectItem value="15">15</SelectItem>
                              <SelectItem value="30">30</SelectItem>
                              <SelectItem value="50">50</SelectItem>
                              <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={drinkTablePage <= 0}
                          onClick={() =>
                            setDrinkTablePage((current) => Math.max(0, current - 1))
                          }
                        >
                          Vorige
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={drinkTablePage + 1 >= drinkTableTotalPages}
                          onClick={() =>
                            setDrinkTablePage((current) =>
                              Math.min(drinkTableTotalPages - 1, current + 1),
                            )
                          }
                        >
                          Volgende
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === "analytics" && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
              <MetricCard
                title="Totaal drankjes"
                value={String(drinks.length)}
                hint="Aantal actieve producten"
              />
              <MetricCard
                title="Verkopen"
                value={String(analytics.totalSales)}
                hint="Totale verkochte eenheden"
              />
              <MetricCard
                title="Betaalde orders"
                value={String(analytics.paidOrdersCount)}
                hint="Afgeronde bestellingen"
              />
              <MetricCard
                title="Open bestelling"
                value={formatMoney(analytics.openTotal)}
                hint={`${analytics.openItemsCount} items in kassa`}
              />
              <MetricCard
                title="Totale omzet"
                value={formatMoney(analytics.totalRevenue)}
                hint="Som van betaalde bestellingen"
              />
              <MetricCard
                title="Gem. bestelwaarde"
                value={formatMoney(analytics.avgOrderValue)}
                hint="Gemiddelde per betaalde order"
              />
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Top verkoop per drankje</CardTitle>
                </CardHeader>
                <CardContent className="h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.salesChartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12 }}
                        interval={0}
                        angle={-20}
                        dy={10}
                      />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        formatter={(value: number) => `${value} stuks`}
                        contentStyle={chartTooltipStyle}
                        labelStyle={{ color: "hsl(var(--muted-foreground))" }}
                        itemStyle={{ color: "hsl(var(--foreground))" }}
                        cursor={{ fill: "rgba(148, 163, 184, 0.2)" }}
                      />
                      <Bar
                        dataKey="value"
                        radius={[6, 6, 0, 0]}
                        fill="#22c55e"
                        activeBar={{
                          fill: "#16a34a",
                          stroke: "#86efac",
                          strokeWidth: 1,
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Prijsverschil t.o.v. basis</CardTitle>
                </CardHeader>
                <CardContent className="h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.priceDeltaData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12 }}
                        interval={0}
                        angle={-20}
                        dy={10}
                      />
                      <YAxis />
                      <Tooltip
                        formatter={(value: number) => `EUR ${value.toFixed(2)}`}
                        contentStyle={chartTooltipStyle}
                        labelStyle={{ color: "hsl(var(--muted-foreground))" }}
                        itemStyle={{ color: "hsl(var(--foreground))" }}
                        cursor={{ fill: "rgba(148, 163, 184, 0.2)" }}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {analytics.priceDeltaData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={
                              entry.value > 0
                                ? "#f87171"
                                : entry.value < 0
                                  ? "#34d399"
                                  : "#94a3b8"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top omzetdrankjes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
                      Schatting op basis van huidige prijs x totale verkoop
                    </p>
                    <div className="space-y-2">
                      {analytics.topRevenueDrinks.map((drink) => (
                        <div
                          key={drink.name}
                          className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2"
                        >
                          <p className="truncate text-sm font-medium">
                            {drink.name}
                          </p>
                          <p className="text-sm font-semibold text-primary">
                            EUR {drink.revenueEstimate.toFixed(2)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Verkoop per 15 minuten (laatste 6 uur)</CardTitle>
                </CardHeader>
                <CardContent className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.intervalBuckets}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        formatter={(value: number) => [
                          `${value} drankjes`,
                          "Verkoop",
                        ]}
                        contentStyle={chartTooltipStyle}
                        labelStyle={{ color: "hsl(var(--muted-foreground))" }}
                        itemStyle={{ color: "hsl(var(--foreground))" }}
                        cursor={{ fill: "rgba(148, 163, 184, 0.2)" }}
                      />
                      <Bar
                        dataKey="sales"
                        name="Verkoop"
                        fill="#0ea5e9"
                        radius={[6, 6, 0, 0]}
                        activeBar={{
                          fill: "#0284c7",
                          stroke: "#7dd3fc",
                          strokeWidth: 1,
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Omzet per 15 minuten (laatste 6 uur)</CardTitle>
                </CardHeader>
                <CardContent className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.intervalBuckets}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis
                        tickFormatter={(value: number) =>
                          `EUR ${value.toFixed(0)}`
                        }
                      />
                      <Tooltip
                        formatter={(value: number) => [
                          `EUR ${value.toFixed(2)}`,
                          "Omzet",
                        ]}
                        contentStyle={chartTooltipStyle}
                        labelStyle={{ color: "hsl(var(--muted-foreground))" }}
                        itemStyle={{ color: "hsl(var(--foreground))" }}
                        cursor={{ fill: "rgba(148, 163, 184, 0.2)" }}
                      />
                      <Bar
                        dataKey="revenue"
                        name="Omzet"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        activeBar={{
                          fill: "#d97706",
                          stroke: "#fcd34d",
                          strokeWidth: 1,
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {activeTab === "instellingen" && (
          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-5 w-5 text-primary" />
                  {tr("Instellingen", "Settings")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 lg:grid lg:grid-cols-[220px_1fr] lg:gap-5 lg:space-y-0">
                <div className="space-y-2">
                  <button
                    type="button"
                    className={[
                      "w-full rounded-lg border px-3 py-2 text-left transition",
                      settingsCategory === "markt"
                        ? "border-primary bg-primary/20"
                        : "border-border bg-card hover:border-primary/50",
                    ].join(" ")}
                    onClick={() => setSettingsCategory("markt")}
                  >
                    <p className="text-sm font-semibold">
                      {tr("Marktinstellingen", "Market settings")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tr(
                        "Profielen, valuta en marktdynamiek",
                        "Profiles, currency, and market dynamics",
                      )}
                    </p>
                  </button>
                  <button
                    type="button"
                    className={[
                      "w-full rounded-lg border px-3 py-2 text-left transition",
                      settingsCategory === "thema"
                        ? "border-primary bg-primary/20"
                        : "border-border bg-card hover:border-primary/50",
                    ].join(" ")}
                    onClick={() => setSettingsCategory("thema")}
                  >
                    <p className="text-sm font-semibold">{tr("Thema", "Theme")}</p>
                    <p className="text-xs text-muted-foreground">
                      {tr("Kleuren en stijl", "Colors and style")}
                    </p>
                  </button>
                </div>

                <div className="space-y-4">
                  {settingsCategory === "markt" && (
                    <>
                      <div className="rounded-lg border border-border/70 bg-muted/20 p-4">
                        <p className="text-sm font-semibold">
                          Kies een profiel
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Geen cijfers invullen nodig. Klik op een profiel en
                          het is meteen actief.
                        </p>
                      </div>

                      <div className="grid gap-3 md:grid-cols-3">
                        <button
                          type="button"
                          className={[
                            "rounded-xl border p-4 text-left transition",
                            selectedPreset === "rustig"
                              ? "border-primary bg-primary/20"
                              : "border-border bg-card hover:border-primary/50 hover:bg-primary/10",
                          ].join(" ")}
                          onClick={() => applyPresetInstant("rustig")}
                        >
                          <span className="block">
                            <span className="block font-semibold">Rustig</span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              Zeer stabiel, minimale schommelingen.
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className={[
                            "rounded-xl border p-4 text-left transition",
                            selectedPreset === "normaal"
                              ? "border-primary bg-primary/20"
                              : "border-border bg-card hover:border-primary/50 hover:bg-primary/10",
                          ].join(" ")}
                          onClick={() => applyPresetInstant("normaal")}
                        >
                          <span className="block">
                            <span className="block font-semibold">Normaal</span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              Gebalanceerd voor de meeste avonden.
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className={[
                            "rounded-xl border p-4 text-left transition",
                            selectedPreset === "volatiel"
                              ? "border-primary bg-primary/20"
                              : "border-border bg-card hover:border-primary/50 hover:bg-primary/10",
                          ].join(" ")}
                          onClick={() => applyPresetInstant("volatiel")}
                        >
                          <span className="block">
                            <span className="block font-semibold">
                              Volatiel
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              Meer beweging en sneller veranderende prijzen.
                            </span>
                          </span>
                        </button>
                      </div>
                    </>
                  )}

                  {settingsCategory === "markt" && (
                    <>
                      <div className="rounded-lg border border-border/70 bg-muted/20 p-4">
                        <p className="text-sm font-semibold">
                          Valuta & betaling
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Kies hoe bedragen op schermen verschijnen en hoe
                          totaal wordt afgerond bij Markeer als betaald.
                        </p>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="cfg-rounding">
                            Afronding bij betaling (Markeer als betaald)
                          </Label>
                          <Select
                            value={configDraft.paymentRoundingStep}
                            onValueChange={(value: string) =>
                              updateConfigDraft({
                                paymentRoundingStep: value,
                              })
                            }
                          >
                            <SelectTrigger id="cfg-rounding">
                              <SelectValue placeholder="Kies afronding" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="0.05">0.05</SelectItem>
                              <SelectItem value="0.10">0.10</SelectItem>
                              <SelectItem value="0.50">0.50</SelectItem>
                              <SelectItem value="1.00">1.00</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-currency">Valuta</Label>
                          <Select
                            value={configDraft.currencyCode}
                            onValueChange={(value: string) => {
                              const code = value as
                                | "EUR"
                                | "USD"
                                | "GBP"
                                | "OTHER";

                              updateConfigDraft({
                                currencyCode: code,
                                currencySymbol:
                                  code === "EUR"
                                    ? "€"
                                    : code === "USD"
                                      ? "$"
                                      : code === "GBP"
                                        ? "£"
                                        : configDraft.currencySymbol,
                              });
                            }}
                          >
                            <SelectTrigger id="cfg-currency">
                              <SelectValue placeholder="Kies valuta" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="EUR">Euro (EUR)</SelectItem>
                              <SelectItem value="USD">Dollar (USD)</SelectItem>
                              <SelectItem value="GBP">Pond (GBP)</SelectItem>
                              <SelectItem value="OTHER">
                                Andere valuta
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {configDraft.currencyCode === "OTHER" && (
                          <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="cfg-currency-symbol">
                              Symbool of code voor andere valuta
                            </Label>
                            <Input
                              id="cfg-currency-symbol"
                              value={configDraft.currencySymbol}
                              onChange={(event) =>
                                updateConfigDraft({
                                  currencySymbol: event.target.value,
                                })
                              }
                              placeholder="Bijv. CHF, SEK, DKK"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end border-t border-border/70 pt-3">
                        <Button type="button" onClick={saveValutaSettings}>
                          Valuta-instellingen opslaan
                        </Button>
                      </div>
                    </>
                  )}

                  {settingsCategory === "markt" && (
                    <>
                      <div className="rounded-lg border border-border/70 bg-muted/20 p-4">
                        <p className="text-sm font-semibold">
                          Geavanceerde marktinstellingen
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Deze waarden zijn optioneel en fijn voor admins die de
                          marktdynamiek nauwkeurig willen afstellen.
                        </p>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="cfg-bump">
                            Prijsstijging bij verkoop (%)
                          </Label>
                          <Input
                            id="cfg-bump"
                            type="number"
                            min={0}
                            max={20}
                            step={0.1}
                            value={configDraft.bumpPercent}
                            onChange={(event) =>
                              updateConfigDraft({
                                bumpPercent: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-decay">
                            Terugval per minuut (%)
                          </Label>
                          <Input
                            id="cfg-decay"
                            type="number"
                            min={0}
                            max={20}
                            step={0.1}
                            value={configDraft.decayPercentPerMinute}
                            onChange={(event) =>
                              updateConfigDraft({
                                decayPercentPerMinute: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-fluctuation-chance">
                            Kans op random beweging per tick (%)
                          </Label>
                          <Input
                            id="cfg-fluctuation-chance"
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            value={configDraft.fluctuationChance}
                            onChange={(event) =>
                              updateConfigDraft({
                                fluctuationChance: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-fluctuation-volatility">
                            Random beweging grootte (%)
                          </Label>
                          <Input
                            id="cfg-fluctuation-volatility"
                            type="number"
                            min={0}
                            max={20}
                            step={0.1}
                            value={configDraft.fluctuationVolatility}
                            onChange={(event) =>
                              updateConfigDraft({
                                fluctuationVolatility: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-cross-drop">
                            Daling andere drankjes bij verkoop (%)
                          </Label>
                          <Input
                            id="cfg-cross-drop"
                            type="number"
                            min={0}
                            max={20}
                            step={0.1}
                            value={configDraft.crossDrinkDropPercent}
                            onChange={(event) =>
                              updateConfigDraft({
                                crossDrinkDropPercent: event.target.value,
                              })
                            }
                          />
                          <div className="flex flex-wrap gap-2 pt-1">
                            {[
                              "0.50",
                              "0.80",
                              "1.20",
                              "1.50",
                              "2.00",
                              "2.50",
                              "3.50",
                            ].map((value) => (
                              <Button
                                key={value}
                                type="button"
                                size="sm"
                                variant={
                                  configDraft.crossDrinkDropPercent === value
                                    ? "default"
                                    : "outline"
                                }
                                onClick={() =>
                                  updateConfigDraft({
                                    crossDrinkDropPercent: value,
                                  })
                                }
                              >
                                {value}%
                              </Button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cfg-tick">
                            Update interval (seconden)
                          </Label>
                          <Input
                            id="cfg-tick"
                            type="number"
                            min={15}
                            max={300}
                            step={5}
                            value={configDraft.decayTickSeconds}
                            onChange={(event) =>
                              updateConfigDraft({
                                decayTickSeconds: event.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="flex justify-end border-t border-border/70 pt-3">
                        <Button type="button" onClick={saveAdvancedSettings}>
                          Geavanceerde waarden opslaan
                        </Button>
                      </div>

                      <div className="rounded-lg border border-red-500/35 bg-red-500/10 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="text-sm font-semibold text-red-200">
                              Alles resetten
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Verwijdert alle drankjes, bestellingen,
                              prijshistoriek en lokale app-cache.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="destructive"
                            className="gap-2"
                            onClick={() => setResetConfirmStep(1)}
                          >
                            <Trash2 className="h-4 w-4" />
                            Reset alles
                          </Button>
                        </div>
                      </div>
                    </>
                  )}

                  {settingsCategory === "thema" && (
                    <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-4">
                      <p className="text-sm font-semibold">
                        {tr("Thema en stijl", "Theme and style")}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {tr(
                          "Kies kleuren, achtergrondstijl en hoeken van de interface.",
                          "Pick colors, background style, and interface corners.",
                        )}
                      </p>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {tr("Taal", "Language")}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {LANGUAGE_OPTIONS.map((option) => (
                            <button
                              key={option.code}
                              type="button"
                              className={[
                                "rounded-lg border px-3 py-2 text-sm text-left transition",
                                language === option.code
                                  ? "border-primary bg-primary/20"
                                  : "border-border hover:border-primary/50",
                              ].join(" ")}
                              onClick={() => setLanguage(option.code)}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {tr("Kleurmodus", "Color mode")}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              uiMode === "dark"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setUiMode("dark")}
                          >
                            {tr("Donker", "Dark")}
                          </button>
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              uiMode === "light"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setUiMode("light")}
                          >
                            {tr("Licht", "Light")}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {tr("Accentkleur", "Accent color")}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "amber"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("amber")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#f59e0b]" />
                            Amber
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "emerald"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("emerald")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#10b981]" />
                            Emerald
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "sky"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("sky")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#0ea5e9]" />
                            Sky
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "rose"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("rose")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#f43f5e]" />
                            Rose
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "orange"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("orange")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#f97316]" />
                            Orange
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "teal"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("teal")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#14b8a6]" />
                            Teal
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "indigo"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("indigo")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#6366f1]" />
                            Indigo
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "lime"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("lime")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#84cc16]" />
                            Lime
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "violet"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("violet")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#8b5cf6]" />
                            Violet
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "cyan"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("cyan")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#06b6d4]" />
                            Cyan
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "red"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("red")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#ef4444]" />
                            Red
                          </button>
                          <button
                            type="button"
                            className={[
                              "flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                              themeChoice === "fuchsia"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeChoice("fuchsia")}
                          >
                            <span className="h-4 w-4 rounded-full bg-[#d946ef]" />
                            Fuchsia
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {tr("Achtergrondstijl", "Surface style")}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              themeSurface === "midnight"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeSurface("midnight")}
                          >
                            Midnight
                          </button>
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              themeSurface === "slate"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeSurface("slate")}
                          >
                            Slate
                          </button>
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              themeSurface === "graphite"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setThemeSurface("graphite")}
                          >
                            Graphite
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {tr("Hoekstijl", "Corner style")}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              radiusChoice === "soft"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setRadiusChoice("soft")}
                          >
                            Soft
                          </button>
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              radiusChoice === "round"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setRadiusChoice("round")}
                          >
                            Round
                          </button>
                          <button
                            type="button"
                            className={[
                              "rounded-lg border px-3 py-2 text-sm text-left transition",
                              radiusChoice === "pill"
                                ? "border-primary bg-primary/20"
                                : "border-border hover:border-primary/50",
                            ].join(" ")}
                            onClick={() => setRadiusChoice("pill")}
                          >
                            Pill
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{settingsTips[settingsCategory].title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>{settingsTips[settingsCategory].description}</p>
                {settingsTips[settingsCategory].tips.map((tip) => (
                  <p key={tip}>{tip}</p>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      <Dialog open={isAddDrinkDialogOpen} onOpenChange={setIsAddDrinkDialogOpen}>
        <DialogContent className="space-y-5 sm:max-w-lg">
          <DialogHeader className="space-y-2">
            <DialogTitle>Drank toevoegen</DialogTitle>
            <DialogDescription>
              Voeg een nieuw drankje toe aan het assortiment.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onAddDrink}>
            <div className="space-y-2">
              <Label htmlFor="dialog-drink-name">Naam drankje</Label>
              <Input
                id="dialog-drink-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Bijv: Aperol Spritz"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dialog-base-price">Basisprijs ({currencyLabel})</Label>
              <Input
                id="dialog-base-price"
                type="number"
                min={0.1}
                step={0.05}
                value={basePrice}
                onChange={(event) => setBasePrice(event.target.value)}
              />
            </div>
            <div className="space-y-3">
              <Label>Afbeelding</Label>
              <div className="flex items-center gap-3">
                {selectedImageUrl ? (
                  <img
                    src={selectedImageUrl}
                    alt="Geselecteerde afbeelding"
                    className="h-16 w-16 rounded-md border border-border/70 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-border/70 text-xs text-muted-foreground">
                    Geen
                  </div>
                )}
                <div className="flex flex-1 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 gap-2"
                    onClick={openImageDialog}
                  >
                    <ImagePlus className="h-4 w-4" />
                    Kies afbeelding
                  </Button>
                  {selectedImageUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedImageUrl(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddDrinkDialogOpen(false)}
              >
                Annuleer
              </Button>
              <Button type="submit" className="gap-2">
                <Plus className="h-4 w-4" />
                Voeg drankje toe
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isPayDialogOpen} onOpenChange={setIsPayDialogOpen}>
        <DialogContent className="space-y-5 sm:max-w-xl">
          <DialogHeader className="space-y-2">
            <DialogTitle>Bestelling afronden en betalen?</DialogTitle>
            <DialogDescription>
              Deze betaling voert de verkoopimpact meteen door in de
              marktprijzen.
            </DialogDescription>
          </DialogHeader>

          {paymentPreview && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Bestelling
                </p>
                <p className="text-sm font-semibold">
                  {paymentPreview.orderLabel}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {paymentPreview.itemCount} items in {paymentPreview.lineCount}{" "}
                  regels
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Totaal nu
                </p>
                <p className="text-sm font-semibold">
                  {formatMoney(paymentPreview.originalTotal)}
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Totaal na afronding
                </p>
                <p className="text-sm font-semibold">
                  {formatMoney(paymentPreview.roundedTotal)}
                </p>
                <p
                  className={[
                    "mt-1 text-xs",
                    paymentPreview.roundingDelta > 0
                      ? "text-amber-500"
                      : paymentPreview.roundingDelta < 0
                        ? "text-emerald-500"
                        : "text-muted-foreground",
                  ].join(" ")}
                >
                  {paymentPreview.roundingDelta > 0
                    ? `+${formatMoney(paymentPreview.roundingDelta)} afronding omhoog`
                    : paymentPreview.roundingDelta < 0
                      ? `-${formatMoney(Math.abs(paymentPreview.roundingDelta))} afronding omlaag`
                      : "Geen afrondingsverschil"}
                </p>
              </div>
            </div>
          )}

          {paymentPreview && paymentPreview.priceChanges.length > 0 && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-4">
              <p className="text-sm font-semibold">Verwachte nieuwe prijzen</p>
              <div className="space-y-2 text-sm">
                {paymentPreview.priceChanges.map((change) => (
                  <div
                    key={change.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border/40 px-2 py-1.5"
                  >
                    <span className="min-w-0 truncate">
                      {change.name}
                      <span className="ml-1 text-xs text-muted-foreground">
                        x{change.quantity}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="text-muted-foreground">
                        {formatMoney(change.before)} -&gt;{" "}
                        {formatMoney(change.after)}
                      </span>
                      <span
                        className={[
                          "ml-2 font-semibold",
                          change.delta > 0
                            ? "text-red-500"
                            : change.delta < 0
                              ? "text-emerald-500"
                              : "text-muted-foreground",
                        ].join(" ")}
                      >
                        {change.delta > 0 ? "+" : ""}
                        {formatMoney(change.delta)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter className="mt-1 border-t border-border/70 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPayDialogOpen(false)}
            >
              Annuleer
            </Button>
            <Button type="button" onClick={confirmPayOrder}>
              Bevestig betaling
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCrashDialogOpen} onOpenChange={setIsCrashDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {tr("Stock crash starten?", "Start stock crash?")}
            </DialogTitle>
            <DialogDescription>
              {tr(
                "De prijzen zakken geleidelijk richting hun minimum en blijven daar schommelen tot je de crash stopt. Na het stoppen herstelt de markt versneld, zonder terug te springen naar de basisprijs.",
                "Prices will gradually drop near their minimum and keep moving there until you stop the crash. After stopping, the market recovers faster without jumping back to base price.",
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCrashDialogOpen(false)}
            >
              {tr("Annuleer", "Cancel")}
            </Button>
            <Button type="button" onClick={confirmStartStockCrash}>
              {tr("Start crash", "Start crash")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={resetConfirmStep > 0}
        onOpenChange={(open) => {
          if (!open) {
            setResetConfirmStep(0);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {resetConfirmStep === 1
                ? tr("Alles resetten?", "Reset everything?")
                : tr("Laatste bevestiging", "Final confirmation")}
            </DialogTitle>
            <DialogDescription>
              {resetConfirmStep === 1
                ? tr(
                    "Dit verwijdert alle drankjes, bestellingen, prijshistoriek en lokale app-cache.",
                    "This removes all drinks, orders, price history, and local app cache.",
                  )
                : tr(
                    "Deze actie kan niet ongedaan gemaakt worden. Bevestig nog een keer om volledig opnieuw te beginnen.",
                    "This cannot be undone. Confirm one more time to start over completely.",
                  )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetConfirmStep(0)}
            >
              {tr("Annuleer", "Cancel")}
            </Button>
            {resetConfirmStep === 1 ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setResetConfirmStep(2)}
              >
                {tr("Ik begrijp het", "I understand")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={() => void resetEverything()}
              >
                {tr("Definitief wissen", "Clear permanently")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Drankje verwijderen?</DialogTitle>
            <DialogDescription>
              {`Je staat op het punt ${confirmAction?.payload.name ?? "dit drankje"} te verwijderen. Deze actie kan niet ongedaan worden gemaakt.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmAction(null)}
            >
              Annuleer
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDialogAction}
            >
              Bevestig verwijderen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isPaidOrdersOverviewOpen}
        onOpenChange={setIsPaidOrdersOverviewOpen}
      >
        <DialogContent className="space-y-5 sm:max-w-2xl">
          <DialogHeader className="space-y-2">
            <DialogTitle>Volledig overzicht betaalde bestellingen</DialogTitle>
            <DialogDescription>
              Alle betaalde orders. Klik op een order om de details te zien.
            </DialogDescription>
          </DialogHeader>

          <div className="modern-scrollbar max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {allPaidOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nog geen betaalde bestellingen.
              </p>
            ) : (
              allPaidOrders.map((order) => (
                <button
                  type="button"
                  key={order.id}
                  className="w-full rounded-lg border border-border/70 bg-card px-4 py-3 text-left transition hover:border-primary/60 hover:bg-primary/10"
                  onClick={() => {
                    setReopenOverviewAfterOrderDetails(true);
                    setSelectedPaidOrder(order);
                    setIsPaidOrdersOverviewOpen(false);
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {order.label}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {order.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        )}{" "}
                        items
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-primary">
                        {formatMoney(order.total)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {new Date(order.updatedAt).toLocaleString(locale, {
                          hour12: false,
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPaidOrdersOverviewOpen(false)}
            >
              Sluiten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedPaidOrder)}
        onOpenChange={(open) => {
          if (!open) {
            closePaidOrderDetails();
          }
        }}
      >
        <DialogContent className="space-y-5 sm:max-w-xl">
          <DialogHeader className="space-y-2">
            <DialogTitle>
              {selectedPaidOrder?.label ?? "Bestellingsdetails"}
            </DialogTitle>
            <DialogDescription>
              {selectedPaidOrder
                ? `Betaald op ${new Date(
                    selectedPaidOrder.updatedAt,
                  ).toLocaleString(locale, {
                    hour12: false,
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedPaidOrder && (
            <div className="space-y-4">
              <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1">
                {selectedPaidOrder.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Deze bestelling bevat geen items.
                  </p>
                ) : (
                  selectedPaidOrder.items.map((item) => (
                    <div
                      key={item.drinkId}
                      className="flex items-center justify-between rounded-md border border-border/70 px-4 py-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-medium">{item.drinkName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.quantity} x {formatMoney(item.unitPrice)}
                        </p>
                      </div>
                      <p className="text-sm font-semibold">
                        {formatMoney(item.quantity * item.unitPrice)}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-border/70 pt-4">
                <p className="text-sm font-semibold">Totaal</p>
                <p className="text-lg font-bold text-primary">
                  {formatMoney(selectedPaidOrder.total)}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={closePaidOrderDetails}
            >
              Sluiten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isImageDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-5xl rounded-xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <p className="text-lg font-semibold">Kies een afbeelding</p>
                <p className="text-sm text-muted-foreground">
                  Zoek in stockafbeeldingen, plak een Google-image URL of kies
                  een lokaal bestand.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsImageDialogOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid gap-4 p-5 lg:grid-cols-[1.4fr_1fr]">
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    value={imageQuery}
                    onChange={(event) => setImageQuery(event.target.value)}
                    placeholder="Zoekterm, bv. mojito, beer, cola"
                  />
                  <Button
                    type="button"
                    className="gap-2"
                    onClick={() => void runImageSearch()}
                    disabled={isSearchingImages}
                  >
                    <Search className="h-4 w-4" />
                    {isSearchingImages ? "Zoeken..." : "Zoek"}
                  </Button>
                </div>

                {imageSearchError && (
                  <p className="text-sm text-red-500">{imageSearchError}</p>
                )}

                <div className="grid max-h-[360px] grid-cols-2 gap-3 overflow-y-auto pr-1 md:grid-cols-3">
                  {imageResults.map((imageUrl) => {
                    const isActive = selectedImageUrl === imageUrl;
                    return (
                      <button
                        key={imageUrl}
                        type="button"
                        onClick={() => setSelectedImageUrl(imageUrl)}
                        className={[
                          "overflow-hidden rounded-lg border transition",
                          isActive
                            ? "border-primary ring-2 ring-primary/45"
                            : "border-border hover:border-primary/60",
                        ].join(" ")}
                      >
                        <img
                          src={imageUrl}
                          alt="Zoekresultaat"
                          className="h-28 w-full object-cover"
                          loading="lazy"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 rounded-lg border border-border/80 bg-muted/30 p-4">
                <div className="space-y-2">
                  <Label>Afbeelding URL (bv. Google images direct link)</Label>
                  <Input
                    value={customImageUrl}
                    onChange={(event) => setCustomImageUrl(event.target.value)}
                    placeholder="https://..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!isValidImageUrl(customImageUrl)) {
                        setImageSearchError(
                          "Gebruik een geldige image URL (http, https of data:image).",
                        );
                        return;
                      }

                      setSelectedImageUrl(customImageUrl.trim());
                      setImageSearchError(null);
                    }}
                  >
                    Gebruik URL
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label>Upload vanaf toestel</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(event) => void onPickDeviceImage(event)}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    Kies bestand
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label>Preview</Label>
                  {selectedImageUrl ? (
                    <img
                      src={selectedImageUrl}
                      alt="Preview"
                      className="h-36 w-full rounded-md border border-border object-cover"
                    />
                  ) : (
                    <div className="flex h-36 items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
                      Nog geen afbeelding gekozen
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setSelectedImageUrl(null);
                      setCustomImageUrl("");
                    }}
                  >
                    Leegmaken
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setIsImageDialogOpen(false)}
                    disabled={!selectedImageUrl}
                  >
                    Gebruik deze afbeelding
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function applySaleImpact(
  drinks: Drink[],
  soldDrinkId: string,
  config: MarketConfig,
  now: number,
  protectedDrinkIds: ReadonlySet<string> = new Set(),
) {
  return drinks.map((drink) =>
    drink.id === soldDrinkId
      ? registerSale(drink, config, now)
      : protectedDrinkIds.has(drink.id)
        ? drink
        : lowerAfterOtherSale(drink, config, now),
  );
}

function simulateOrderPayment(
  drinks: Drink[],
  order: Order,
  config: MarketConfig,
  crashActive: boolean,
) {
  if (crashActive) {
    return drinks;
  }

  const protectedDrinkIds = new Set(
    order.items.filter((item) => item.quantity > 0).map((item) => item.drinkId),
  );

  let simulated = drinks;
  let saleOffset = 0;

  for (const item of order.items) {
    if (item.quantity <= 0) {
      continue;
    }

    for (let count = 0; count < item.quantity; count += 1) {
      simulated = applySaleImpact(
        simulated,
        item.drinkId,
        config,
        order.updatedAt + saleOffset,
        protectedDrinkIds,
      );
      saleOffset += 1;
    }
  }

  return simulated;
}

function SidebarButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition",
        active
          ? "bg-primary/15 font-semibold text-primary"
          : "text-slate-300 hover:bg-muted hover:text-foreground",
      ].join(" ")}
    >
      {icon}
      {label}
    </button>
  );
}

function MetricCard({
  title,
  value,
  hint,
}: {
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-black text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function isValidImageUrl(value: string) {
  const normalized = value.trim();
  if (!normalized) {
    return false;
  }

  if (normalized.startsWith("data:image/")) {
    return true;
  }

  return /^https?:\/\//i.test(normalized);
}

function clearAppLocalStorage() {
  if (typeof window === "undefined") {
    return;
  }

  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith("beursfuif.")) {
      window.localStorage.removeItem(key);
    }
  }
}

async function clearAppCaches() {
  if (typeof window === "undefined" || !("caches" in window)) {
    return;
  }

  const cacheNames = await window.caches.keys();
  await Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName)));
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Kon afbeelding niet lezen."));
    reader.readAsDataURL(file);
  });
}
