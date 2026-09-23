import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoginForm } from './components/LoginForm';
import { LoginHero } from './components/LoginHero';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  // Jika sudah login, langsung alihkan ke dashboard
  if (!isLoading && isAuthenticated) return <Navigate to="/programs" replace />;

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white">
      <LoginHero />
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16 bg-slate-50/50">
        <LoginForm />
      </div>
    </div>
  );
};
