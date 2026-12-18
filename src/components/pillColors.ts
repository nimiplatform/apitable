import type { SelectColor } from '@/core/types';

export interface PillTheme {
  readonly bg: string;
  readonly fg: string;
  readonly border: string;
  readonly bar: string;
  readonly gradient: string;
}

const LIGHT_PILLS: Record<SelectColor, PillTheme> = {
  violet: {
    bg: 'rgba(123, 103, 238, 0.13)',
    fg: '#5f49df',
    border: 'rgba(123, 103, 238, 0.28)',
    bar: '#7b67ee',
    gradient: 'linear-gradient(135deg, #7b67ee 0%, #5b46dc 100%)',
  },
  indigo: {
    bg: 'rgba(99, 102, 241, 0.13)',
    fg: '#4338ca',
    border: 'rgba(99, 102, 241, 0.28)',
    bar: '#6366f1',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
  },
  blue: {
    bg: 'rgba(37, 99, 235, 0.12)',
    fg: '#1d4ed8',
    border: 'rgba(37, 99, 235, 0.26)',
    bar: '#3b82f6',
    gradient: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  },
  teal: {
    bg: 'rgba(13, 148, 136, 0.12)',
    fg: '#0f766e',
    border: 'rgba(13, 148, 136, 0.26)',
    bar: '#14b8a6',
    gradient: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
  },
  emerald: {
    bg: 'rgba(5, 150, 105, 0.12)',
    fg: '#047857',
    border: 'rgba(5, 150, 105, 0.26)',
    bar: '#10b981',
    gradient: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  },
  amber: {
    bg: 'rgba(217, 119, 6, 0.13)',
    fg: '#b45309',
    border: 'rgba(217, 119, 6, 0.28)',
    bar: '#f59e0b',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
  },
  orange: {
    bg: 'rgba(234, 88, 12, 0.13)',
    fg: '#c2410c',
    border: 'rgba(234, 88, 12, 0.28)',
    bar: '#f97316',
    gradient: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)',
  },
  rose: {
    bg: 'rgba(225, 29, 72, 0.12)',
    fg: '#be123c',
    border: 'rgba(225, 29, 72, 0.26)',
    bar: '#f43f5e',
    gradient: 'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
  },
  slate: {
    bg: 'rgba(100, 116, 139, 0.12)',
    fg: '#475569',
    border: 'rgba(100, 116, 139, 0.26)',
    bar: '#64748b',
    gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
  },
};

const DARK_PILLS: Record<SelectColor, PillTheme> = {
  violet: {
    bg: 'rgba(141, 123, 245, 0.22)',
    fg: '#c5bcff',
    border: 'rgba(141, 123, 245, 0.42)',
    bar: '#8d7bf5',
    gradient: 'linear-gradient(135deg, #6f5ce3 0%, #4a39b5 100%)',
  },
  indigo: {
    bg: 'rgba(129, 140, 248, 0.22)',
    fg: '#c7d2fe',
    border: 'rgba(129, 140, 248, 0.4)',
    bar: '#818cf8',
    gradient: 'linear-gradient(135deg, #5b5fe0 0%, #3d3aa8 100%)',
  },
  blue: {
    bg: 'rgba(96, 165, 250, 0.2)',
    fg: '#bfdbfe',
    border: 'rgba(96, 165, 250, 0.38)',
    bar: '#60a5fa',
    gradient: 'linear-gradient(135deg, #2563eb 0%, #1e40af 100%)',
  },
  teal: {
    bg: 'rgba(45, 212, 191, 0.2)',
    fg: '#99f6e4',
    border: 'rgba(45, 212, 191, 0.38)',
    bar: '#2dd4bf',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #115e59 100%)',
  },
  emerald: {
    bg: 'rgba(52, 211, 153, 0.2)',
    fg: '#a7f3d0',
    border: 'rgba(52, 211, 153, 0.38)',
    bar: '#34d399',
    gradient: 'linear-gradient(135deg, #059669 0%, #065f46 100%)',
  },
  amber: {
    bg: 'rgba(251, 191, 36, 0.2)',
    fg: '#fde68a',
    border: 'rgba(251, 191, 36, 0.38)',
    bar: '#fbbf24',
    gradient: 'linear-gradient(135deg, #d97706 0%, #92400e 100%)',
  },
  orange: {
    bg: 'rgba(251, 146, 60, 0.2)',
    fg: '#fed7aa',
    border: 'rgba(251, 146, 60, 0.38)',
    bar: '#fb923c',
    gradient: 'linear-gradient(135deg, #ea580c 0%, #9a3412 100%)',
  },
  rose: {
    bg: 'rgba(251, 113, 133, 0.22)',
    fg: '#fecdd3',
    border: 'rgba(251, 113, 133, 0.4)',
    bar: '#fb7185',
    gradient: 'linear-gradient(135deg, #e11d48 0%, #9f1239 100%)',
  },
  slate: {
    bg: 'rgba(148, 163, 184, 0.2)',
    fg: '#cbd5e1',
    border: 'rgba(148, 163, 184, 0.36)',
    bar: '#94a3b8',
    gradient: 'linear-gradient(135deg, #475569 0%, #334155 100%)',
  },
};

export function getPillTheme(color: SelectColor, isDark: boolean): PillTheme {
  return (isDark ? DARK_PILLS : LIGHT_PILLS)[color] ?? (isDark ? DARK_PILLS.violet : LIGHT_PILLS.violet);
}
