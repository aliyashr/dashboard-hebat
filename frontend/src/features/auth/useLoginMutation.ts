import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { LoginCredentials, LoginResponse } from '../../types/auth';

export function useLoginMutation() {
  const { login } = useAuth();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (credentials: LoginCredentials): Promise<LoginResponse> => {
      const response = await api.post<LoginResponse>('/login', credentials);
      return response.data;
    },
    onSuccess: (data) => {
      login(data.token, data.user);
      // Arahkan ke dashboard ringkasan program
      navigate('/programs');
    },
  });
}

