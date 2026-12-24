import { useState, type ReactNode } from 'react';
import { RootStore, type RootStoreOptions } from './RootStore';
import { StoreContext } from './StoreContext';

export function StoreProvider({ children, options }: { children: ReactNode; options?: RootStoreOptions }) {
  const [store] = useState(() => new RootStore(options));
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
