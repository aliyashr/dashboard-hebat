import React, { createContext, useContext, useState, useEffect } from 'react';
import { MOCK_PROGRAMS, ProgramItem } from '../data/mockData';

interface ProgramContextType {
  programs: ProgramItem[];
  setPrograms: React.Dispatch<React.SetStateAction<ProgramItem[]>>;
  addProgram: (program: ProgramItem) => void;
  updateProgram: (programId: string, updatedProgram: Partial<ProgramItem> | ((prev: ProgramItem) => ProgramItem)) => void;
  deleteProgram: (programId: string) => void;
  resetToDefault: () => void;
}

const ProgramContext = createContext<ProgramContextType | undefined>(undefined);

const STORAGE_KEY = 'dashboard_hebat_programs_v1';

export const ProgramProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [programs, setPrograms] = useState<ProgramItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca data program dari localStorage, menggunakan data default.', e);
    }
    return MOCK_PROGRAMS;
  });

  // Sinkronisasi otomatis ke localStorage setiap kali ada perubahan data program
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(programs));
    } catch (e) {
      console.error('Gagal menyimpan data program ke localStorage', e);
    }
  }, [programs]);

  const addProgram = (program: ProgramItem) => {
    setPrograms((prev) => [program, ...prev]);
  };

  const updateProgram = (
    programId: string,
    updatedProgram: Partial<ProgramItem> | ((prev: ProgramItem) => ProgramItem)
  ) => {
    setPrograms((prev) =>
      prev.map((prog) => {
        if (prog.id !== programId) return prog;
        if (typeof updatedProgram === 'function') {
          return updatedProgram(prog);
        }
        return { ...prog, ...updatedProgram };
      })
    );
  };

  const deleteProgram = (programId: string) => {
    setPrograms((prev) => prev.filter((p) => p.id !== programId));
  };

  const resetToDefault = () => {
    setPrograms(MOCK_PROGRAMS);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <ProgramContext.Provider
      value={{
        programs,
        setPrograms,
        addProgram,
        updateProgram,
        deleteProgram,
        resetToDefault,
      }}
    >
      {children}
    </ProgramContext.Provider>
  );
};

export const usePrograms = () => {
  const context = useContext(ProgramContext);
  if (!context) {
    throw new Error('usePrograms must be used within a ProgramProvider');
  }
  return context;
};

