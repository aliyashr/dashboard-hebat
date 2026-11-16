export type UserRole = 'SUPERVISOR' | 'UPDATER' | 'OPERATOR';
export type OperatorDirektorat = 'DPPM' | 'DHK' | 'DBTPP';

export interface User {
  email: string;
  role: UserRole | null;
  operatorDirektorat?: OperatorDirektorat | null;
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

