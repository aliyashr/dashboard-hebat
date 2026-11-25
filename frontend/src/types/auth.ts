import type { Direktorat } from './access';

export type UserRole = 'SUPERVISOR' | 'UPDATER' | 'OPERATOR';
export type OperatorDirektorat = Direktorat;

export interface User {
  email: string;
  role: UserRole | null;
  operatorDirektorat?: OperatorDirektorat | null;
  name?: string;
  /** Login Google: akun baru yang harus memasukkan PIN direktorat dulu. */
  joinRequired?: boolean;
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

