import * as d3 from 'd3';
import { BarChart3, Globe2, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PersistedOrder } from '@/lib/firestoreStore';
import { formatMoney } from '@/lib/money';

// Preserve d3-transition prototype side effect against Vite/Rollup tree-shaking
void d3.transition;

type CatalogRow = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brand: string | null;
  category: string | null;
  price_eur: number;
  compare_at_price_eur: number | null;
  stock_qty: number;
};

type Timeframe = 7 | 30 | 90;
type TrendMetric = 'revenue' | 'orders';
type CompoundMetric = 'revenue' | 'units';
type BarSource = 'sales' | 'catalogue';

type DailyPoint = {
  date: Date;
  label: string;
  revenue: number;
  paidRevenue: number;
  orders: number;
};

type CompoundDatum = {
  key: string;
  name: string;
  sublabel: string;
  revenue: number;
  units: number;
  ordersCount: number;
  sharePct: number;
};

function parseOrderDate(ts?: { seconds: number } | string | null): Date | null {
  if (!ts) return null;
  const d = typeof ts === 'string' ? new Date(ts) : new Date(ts.seconds * 1000);
  return Number.isNaN(d.getTime()) ? null : d;
}

function truncateLabel(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1).trimEnd()}…` : text;
}

function useContainerWidth(ref: React.RefObject<HTMLDivElement | null>, fallback = 640): number {
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

export function AdminAnalyticsCharts({
  orders,
  catalogProducts,
}: {
  orders: PersistedOrder[];
  catalogProducts: CatalogRow[];
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>(30);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('revenue');
  const [compoundMetric, setCompoundMetric] = useState<CompoundMetric>('revenue');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [barSource, setBarSource] = useState<BarSource>(orders.length > 0 ? 'sales' : 'catalogue');

  const trendWrapRef = useRef<HTMLDivElement | null>(null);
  const trendSvgRef = useRef<SVGSVGElement | null>(null);
  const barWrapRef = useRef<HTMLDivElement | null>(null);
  const barSvgRef = useRef<SVGSVGElement | null>(null);

  const trendWidth = useContainerWidth(trendWrapRef, 600);
  const barWidth = useContainerWidth(barWrapRef, 600);

  const [trendTooltip, setTrendTooltip] = useState<{
    x: number;
    y: number;
    point: DailyPoint;
  } | null>(null);

  const [barTooltip, setBarTooltip] = useState<{
    x: number;
    y: number;
    datum: CompoundDatum;
  } | null>(null);

  useEffect(() => {
    if (orders.length > 0 && barSource === 'catalogue') {
      setBarSource('sales');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders.length]);

  const availableCountries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      const cc = (o.destinationCountry || 'EU').toUpperCase();
      counts.set(cc, (counts.get(cc) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([code, count]) => ({ code, count }));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (countryFilter === 'ALL') return orders;
    return orders.filter((o) => (o.destinationCountry || '').toUpperCase() === countryFilter);
  }, [orders, countryFilter]);

  const dailySeries = useMemo<DailyPoint[]>(() => {
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    const start = new Date(end);
    start.setDate(start.getDate() - (timeframe - 1));

    const buckets = new Map<string, DailyPoint>();
    for (let i = 0; i < timeframe; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      buckets.set(iso, {
        date: d,
        label: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(d),
        revenue: 0,
        paidRevenue: 0,
        orders: 0,
      });
    }

    for (const order of filteredOrders) {
      const dt = parseOrderDate(order.createdAt);
      if (!dt) continue;
      dt.setHours(0, 0, 0, 0);
      const iso = dt.toISOString().slice(0, 10);
      const bucket = buckets.get(iso);
      if (!bucket) continue;
      const amt = Number(order.totalAmount || 0) || 0;
      bucket.revenue += amt;
      if (order.paymentStatus === 'PAID' || order.status === 'PAID' || order.status === 'DISPATCHED' || order.status === 'DELIVERED') {
        bucket.paidRevenue += amt;
      }
      bucket.orders += 1;
    }

    return Array.from(buckets.values());
  }, [filteredOrders, timeframe]);

  const periodTotals = useMemo(() => {
    const totalRevenue = dailySeries.reduce((s, d) => s + d.revenue, 0);
    const totalPaid = dailySeries.reduce((s, d) => s + d.paidRevenue, 0);
    const totalOrders = dailySeries.reduce((s, d) => s + d.orders, 0);
    const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    return { totalRevenue, totalPaid, totalOrders, aov };
  }, [dailySeries]);

  const topCompounds = useMemo<CompoundDatum[]>(() => {
    if (barSource === 'sales') {
      const map = new Map<string, { name: string; sku: string; revenue: number; units: number; ordersCount: number }>();
      for (const order of filteredOrders) {
        const seenInOrder = new Set<string>();
        for (const item of order.items || []) {
          const key = item.sku || item.name;
          const prev = map.get(key) ?? {
            name: item.name,
            sku: item.sku || 'SKU',
            revenue: 0,
            units: 0,
            ordersCount: 0,
          };
          const qty = Math.max(1, Number(item.quantity || 1));
          const line = Number(item.lineTotal || 0) || 0;
          prev.revenue += line;
          prev.units += qty;
          if (!seenInOrder.has(key)) {
            prev.ordersCount += 1;
            seenInOrder.add(key);
          }
          map.set(key, prev);
        }
      }

      const list = Array.from(map.entries()).map(([key, v]) => ({
        key,
        name: v.name,
        sublabel: v.sku,
        revenue: v.revenue,
        units: v.units,
        ordersCount: v.ordersCount,
        sharePct: 0,
      }));
      const totalMetric = list.reduce((s, item) => s + (compoundMetric === 'revenue' ? item.revenue : item.units), 0);
      return list
        .sort((a, b) => (compoundMetric === 'revenue' ? b.revenue - a.revenue : b.units - a.units))
        .slice(0, 8)
        .map((item) => ({
          ...item,
          sharePct:
            totalMetric > 0
              ? ((compoundMetric === 'revenue' ? item.revenue : item.units) / totalMetric) * 100
              : 0,
        }));
    }

    // Live catalogue breakdown by category (inventory value & in-stock units across real 466 SKUs)
    const catMap = new Map<string, { revenue: number; units: number; ordersCount: number }>();
    for (const prod of catalogProducts) {
      const cat = prod.category || 'Other';
      const prev = catMap.get(cat) ?? { revenue: 0, units: 0, ordersCount: 0 };
      const stock = Math.max(0, Number(prod.stock_qty || 0));
      prev.revenue += prod.price_eur * stock;
      prev.units += stock;
      prev.ordersCount += 1;
      catMap.set(cat, prev);
    }
    const list = Array.from(catMap.entries()).map(([name, v]) => ({
      key: name,
      name,
      sublabel: `${v.ordersCount} SKUs`,
      revenue: v.revenue,
      units: v.units,
      ordersCount: v.ordersCount,
      sharePct: 0,
    }));
    const totalMetric = list.reduce((s, item) => s + (compoundMetric === 'revenue' ? item.revenue : item.units), 0);
    return list
      .sort((a, b) => (compoundMetric === 'revenue' ? b.revenue - a.revenue : b.units - a.units))
      .slice(0, 8)
      .map((item) => ({
        ...item,
        sharePct:
          totalMetric > 0
            ? ((compoundMetric === 'revenue' ? item.revenue : item.units) / totalMetric) * 100
            : 0,
      }));
  }, [barSource, filteredOrders, catalogProducts, compoundMetric]);

  const paymentMix = useMemo(() => {
    let sepa = 0;
    let crypto = 0;
    let sepaEur = 0;
    let cryptoEur = 0;
    for (const o of filteredOrders) {
      const amt = Number(o.totalAmount || 0) || 0;
      if (o.paymentMethod === 'CRYPTOCURRENCY') {
        crypto += 1;
        cryptoEur += amt;
      } else {
        sepa += 1;
        sepaEur += amt;
      }
    }
    const total = sepa + crypto;
    return {
      sepa,
      crypto,
      sepaEur,
      cryptoEur,
      sepaPct: total > 0 ? Math.round((sepa / total) * 100) : 0,
      cryptoPct: total > 0 ? Math.round((crypto / total) * 100) : 0,
    };
  }, [filteredOrders]);

  // ---------- D3 Area / Line Chart: Revenue Trends ----------
  useEffect(() => {
    const svgEl = trendSvgRef.current;
    if (!svgEl || trendWidth < 200) return;

    const height = 270;
    const margin = { top: 20, right: 18, bottom: 32, left: trendMetric === 'revenue' ? 60 : 40 };
    const innerW = Math.max(120, trendWidth - margin.left - margin.right);
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${trendWidth} ${height}`).attr('width', trendWidth).attr('height', height);

    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'ss-rev-area-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#1e6fd9').attr('stop-opacity', 0.24);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#1e6fd9').attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scaleTime()
      .domain(d3.extent(dailySeries, (d) => d.date) as [Date, Date])
      .range([0, innerW]);

    const yMaxRaw = d3.max(dailySeries, (d) => (trendMetric === 'revenue' ? d.revenue : d.orders)) ?? 0;
    const yMax = yMaxRaw > 0 ? yMaxRaw * 1.18 : trendMetric === 'revenue' ? 100 : 5;
    const y = d3.scaleLinear().domain([0, yMax]).nice(4).range([innerH, 0]);

    // Horizontal gridlines
    g.append('g')
      .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(() => ''))
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').attr('stroke', '#e2e8f0').attr('stroke-dasharray', '3,3'));

    // X Axis
    const tickCount = trendWidth < 420 ? 4 : timeframe === 7 ? 7 : 6;
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(tickCount)
          .tickFormat((d) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(d as Date)),
      )
      .call((sel) => sel.select('.domain').attr('stroke', '#cbd5e1'))
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#64748b')
          .attr('font-size', '11px')
          .attr('font-family', 'JetBrains Mono, ui-monospace, monospace')
          .attr('dy', '1em'),
      );

    // Y Axis
    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .ticks(4)
          .tickFormat((v) => {
            const num = Number(v);
            if (trendMetric === 'orders') return String(Math.round(num));
            return num >= 1000 ? `€${(num / 1000).toFixed(1)}k` : `€${Math.round(num)}`;
          }),
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#64748b')
          .attr('font-size', '11px')
          .attr('font-family', 'JetBrains Mono, ui-monospace, monospace'),
      );

    // Area + Main Line
    const areaGen = d3
      .area<DailyPoint>()
      .x((d) => x(d.date))
      .y0(innerH)
      .y1((d) => y(trendMetric === 'revenue' ? d.revenue : d.orders))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<DailyPoint>()
      .x((d) => x(d.date))
      .y((d) => y(trendMetric === 'revenue' ? d.revenue : d.orders))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(dailySeries).attr('fill', 'url(#ss-rev-area-grad)').attr('d', areaGen);

    const mainPath = g
      .append('path')
      .datum(dailySeries)
      .attr('fill', 'none')
      .attr('stroke', '#1e6fd9')
      .attr('stroke-width', 2.25)
      .attr('d', lineGen);

    const totalLen = mainPath.node()?.getTotalLength() ?? 0;
    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (totalLen > 0 && !prefersReducedMotion && typeof mainPath.transition === 'function') {
      mainPath
        .attr('stroke-dasharray', `${totalLen} ${totalLen}`)
        .attr('stroke-dashoffset', totalLen)
        .transition()
        .duration(450)
        .ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0);
    }

    // Paid revenue overlay (dashed emerald) when viewing revenue
    if (trendMetric === 'revenue' && yMaxRaw > 0) {
      const paidLine = d3
        .line<DailyPoint>()
        .x((d) => x(d.date))
        .y((d) => y(d.paidRevenue))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(dailySeries)
        .attr('fill', 'none')
        .attr('stroke', '#059669')
        .attr('stroke-width', 1.75)
        .attr('stroke-dasharray', '4,4')
        .attr('d', paidLine);
    }

    // Interactive hover guide + dot
    const focusLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#94a3b8')
      .attr('stroke-dasharray', '3,3')
      .style('opacity', 0);

    const focusDot = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#1e6fd9')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .style('opacity', 0);

    const bisect = d3.bisector<DailyPoint, Date>((d) => d.date).center;

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove', function (event: MouseEvent) {
        const [mx] = d3.pointer(event);
        const hoveredDate = x.invert(mx);
        const idx = Math.max(0, Math.min(dailySeries.length - 1, bisect(dailySeries, hoveredDate)));
        const pt = dailySeries[idx];
        const px = x(pt.date);
        const py = y(trendMetric === 'revenue' ? pt.revenue : pt.orders);

        focusLine.attr('x1', px).attr('x2', px).style('opacity', 1);
        focusDot.attr('cx', px).attr('cy', py).style('opacity', 1);
        setTrendTooltip({
          x: margin.left + px,
          y: margin.top + py,
          point: pt,
        });
      })
      .on('mouseleave', () => {
        focusLine.style('opacity', 0);
        focusDot.style('opacity', 0);
        setTrendTooltip(null);
      });
  }, [dailySeries, trendWidth, trendMetric, timeframe]);

  // ---------- D3 Horizontal Bar Chart: Top-Selling Compounds / Live Catalogue ----------
  useEffect(() => {
    const svgEl = barSvgRef.current;
    if (!svgEl || barWidth < 200 || topCompounds.length === 0) return;

    const rowHeight = 34;
    const labelColW = barWidth < 440 ? 115 : 175;
    const margin = { top: 8, right: 78, bottom: 24, left: labelColW };
    const innerW = Math.max(80, barWidth - margin.left - margin.right);
    const innerH = Math.max(120, topCompounds.length * rowHeight);
    const height = innerH + margin.top + margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${barWidth} ${height}`).attr('width', barWidth).attr('height', height);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const getVal = (d: CompoundDatum) => (compoundMetric === 'revenue' ? d.revenue : d.units);
    const maxVal = d3.max(topCompounds, getVal) ?? 1;

    const x = d3.scaleLinear().domain([0, maxVal * 1.08]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(topCompounds.map((d) => d.key))
      .range([0, innerH])
      .padding(0.28);

    // Subtle vertical guides
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(4).tickSize(-innerH).tickFormat(() => ''))
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').attr('stroke', '#f1f5f9'));

    // X axis labels
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(4)
          .tickFormat((v) => {
            const n = Number(v);
            if (compoundMetric === 'units') return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
            return n >= 1000 ? `€${(n / 1000).toFixed(1)}k` : `€${Math.round(n)}`;
          }),
      )
      .call((sel) => sel.select('.domain').attr('stroke', '#e2e8f0'))
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#64748b')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, ui-monospace, monospace'),
      );

    // Y axis compound labels
    const maxChars = barWidth < 440 ? 15 : 24;
    g.append('g')
      .call(
        d3.axisLeft(y).tickFormat((key) => {
          const item = topCompounds.find((c) => c.key === key);
          return truncateLabel(item?.name || key, maxChars);
        }),
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#1e293b')
          .attr('font-size', '11px')
          .attr('font-weight', '600'),
      );

    // Background tracks
    g.selectAll('.bar-track')
      .data(topCompounds)
      .enter()
      .append('rect')
      .attr('class', 'bar-track')
      .attr('x', 0)
      .attr('y', (d) => y(d.key) ?? 0)
      .attr('width', innerW)
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .attr('fill', '#f8fafc');

    // Interactive value bars
    const accentColor = barSource === 'sales' ? '#1e6fd9' : '#059669';
    const hoverColor = barSource === 'sales' ? '#1d4ed8' : '#047857';

    g.selectAll('.bar-value')
      .data(topCompounds)
      .enter()
      .append('rect')
      .attr('class', 'bar-value')
      .attr('x', 0)
      .attr('y', (d) => y(d.key) ?? 0)
      .attr('width', 0)
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .attr('fill', (d, idx) => (idx === 0 ? accentColor : d3.color(accentColor)?.brighter(idx * 0.14).toString() || accentColor))
      .style('cursor', 'pointer')
      .on('mouseenter', function (event: MouseEvent, d) {
        d3.select(this).attr('fill', hoverColor);
        const [mx, my] = d3.pointer(event, svgEl);
        setBarTooltip({ x: mx, y: my, datum: d });
      })
      .on('mousemove', function (event: MouseEvent, d) {
        const [mx, my] = d3.pointer(event, svgEl);
        setBarTooltip({ x: mx, y: my, datum: d });
      })
      .on('mouseleave', function (_event, d) {
        const idx = topCompounds.findIndex((c) => c.key === d.key);
        d3.select(this).attr(
          'fill',
          idx === 0 ? accentColor : d3.color(accentColor)?.brighter(idx * 0.14).toString() || accentColor,
        );
        setBarTooltip(null);
      });

    const prefersReducedBarMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const barsSelection = g.selectAll<SVGRectElement, (typeof topCompounds)[number]>('rect');
    if (!prefersReducedBarMotion && typeof barsSelection.transition === 'function') {
      barsSelection
        .transition()
        .duration(420)
        .ease(d3.easeCubicOut)
        .attr('width', (d) => Math.max(4, x(getVal(d))));
    } else {
      barsSelection.attr('width', (d) => Math.max(4, x(getVal(d))));
    }

    // Direct value labels
    g.selectAll('.bar-label')
      .data(topCompounds)
      .enter()
      .append('text')
      .attr('class', 'bar-label')
      .attr('x', (d) => Math.min(innerW + 6, x(getVal(d)) + 6))
      .attr('y', (d) => (y(d.key) ?? 0) + y.bandwidth() / 2 + 4)
      .attr('fill', '#334155')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('font-family', 'JetBrains Mono, ui-monospace, monospace')
      .text((d) =>
        compoundMetric === 'revenue'
          ? d.revenue >= 1000
            ? `€${(d.revenue / 1000).toFixed(1)}k`
            : `€${d.revenue.toFixed(0)}`
          : `${d.units}`,
      );
  }, [topCompounds, barWidth, compoundMetric, barSource]);

  return (
    <section className="space-y-5">
      {/* Global Country Filter + Summary Strip */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <Globe2 className="h-4 w-4 text-brand" aria-hidden="true" />
            EU Market:
          </span>
          <button
            type="button"
            onClick={() => setCountryFilter('ALL')}
            className={`rounded-md border px-2.5 py-1 font-semibold transition-colors ${
              countryFilter === 'ALL'
                ? 'border-brand bg-blue-50 text-brand'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            All EU ({orders.length})
          </button>
          {availableCountries.slice(0, 6).map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setCountryFilter(c.code)}
              className={`rounded-md border px-2.5 py-1 font-mono font-semibold transition-colors ${
                countryFilter === c.code
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.code} ({c.count})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span>
            Period Avg Order:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatMoney(periodTotals.aov, 'EUR')}
            </strong>
          </span>
          {orders.length > 0 ? (
            <span>
              Crypto Share:{' '}
              <strong className="font-mono tabular-nums text-emerald-700">
                {paymentMix.cryptoPct}%
              </strong>
            </span>
          ) : null}
        </div>
      </div>

      {/* Main Two-Column D3 Charts Grid */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* D3 Revenue Trends Area/Line Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                Revenue Trends · D3
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {trendMetric === 'revenue'
                    ? formatMoney(periodTotals.totalRevenue, 'EUR')
                    : `${periodTotals.totalOrders} orders`}
                </h2>
                {trendMetric === 'revenue' ? (
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                    {formatMoney(periodTotals.totalPaid, 'EUR')} verified paid
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                {([7, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTimeframe(days)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      timeframe === days ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {days}D
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                {(
                  [
                    { key: 'revenue', label: 'EUR' },
                    { key: 'orders', label: 'Orders' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setTrendMetric(m.key)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendMetric === m.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div ref={trendWrapRef} className="relative mt-4 min-h-[270px] w-full">
            <svg ref={trendSvgRef} className="block w-full overflow-visible" />

            {trendTooltip ? (
              <div
                className="pointer-events-none absolute z-20 w-44 rounded-lg border border-slate-200 bg-slate-900/95 p-2.5 text-[11px] text-white shadow-lg"
                style={{
                  left: Math.min(Math.max(8, trendTooltip.x - 88), Math.max(8, trendWidth - 184)),
                  top: Math.max(4, trendTooltip.y - 78),
                }}
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-300">
                  {trendTooltip.point.label}
                </p>
                <p className="mt-1 flex items-center justify-between font-mono tabular-nums">
                  <span className="text-blue-300">Placed</span>
                  <strong>{formatMoney(trendTooltip.point.revenue, 'EUR')}</strong>
                </p>
                <p className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-emerald-300">Verified</span>
                  <strong>{formatMoney(trendTooltip.point.paidRevenue, 'EUR')}</strong>
                </p>
                <p className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-slate-300">Orders</span>
                  <strong>{trendTooltip.point.orders}</strong>
                </p>
              </div>
            ) : null}

            {periodTotals.totalOrders === 0 ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-center shadow-xs">
                  <p className="text-xs font-semibold text-slate-800">
                    No persisted orders in this {timeframe}-day window
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Live EUR curves update automatically as EU orders are placed.
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand" />
              {trendMetric === 'revenue' ? 'Total placed EUR' : 'Orders placed'}
            </span>
            {trendMetric === 'revenue' ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 border-t-2 border-dashed border-emerald-600" />
                Verified paid EUR
              </span>
            ) : null}
          </div>
        </div>

        {/* D3 Horizontal Bar Chart: Top-Selling European Compounds */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {barSource === 'sales' ? 'Top-Selling Compounds · D3' : 'Live EU Catalogue Inventory · D3'}
                </p>
                <h2 className="mt-1 text-base font-bold text-slate-900">
                  {barSource === 'sales'
                    ? countryFilter === 'ALL'
                      ? 'Best performers across Europe'
                      : `Best performers in ${countryFilter}`
                    : 'Top categories by live stock value'}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setBarSource('sales')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    barSource === 'sales' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Order Sales
                </button>
                <button
                  type="button"
                  onClick={() => setBarSource('catalogue')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    barSource === 'catalogue'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Stock Mix
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCompoundMetric('revenue')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    compoundMetric === 'revenue'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  EUR
                </button>
                <button
                  type="button"
                  onClick={() => setCompoundMetric('units')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    compoundMetric === 'units'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Units
                </button>
              </div>
            </div>
          </div>

          <div ref={barWrapRef} className="relative mt-4 min-h-[250px] w-full">
            {topCompounds.length === 0 ? (
              <div className="flex h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                <p className="text-xs font-semibold text-slate-800">
                  No compound sales recorded yet{countryFilter !== 'ALL' ? ` for ${countryFilter}` : ''}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Switch to <span className="font-semibold">Stock Mix</span> to inspect live inventory across all {catalogProducts.length} EU SKUs.
                </p>
                <button
                  type="button"
                  onClick={() => setBarSource('catalogue')}
                  className="mt-3 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Inspect Stock Mix
                </button>
              </div>
            ) : (
              <>
                <svg ref={barSvgRef} className="block w-full overflow-visible" />
                {barTooltip ? (
                  <div
                    className="pointer-events-none absolute z-20 w-52 rounded-lg border border-slate-200 bg-slate-900/95 p-2.5 text-[11px] text-white shadow-lg"
                    style={{
                      left: Math.min(Math.max(8, barTooltip.x + 12), Math.max(8, barWidth - 216)),
                      top: Math.max(4, barTooltip.y - 68),
                    }}
                  >
                    <p className="font-semibold leading-snug text-white">{barTooltip.datum.name}</p>
                    <p className="font-mono text-[10px] text-slate-400">{barTooltip.datum.sublabel}</p>
                    <div className="mt-1.5 space-y-0.5 border-t border-slate-700 pt-1.5 font-mono tabular-nums">
                      <p className="flex justify-between">
                        <span className="text-slate-300">{barSource === 'sales' ? 'Revenue' : 'Stock Value'}</span>
                        <strong className="text-emerald-300">
                          {formatMoney(barTooltip.datum.revenue, 'EUR')}
                        </strong>
                      </p>
                      <p className="flex justify-between">
                        <span className="text-slate-300">Units</span>
                        <strong>{barTooltip.datum.units}</strong>
                      </p>
                      <p className="flex justify-between">
                        <span className="text-slate-300">Share</span>
                        <strong>{barTooltip.datum.sharePct.toFixed(1)}%</strong>
                      </p>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Payment Channel Breakdown (only when orders exist) */}
      {filteredOrders.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <h3 className="font-bold text-slate-900">Payment Channel Split (Live Orders)</h3>
            <span className="font-mono tabular-nums text-slate-500">
              {filteredOrders.length} order{filteredOrders.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-brand transition-all"
              style={{ width: `${paymentMix.sepaPct}%` }}
              title={`SEPA Bank Transfer: ${paymentMix.sepaPct}%`}
            />
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${paymentMix.cryptoPct}%` }}
              title={`Crypto (-20%): ${paymentMix.cryptoPct}%`}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-6 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />
              <span className="text-slate-600">SEPA Bank Transfer</span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {paymentMix.sepa} ({paymentMix.sepaPct}%) · {formatMoney(paymentMix.sepaEur, 'EUR')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="text-slate-600">Cryptocurrency (−20%)</span>
              <span className="font-mono font-bold tabular-nums text-emerald-700">
                {paymentMix.crypto} ({paymentMix.cryptoPct}%) · {formatMoney(paymentMix.cryptoEur, 'EUR')}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
