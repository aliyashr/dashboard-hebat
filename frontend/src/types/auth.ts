export type UserRole = 'SUPERVISOR' | 'UPDATER' | 'OPERATOR';

export interface User {
  email: string;
  role: UserRole;
  name?: string;
  operatorDirektorat?: string;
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

