import React, { createContext, useContext, useState } from 'react';

type DashboardNavigationContextValue = {
  startIndex: number;
  setStartIndex: React.Dispatch<React.SetStateAction<number>>;
};

const DashboardNavigationContext = createContext<DashboardNavigationContextValue | null>(null);

export const DashboardNavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [startIndex, setStartIndex] = useState(0);

  return (
    <DashboardNavigationContext.Provider value={{ startIndex, setStartIndex }}>
      {children}
    </DashboardNavigationContext.Provider>
  );
};

export const useDashboardNavigation = () => {
  const context = useContext(DashboardNavigationContext);
  if (!context) throw new Error('useDashboardNavigation harus digunakan di dalam DashboardNavigationProvider');
  return context;
};