import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const KEY = 'bet_preferred_bookmaker';

interface PrefState {
  // null = "Mejor precio" (compara todas las casas)
  preferred: string | null;
  setPreferred: (name: string | null) => void;
}

const Ctx = createContext<PrefState | undefined>(undefined);

export function PreferredBookmakerProvider({ children }: { children: ReactNode }) {
  const [preferred, setPreferredState] = useState<string | null>(() => localStorage.getItem(KEY) || null);

  useEffect(() => {
    if (preferred) localStorage.setItem(KEY, preferred);
    else localStorage.removeItem(KEY);
  }, [preferred]);

  return (
    <Ctx.Provider value={{ preferred, setPreferred: setPreferredState }}>
      {children}
    </Ctx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferredBookmaker(): PrefState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePreferredBookmaker debe usarse dentro de PreferredBookmakerProvider');
  return ctx;
}
