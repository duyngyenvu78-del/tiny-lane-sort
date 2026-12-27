// Bộ icon SVG đồng bộ viền nâu gỗ.
import type { ReactNode } from 'react';

const S = '#492818';

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke={S} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const IconHint = () => <Svg><circle cx="10" cy="10" r="6.5" fill="#bdeeff" /><path d="M15 15l6 6" strokeWidth="3.4" /><path d="M7 9a3.5 3.5 0 0 1 3-2.5" stroke="#fff" /></Svg>;
export const IconMagnet = () => <Svg><path d="M4 4h5v8a3 3 0 0 0 6 0V4h5v8a8 8 0 0 1-16 0Z" fill="#ff5b6e" /><path d="M4 8h5M15 8h5" /></Svg>;
export const IconUndo = () => <Svg><path d="M8 4L3 9l5 5" /><path d="M3 9h11a6 6 0 0 1 0 12h-4" strokeWidth="2.6" /></Svg>;
export const IconBag = () => <Svg><path d="M5 8h14l1.5 13h-17Z" fill="#ffc83d" /><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3" /><path d="M12 12.5v5M9.5 15h5" /></Svg>;
export const IconSound = ({ off }: { off?: boolean }) => <Svg><path d="M4 9h4l5-4v14l-5-4H4Z" fill="#ffc83d" />{off ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />}</Svg>;
export const IconGlobe = () => <Svg><circle cx="12" cy="12" r="9" fill="#6fd4f7" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></Svg>;
export const IconGift = () => (
  <Svg>
    <path d="M4 11h16v10H4z" fill="#ff5b6e" />
    <path d="M3 7h18v4H3z" fill="#ff7a2f" />
    <path d="M12 7v14" stroke="#ffc83d" strokeWidth="3.4" />
    <path d="M12 7q-6-6-4.500-1T12 7q6-6 4.500-1T12 7" fill="#ffc83d" />
  </Svg>
);
export const IconGear = () => <Svg><path d="M12 2.5l2 3 3.6-.3.6 3.5 3 2-1.8 3.2 1 3.5-3.400 1.200-1.400 3.3-3.600-.9-3.600.9-1.400-3.3-3.400-1.200 1-3.500L2.800 10.700l3-2 .6-3.500L10 5.500Z" fill="#ffc83d" /><circle cx="12" cy="12" r="3" fill="#fbf4e4" /></Svg>;
export const IconPause = () => <Svg><path d="M9 5v14M15 5v14" strokeWidth="3.4" /></Svg>;
export const IconBack = () => <Svg><path d="M15 5l-7 7 7 7" strokeWidth="3" /></Svg>;
export const IconClose = () => <Svg><path d="M6 6l12 12M18 6L6 18" strokeWidth="3" /></Svg>;
export const IconStar = ({ on }: { on?: boolean }) => <Svg><path d="M12 2.500l2.900 5.900 6.500 1-4.700 4.600 1.100 6.500-5.800-3.100-5.800 3.100 1.100-6.500L2.600 9.400l6.500-1Z" fill={on ? '#ffc83d' : '#e8dcc0'} />{on && <path d="M9.6 9.4l1.6-3" stroke="#fff" strokeWidth="1.8" />}</Svg>;
export const IconLock = () => <Svg><rect x="5" y="11" width="14" height="10" rx="2" fill="#f4a44c" /><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2" /></Svg>;
export const IconHome = () => <Svg><path d="M5 10v11h14V10" fill="#fbeecb" /><path d="M2 12l10-9 10 9" strokeWidth="2.6" /><path d="M10 21v-6h4v6" fill="#ff7a2f" /></Svg>;
export const IconMap = () => <Svg><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z" fill="#fbeecb" /><path d="M9 4v14M15 6v14" /></Svg>;
export const IconPlay = () => <Svg><path d="M7 4l13 8-13 8Z" fill="#fff8ea" /></Svg>;
export const IconCoin = () => <Svg><circle cx="12" cy="12" r="9" fill="#ffc83d" /><path d="M12 7v10M9 9.500h4.500M9 14.500h6" /></Svg>;
export const IconClock = () => <Svg><circle cx="12" cy="13" r="8" fill="#fbf4e4" /><path d="M12 9v4l3 2M9 2h6" /></Svg>;
export const IconHelp = () => <Svg><path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1.1.6-1.5 1.200-1.500 2.300" strokeWidth="3" /><path d="M12 19.500v.1" strokeWidth="3.6" /></Svg>;
export const IconLayers = () => <Svg><path d="M12 3l9 5-9 5-9-5Z" fill="#ffc83d" /><path d="M3 12.500l9 5 9-5M3 16.500l9 5 9-5" /></Svg>;
export const IconDrawer = () => <Svg><rect x="3" y="4" width="18" height="16" rx="2" fill="#f4a44c" /><path d="M3 12h18M10 8h4M10 16h4" /></Svg>;
export const IconBroom = () => <Svg><path d="M20 3l-7 8" strokeWidth="2.6" /><path d="M10 9l6 6-3 6c-4 0-8-3-9-7Z" fill="#ffc83d" /><path d="M7 14l4 4" /></Svg>;
export const IconCheck = () => <Svg><path d="M4 12.500l5 5L20 7" stroke="#fff8ea" strokeWidth="4" /></Svg>;
export const IconBolt = () => <Svg><path d="M13.500 2L5 13.500h6L10 22l9-12h-6Z" fill="#ffc83d" /></Svg>;
export const IconBook = () => <Svg><path d="M3 5c3-1.5 6-1.5 9 .5 3-2 6-2 9-.5v14c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5Z" fill="#7fd6a6" /><path d="M12 5.5v14" /></Svg>;
export const IconShop = () => <Svg><path d="M4 11v9h16v-9" fill="#fff6e6" /><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" fill="#ff8f6b" /><path d="M10 20v-5h4v5" /></Svg>;
