export type Direction = 'Long' | 'Short';
export type Bias = 'Bullish' | 'Bearish' | 'Neutral';
export type Result = 'W' | 'L' | 'BE' | null;
export type GreenState = 'GREEN' | 'WAIT' | 'RED' | null;
export type FeeCurrency = 'USDT' | 'BNB';
export type WalletType = 'usdt' | 'bnb' | 'holding';

export interface WalletTransaction {
  id: string;
  user_id: string;
  wallet_type: WalletType;
  transaction_date: string;
  amount: number;
  note: string | null;
  created_at: string;
}


export interface SessionDefinition {
  id: string;
  user_id: string;
  name: string; // e.g. "Asia", "London", "New York"
  kind: 'session' | 'killzone';
  start_hour: number; // 0-23, inclusive
  end_hour: number; // 0-23, exclusive-ish, handled via wrap logic
  color: string; // css color token key
  sort_order: number;
}

export interface Trade {
  id: string;
  user_id: string;
  trade_date: string; // ISO yyyy-mm-dd
  trade_time: string | null; // "11:00-12:00"
  session: string | null;
  direction: Direction | null;
  prime_window: boolean;
  pair: string | null;
  daily_bias: Bias | null;
  setup_type: string | null;
  

  wallet: number | null; // computed starting balance for this trade (cascade or override)
  wallet_override: number | null; // set to manually reset the balance at this trade (deposit/withdrawal)
  risk_pct: number | null;
  margin: number | null;
  margin_mode: 'risk_pct' | 'margin'; // which one the user typed manually

  entry_price: number | null;
  stop_loss: number | null;
  tp1_price: number | null;
  tp2_price: number | null;
  exit_price: number | null;

  // auto
  l_cal: number | null;
  lev: number | null;
  rr: number | null;

  tp1_profit: number | null;
  tp2_profit: number | null;
  result: Result;
  fee: number | null;
  fee_currency: FeeCurrency;

  // auto
  gross_pnl: number | null;
  net_pnl: number | null;
  pnl_pct: number | null;
  booked_tps: number | null;
  next_wallet: number | null;

  notes: string | null;
  tv_link: string | null;
  tv_link_result: string | null;
  tv_link_htf: string | null;

  created_at: string;
  updated_at: string;
}

export interface DailyChecklistRow {
  id: string;
  user_id: string;
  check_date: string;
  pair: string;
  session: string | null;
  trade_bias: Direction | 'Wait' | null;
  d1_bias: Bias | null;
  d1_candle_type: string | null;
  d1_liquidity_taken: 'Yes' | 'No' | 'Pending' | null;
  d1_notes: string | null;

  h1_liquidity_state: string | null;
  h1_next_move: string | null;
  h1_entry_trigger: string | null;
  h1_green: GreenState;

  m5_mss: 'Yes' | 'No' | null;
  m5_ob_notes: string | null;
  m5_green: GreenState;

  m1_entered_ob: 'Yes' | 'No' | null;
  m1_mss_confirmed: 'Yes' | 'No' | null;
  m1_green: GreenState;

  trade_plan: string | null;
  review_notes: string | null;

  created_at: string;
  updated_at: string;
}

export type SignalValue = 1 | -1 | 0 | null;

export interface HeatmapSignal {
  id: string;
  user_id: string;
  signal_date: string;
  hour_slot: number; // 0-23
  value: SignalValue;
}

export interface WeeklyNote {
  id: string;
  user_id: string;
  week_start: string; // ISO date, Monday
  key_lesson: string | null;
}

export interface MonthlyReflection {
  id: string;
  user_id: string;
  year: number;
  month: number; // 1-12
  best_trade: string | null;
  worst_mistake: string | null;
  rule_broken: string | null;
  what_ill_improve: string | null;
}

export interface SettingsList {
  id: string;
  user_id: string;
  list_key: 'pairs' | 'sessions' | 'direction' | 'bias' | 'liquidity' | 'trend' | 'structure' | 'wave' | 'status' | 'setup_type';
  value: string;
  sort_order: number;
}
