import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTheme, chartColors } from './theme/theme';
import type { Theme } from './theme/tokens';

export interface DetailSpec { key: string; title: ReactNode; subtitle?: ReactNode; badge?: ReactNode; body: ReactNode }
interface AppState {
  asOf: string; setAsOf: React.Dispatch<React.SetStateAction<string>>;
  version: number; refresh: () => void;
  toast: (msg: string, kind?: 'ok' | 'error') => void;
  toasts: { id: number; msg: string; kind: 'ok' | 'error' }[];
  openChat: (prompt?: string) => void; chatRequest: { prompt?: string; n: number };
  theme: Theme; toggleTheme: () => void; colors: ReturnType<typeof chartColors>;
  detail: DetailSpec | null; openDetail: (d: DetailSpec) => void; closeDetail: () => void;
}
const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [asOf, setAsOf] = useState('2025-04-20');
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<AppState['toasts']>([]);
  const [chatRequest, setChatRequest] = useState<{ prompt?: string; n: number }>({ n: 0 });
  const [detail, setDetail] = useState<DetailSpec | null>(null);
  const { theme, toggle } = useTheme();
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const toast = useCallback((msg: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);
  const openChat = useCallback((prompt?: string) => setChatRequest((r) => ({ prompt, n: r.n + 1 })), []);
  return (
    <Ctx.Provider value={{ asOf, setAsOf, version, refresh, toast, toasts, openChat, chatRequest, theme, toggleTheme: toggle,
                           colors: chartColors(theme), detail, openDetail: setDetail, closeDetail: () => setDetail(null) }}>
      {children}
    </Ctx.Provider>
  );
}
export const useApp = () => { const c = useContext(Ctx); if (!c) throw new Error('AppProvider missing'); return c; };

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const { version } = useApp();
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then((data) => alive && setState({ data, error: null, loading: false }))
        .catch((e) => alive && setState({ data: null, error: e?.message ?? String(e), loading: false }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  return state;
}
