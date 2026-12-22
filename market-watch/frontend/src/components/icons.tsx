/** Inline SVGs, sized in `em` or by their container. All decorative: the accessible name lives on the parent. */
export const LogoIcon = () => (
  <svg viewBox="0 0 48 50" aria-hidden="true">
    <defs>
      <linearGradient id="logo" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a60f8" />
        <stop offset="1" stopColor="#6d7bfb" />
      </linearGradient>
    </defs>
    <path fill="url(#logo)" d="M1 37h12v13H1zM18 29h13v21H18zM36 20h12v30H36z" />
    <path fill="none" stroke="#5d6ffa" strokeWidth="3" d="M2 28 19 14l8 6L43 5" />
    <path fill="#5d6ffa" d="M35 1h13v13z" />
  </svg>
);
export const RefreshIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth="3.2" d="M25.6 8.4A12.6 12.6 0 1 0 28.6 17" />
    <path fill="currentColor" d="M29.5 1.5v11.3H18.2z" />
  </svg>
);
export const CloseIcon = () => (
  <svg viewBox="0 0 14 14" aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="m1.5 1.5 11 11m0-11-11 11" />
  </svg>
);
export const ChevronIcon = () => (
  <svg viewBox="0 0 18 12" aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" d="m2.5 2.5 6.5 6.5 6.5-6.5" />
  </svg>
);
export const CheckIcon = () => (
  <svg viewBox="0 0 14 11" aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m1.5 5.5 3.7 3.7 7.3-7.7" />
  </svg>
);
export const UpIcon = () => (
  <svg className="trend-icon" viewBox="0 0 14 12" aria-hidden="true">
    <path fill="currentColor" d="M7 0 14 12H0z" />
  </svg>
);
export const DownIcon = () => (
  <svg className="trend-icon" viewBox="0 0 14 12" aria-hidden="true">
    <path fill="currentColor" d="M7 12 0 0h14z" />
  </svg>
);
export const SortIcon = () => (
  <svg viewBox="0 0 11 16" aria-hidden="true">
    <path data-arrow="asc" d="M5.5 0 11 6.5H0z" />
    <path data-arrow="desc" d="M5.5 16 0 9.5h11z" />
  </svg>
);
