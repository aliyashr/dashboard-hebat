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
    <div className="grid min-h-screen w-full grid-cols-1 bg-white lg:grid-cols-2">
      <section className="flex min-h-[680px] flex-col bg-white px-5 py-6 sm:px-10 sm:py-8 lg:min-h-screen lg:px-12 lg:py-8 xl:px-16">
        <div className="flex min-h-12 flex-wrap items-center gap-4 sm:gap-8">
          <img
            src="/logos/logo-kemdiktisaintek.png"
            alt="Kemdiktisaintek"
            className="h-auto w-[clamp(88px,13vw,156px)] max-h-11 shrink-0 object-contain"
          />
          <img
            src="/logos/logo-risbang.webp"
            alt="Ditjen Risbang"
            className="h-8 w-auto max-w-[64px] shrink-0 object-contain sm:h-10 sm:max-w-[84px]"
          />
        </div>
        <div className="flex flex-1 items-center justify-center py-12 lg:py-0">
          <LoginForm />
        </div>
      </section>
      <LoginHero />
    </div>
  );
};
