import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthSplitLayout } from './components/AuthSplitLayout';
import { LoginForm } from './components/LoginForm';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  // Jika sudah login, langsung alihkan ke dashboard
  if (!isLoading && isAuthenticated) return <Navigate to="/" replace />;

  return (
    <AuthSplitLayout>
      <LoginForm />
    </AuthSplitLayout>
  );
};
