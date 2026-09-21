export type UserRole = 'SUPERVISOR' | 'UPDATER';

export interface User {
  email: string;
  role: UserRole;
  name?: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

