// Default session & killzone hour ranges, ported from the "Session Heatmap" legend.
// Hours are 0-23, end_hour is exclusive of the wrap point; ranges that cross midnight
// (e.g. Asia K/Z 23-02) are handled by wrapping logic in lib/killzones.ts.
export const DEFAULT_SESSIONS = [
  { name: 'Asia', kind: 'session' as const, start_hour: 0, end_hour: 9, color: 'asia', sort_order: 1 },
  { name: 'London', kind: 'session' as const, start_hour: 7, end_hour: 17, color: 'london', sort_order: 2 },
  { name: 'New York', kind: 'session' as const, start_hour: 12, end_hour: 22, color: 'ny', sort_order: 3 },
  { name: 'Asia K/Z', kind: 'killzone' as const, start_hour: 23, end_hour: 2, color: 'gold', sort_order: 4 },
  { name: 'LDN K/Z', kind: 'killzone' as const, start_hour: 6, end_hour: 9, color: 'gold', sort_order: 5 },
  { name: 'NY AM K/Z', kind: 'killzone' as const, start_hour: 13, end_hour: 16, color: 'gold', sort_order: 6 },
  { name: 'NY PM K/Z', kind: 'killzone' as const, start_hour: 17, end_hour: 20, color: 'gold', sort_order: 7 },
];

export const HOUR_SLOTS = Array.from({ length: 24 }, (_, i) => {
  const start = String(i).padStart(2, '0');
  const end = String((i + 1) % 24).padStart(2, '0');
  return `${start}-${end}`;
});

/** Max Daily Checklist rows allowed for the same date + pair. Change this one number any time. */
export const MAX_CHECKLIST_ENTRIES_PER_PAIR_DAY = 3;

export const PRIME_WINDOWS = ['12-13', '13-14', '14-15', '15-16', '06-07', '07-08'];

export const DEFAULT_SETTINGS_LISTS: Record<string, string[]> = {
  pairs: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT', 'Other'],
  sessions: ['Asia', 'London', 'New York', 'Asia K/Z', 'LDN K/Z', 'NY AM K/Z', 'NY PM K/Z'],
  direction: ['Long', 'Short', 'Wait'],
  bias: ['Bullish', 'Bearish', 'Neutral'],
  liquidity: ['Yes', 'No', 'Pending'],
  trend: ['Uptrend', 'Downtrend', 'Range', 'Reversal'],
  structure: ['HH-HL', 'LL-LH', 'BOS Up', 'BOS Down', 'CHOCH', 'Range'],
  wave: [
    'Wave 3 forming', 'Wave 3 complete', 'Wave 5 forming', 'Wave 5 complete',
    'Corrective ABC', 'Invalid/unclear',
  ],
  status: ['GREEN', 'WAIT', 'RED'],
  setup_type: ['OB', 'FVG', 'Liquidity Grab', 'Breaker', 'SIBI/BISI', 'PDH/PDL', 'NWOG', 'MSS'],
};

export const ICT_REFERENCE = [
  { concept: 'Order Block', abbrev: 'OB', description: 'Last down candle before a bullish impulse (bullish OB) or last up candle before bearish impulse', entry: 'Price returns to OB zone; look for rejection wick + close', bestSession: 'KY K/Z, LDN CLZ K/Z', notes: 'Mark high/low of the OB candle as the zone' },
  { concept: 'Fair Value Gap', abbrev: 'FVG', description: '3-candle pattern where gap between candle 1 high and candle 3 low is not overlapped', entry: 'Price enters 50% of the gap; expect continuation', bestSession: 'London, LDN K/Z', notes: 'Also called SIBI (bullish) / BISI (bearish)' },
  { concept: 'Liquidity Grab', abbrev: 'Liq Grab', description: 'Stop hunt above previous high (sell-side) or below previous low (buy-side)', entry: 'Price sweeps highs/lows then reverses sharply', bestSession: 'KY K/Z, LDN CLZ K/Z', notes: 'Look for displacement candle after sweep' },
  { concept: 'Breaker Block', abbrev: 'Breaker', description: 'Failed OB that price breaks through, then retests from the other side', entry: 'Price returns to broken OB level from opposite direction', bestSession: 'All sessions', notes: 'Higher confluence than OB alone' },
  { concept: 'Equal Highs/Lows', abbrev: 'EQH/EQL', description: 'Two or more swing highs/lows at same level — engineered liquidity', entry: 'Sweep of the equal level + reversal setup', bestSession: 'Any', notes: 'These are targets, not entry points' },
  { concept: 'Previous Day High/Low', abbrev: 'PDH/PDL', description: "Prior session's high or low — major liquidity pools targeted by institutions", entry: 'Sweep of PDH/PDL then enter with confirmation', bestSession: 'LDN K/Z, KY K/Z', notes: 'Check daily bias alignment first' },
  { concept: 'New Week Opening Gap', abbrev: 'NWOG', description: 'Gap between Friday close and Sunday/Monday open price', entry: 'Price often returns to fill gap during the week', bestSession: 'Asia K/Z, LDN K/Z', notes: 'Mark every Monday at open' },
  { concept: 'Killzone', abbrev: 'KZ', description: 'High-probability time windows when smart money is most active', entry: 'Only enter trades during killzone hours', bestSession: 'Asia K/Z, LDN K/Z, KY K/Z, LDN CLZ K/Z', notes: 'Kill Zones: 23-02 (Asia), 06-09 (LDN), 11-14 (KY), 14-16 (LDN CLZ)' },
  { concept: 'Displacement', abbrev: 'Disp.', description: 'Strong momentum candle that breaks structure, often after liquidity sweep', entry: 'First pullback after displacement candle', bestSession: 'All prime windows', notes: 'Confirms institutional intent' },
  { concept: 'Market Structure Shift', abbrev: 'MSS', description: 'Change of character — new HH/HL or LH/LL that breaks prior swing', entry: 'After MSS, seek OB/FVG for entry in new direction', bestSession: 'LDN K/Z, KY K/Z', notes: 'Use on 15M TF for entries' },
];

export const CHECKLIST_GUIDE = [
  { stage: '1D Candle', rule: 'Confirm daily candle behavior before trading.', notes: 'Bias: bullish/bearish/neutral. Candle type. Previous day liquidity taken or still resting. Where is price relative to premium/discount or HTF POI?' },
  { stage: '1H Liquidity', rule: 'This must be GREEN for entry permission.', notes: 'Map buy-side/sell-side liquidity, equal highs/lows, internal/external liquidity, and next likely draw. Entry trigger must align with the daily bias.' },
  { stage: '5M Structure', rule: 'No entry unless MSS has happened. This must be GREEN to proceed to 1M.', notes: 'Check for a Market Structure Shift (MSS) on the 5M chart. If no MSS — no entry, wait. If MSS confirmed, mark the resulting Order Block (OB) and its zone/level.' },
  { stage: '1M Entry', rule: 'This must be GREEN to actually enter.', notes: 'Shift down to 1M once the 5M OB is marked. Wait for price to trade back inside that OB, then confirm a matching MSS on 1M itself — that 1M MSS-inside-the-OB is the entry trigger.' },
  { stage: 'Trade Gate', rule: 'Checklist controls the log.', notes: 'A trade log row shows VALID TO ENTER only when matching date + pair exists in Daily Checklist and 1H, 5M, and 1M are all GREEN.' },
  { stage: 'After Trade', rule: 'Journal the result.', notes: 'Record outcome, net PnL, screenshots/TradingView link, and what changed versus the original plan.' },
];

export const ICT_RULES_CHECKLIST = [
  'Only trade Prime Windows (12-13, 13-14, 14-15, 15-16, 06-07, 07-08)',
  'Confirm Daily Bias before entry',
  'Minimum R:R = 1:2 before entry',
  'Tag every setup (OB/FVG/Liq/Breaker)',
  'Screenshot every trade on TradingView',
  'Log W/L/BE same session',
  'Review session totals weekly',
  'No revenge trading after 2 losses',
];

export const DEFAULT_RISK_PCT = 0.07;

/**
 * Target max loss (as a fraction of margin) that the leverage calculator sizes for.
 * Change this to 0.09 if you'd rather cap total loss at 9% instead of 7%.
 */
export const MAX_LOSS_PCT_TARGET = 0.07;

/**
 * Combined entry + exit trading fee rate (as a fraction of position notional), used to shrink
 * leverage so a stop-loss hit still keeps TOTAL loss (price move + fees) near MAX_LOSS_PCT_TARGET,
 * not just the price move alone.
 *
 * Binance USDT-M Futures standard rates (Aug 2026): maker 0.02% (0.0002), taker 0.05% (0.0005).
 * Your stop-loss exit is always a taker fill (it executes the instant it triggers).
 * Your entry is maker if it's a resting limit order, taker if it's a market order.
 *
 *   Limit entry (maker) + SL exit (taker):  0.0002 + 0.0005 = 0.0007  (0.07%)
 *   Market entry (taker) + SL exit (taker): 0.0005 + 0.0005 = 0.0010  (0.10%)  <- default below, safest assumption
 *
 * Paying fees with BNB cuts the taker side by 10% (0.05% -> 0.045%) — adjust if that applies to you.
 */
export const ROUND_TRIP_FEE_RATE = 0.0009; // taker+taker with BNB discount: 0.045% + 0.045%


