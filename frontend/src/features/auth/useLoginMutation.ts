import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { LoginCredentials, LoginResponse } from '../../types/auth';

function useCompleteLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  return (data: LoginResponse) => {
    login(data.token, data.user);
    // Akun Google baru: gabung ke direktorat dengan PIN dulu; lainnya ke Beranda.
    navigate(data.user.joinRequired ? '/gabung' : '/');
  };
}

export function useLoginMutation() {
  const completeLogin = useCompleteLogin();

  return useMutation({
    mutationFn: async (credentials: LoginCredentials): Promise<LoginResponse> => {
      const response = await api.post<LoginResponse>('/login', credentials);
      return response.data;
    },
    onSuccess: completeLogin,
  });
}

/** Login dengan ID token dari tombol "Sign in with Google". */
export function useGoogleLoginMutation() {
  const completeLogin = useCompleteLogin();

  return useMutation({
    mutationFn: async (credential: string): Promise<LoginResponse> => {
      const response = await api.post<LoginResponse>('/auth/google', { credential });
      return response.data;
    },
    onSuccess: completeLogin,
  });
}

/** Client ID Google (null = login Google belum aktif) dan apakah login email/password diizinkan server. */
export function useAuthConfig() {
  return useQuery({
    queryKey: ['auth', 'config'],
    queryFn: async () => {
      const response = await api.get<{ data: { google_client_id: string | null; password_login?: boolean } }>('/auth/config');
      return response.data.data;
    },
    staleTime: Infinity,
    retry: false,
  });
}
