/**
 * Starting points for the simulation.
 *
 * The first nine rows carry the exact figures shown in the reference design, so a freshly started server
 * opens on the same numbers. The rest are real NSE names with approximate, made-up price levels: this is
 * simulated data, not market data.
 */
export interface StockSeed {
  symbol: string;
  company: string;
  ltp: number;
  /** Percent change versus previous close at start-up. */
  changePct?: number;
  dayHigh?: number;
  dayLow?: number;
  /** Shares traded so far today. */
  volume?: number;
  high52?: number;
  low52?: number;
}

export const REFERENCE_STOCKS: readonly StockSeed[] = [
  { symbol: 'RELIANCE', company: 'Reliance Industries', ltp: 1425.6, changePct: 2.35, dayHigh: 1430, dayLow: 1398.2, volume: 12_500_000, high52: 1620, low52: 1210.3 },
  { symbol: 'TCS', company: 'Tata Consultancy Services', ltp: 3467.8, changePct: 1.21, dayHigh: 3480, dayLow: 3420.5, volume: 8_700_000, high52: 3950, low52: 2850.1 },
  { symbol: 'HDFCBANK', company: 'HDFC Bank', ltp: 1892.25, changePct: -0.72, dayHigh: 1905, dayLow: 1880.3, volume: 10_100_000, high52: 2000, low52: 1580.2 },
  { symbol: 'INFY', company: 'Infosys', ltp: 1523.1, changePct: 0.88, dayHigh: 1530, dayLow: 1505.2, volume: 7_300_000, high52: 1780, low52: 1320.4 },
  { symbol: 'ICICIBANK', company: 'ICICI Bank', ltp: 1305.75, changePct: -0.15, dayHigh: 1314.2, dayLow: 1298, volume: 6_200_000, high52: 1520.5, low52: 1180.25 },
  { symbol: 'SBIN', company: 'State Bank of India', ltp: 812.4, changePct: 1.47, dayHigh: 816.6, dayLow: 799.75, volume: 9_800_000, high52: 950, low52: 680.2 },
  { symbol: 'BHARTIARTL', company: 'Bharti Airtel', ltp: 1732.2, changePct: -0.33, dayHigh: 1739, dayLow: 1720.1, volume: 5_500_000, high52: 1980, low52: 1420.3 },
  { symbol: 'ITC', company: 'ITC Limited', ltp: 412.15, changePct: 0.56, dayHigh: 414, dayLow: 408.2, volume: 4_100_000, high52: 460, low52: 360.25 },
  { symbol: 'KOTAKBANK', company: 'Kotak Mahindra Bank', ltp: 2028.7, changePct: -1.12, dayHigh: 2046.3, dayLow: 2015.4, volume: 3_900_000, high52: 2380, low52: 1720.1 },
];

const OTHER_NSE: readonly (readonly [symbol: string, company: string, ltp: number])[] = [
  ['LT', 'Larsen & Toubro', 3600], ['HINDUNILVR', 'Hindustan Unilever', 2400], ['AXISBANK', 'Axis Bank', 1150],
  ['BAJFINANCE', 'Bajaj Finance', 950], ['MARUTI', 'Maruti Suzuki India', 14500], ['SUNPHARMA', 'Sun Pharmaceutical', 1700],
  ['HCLTECH', 'HCL Technologies', 1550], ['NTPC', 'NTPC', 335], ['TITAN', 'Titan Company', 3600],
  ['ULTRACEMCO', 'UltraTech Cement', 11800], ['ASIANPAINT', 'Asian Paints', 2550], ['ONGC', 'Oil & Natural Gas Corp', 245],
  ['POWERGRID', 'Power Grid Corporation', 285], ['WIPRO', 'Wipro', 250], ['NESTLEIND', 'Nestle India', 1250],
  ['TATASTEEL', 'Tata Steel', 170], ['JSWSTEEL', 'JSW Steel', 1120], ['COALINDIA', 'Coal India', 385],
  ['ADANIENT', 'Adani Enterprises', 2450], ['ADANIPORTS', 'Adani Ports & SEZ', 1450], ['TECHM', 'Tech Mahindra', 1480],
  ['GRASIM', 'Grasim Industries', 2800], ['HINDALCO', 'Hindalco Industries', 780], ['CIPLA', 'Cipla', 1520],
  ['DRREDDY', "Dr. Reddy's Laboratories", 1260], ['EICHERMOT', 'Eicher Motors', 6800], ['BAJAJFINSV', 'Bajaj Finserv', 2050],
  ['HEROMOTOCO', 'Hero MotoCorp', 5400], ['APOLLOHOSP', 'Apollo Hospitals', 7600], ['BRITANNIA', 'Britannia Industries', 5900],
  ['TATACONSUM', 'Tata Consumer Products', 1150], ['DIVISLAB', "Divi's Laboratories", 6500], ['INDUSINDBK', 'IndusInd Bank', 830],
  ['SBILIFE', 'SBI Life Insurance', 1980], ['HDFCLIFE', 'HDFC Life Insurance', 760], ['BPCL', 'Bharat Petroleum', 350],
  ['TRENT', 'Trent', 4400], ['BEL', 'Bharat Electronics', 410], ['SHRIRAMFIN', 'Shriram Finance', 800],
  ['DMART', 'Avenue Supermarts', 4000], ['IRCTC', 'IRCTC', 710],
];

export const NSE_STOCKS: readonly StockSeed[] = [
  ...REFERENCE_STOCKS,
  ...OTHER_NSE.map(([symbol, company, ltp]) => ({ symbol, company, ltp })),
];
