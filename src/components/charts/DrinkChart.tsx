import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Drink } from "@/types/market";

export function DrinkChart({
  drink,
  heightClassName = "h-80",
  extendToTimestamp,
  windowMs = 60 * 60 * 1000,
}: {
  drink: Drink;
  heightClassName?: string;
  extendToTimestamp?: number;
  windowMs?: number;
}) {
  const data = useMemo(() => {
    const endTimestamp = extendToTimestamp ?? Date.now();
    const startTimestamp = endTimestamp - windowMs;
    const sortedHistory = [...drink.history].sort(
      (a, b) => a.timestamp - b.timestamp,
    );
    const pointBeforeWindow = [...sortedHistory]
      .reverse()
      .find((item) => item.timestamp < startTimestamp);
    const pointsInWindow = sortedHistory.filter(
      (item) => item.timestamp >= startTimestamp && item.timestamp <= endTimestamp,
    );
    const scopedHistory = pointBeforeWindow
      ? [
          {
            timestamp: startTimestamp,
            price: pointBeforeWindow.price,
          },
          ...pointsInWindow,
        ]
      : pointsInWindow;

    const mapped = scopedHistory.map((item) => ({
      ...item,
      label: new Date(item.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    }));

    if (mapped.length === 0 || !extendToTimestamp) {
      return mapped;
    }

    const lastPoint = mapped[mapped.length - 1];
    if (!lastPoint) {
      return mapped;
    }

    if (extendToTimestamp > lastPoint.timestamp + 1000) {
      mapped.push({
        timestamp: extendToTimestamp,
        price: lastPoint.price,
        label: new Date(extendToTimestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
      });
    }

    return mapped;
  }, [drink.history, extendToTimestamp, windowMs]);

  const xDomain = useMemo(() => {
    const endTimestamp = extendToTimestamp ?? Date.now();
    return [endTimestamp - windowMs, endTimestamp] as const;
  }, [extendToTimestamp, windowMs]);

  const isOverBase = drink.currentPrice > drink.basePrice;
  const isUnderBase = drink.currentPrice < drink.basePrice;
  const strokeColor = isOverBase
    ? "#f87171"
    : isUnderBase
      ? "#34d399"
      : "#cbd5e1";
  const gradientId = `price-${drink.id}-${
    isOverBase ? "over-base" : isUnderBase ? "under-base" : "at-base"
  }`;

  const [yMin, yMax] = useMemo(() => {
    const minPrice = Math.min(drink.basePrice, drink.minPrice);
    const maxPrice = Math.max(drink.basePrice, drink.maxPrice);
    const padding = Math.max((maxPrice - minPrice) * 0.15, 0.1);
    return [
      Number(Math.max(0, minPrice - padding).toFixed(2)),
      Number((maxPrice + padding).toFixed(2)),
    ];
  }, [drink.basePrice, drink.maxPrice, drink.minPrice]);

  return (
    <div className={`${heightClassName} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ left: 0, right: 0, top: 10, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.7} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.08} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="timestamp"
            type="number"
            domain={[xDomain[0], xDomain[1]]}
            tick={{ fontSize: 14, fill: "hsl(var(--muted-foreground))" }}
            minTickGap={20}
            tickFormatter={(value: number) =>
              new Date(value).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })
            }
          />
          <YAxis
            tick={{ fontSize: 14, fill: "hsl(var(--muted-foreground))" }}
            width={56}
            domain={[yMin, yMax]}
            tickFormatter={(value: number) => value.toFixed(2)}
          />
          <Tooltip
            formatter={(value: number) => [
              `EUR ${value.toFixed(2)}`,
              value > drink.basePrice
                ? "Boven basis"
                : value < drink.basePrice
                  ? "Onder basis"
                  : "Op basis",
            ]}
            labelFormatter={(label) =>
              `Tijd ${new Date(Number(label)).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              })}`
            }
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: "10px",
            }}
            itemStyle={{ color: "hsl(var(--foreground))" }}
            labelStyle={{ color: "hsl(var(--muted-foreground))" }}
          />
          <ReferenceLine
            y={drink.basePrice}
            stroke="#cbd5e1"
            strokeDasharray="6 4"
            strokeOpacity={0.9}
            ifOverflow="extendDomain"
            label={{
              value: `Basis EUR ${drink.basePrice.toFixed(2)}`,
              position: "insideTopRight",
              fill: "#cbd5e1",
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="price"
            stroke={strokeColor}
            strokeWidth={4}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
