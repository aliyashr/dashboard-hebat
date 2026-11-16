import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Optional: Clear token if session is expired
      // Do not redirect on login route itself
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Unduh berkas terproteksi (mis. /uploads/...) dengan token login.
 * Link <a href> biasa tidak mengirim header Authorization, jadi berkas diambil sebagai blob.
 */
export async function downloadProtectedFile(fileUrl: string, fileName: string): Promise<void> {
  const apiOrigin = new URL(api.defaults.baseURL || '/api', window.location.origin).origin;
  const { data } = await api.get<Blob>(new URL(fileUrl, apiOrigin).toString(), {
    baseURL: '',
    responseType: 'blob',
  });
  const objectUrl = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || error.message || 'Terjadi kesalahan pada server.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Terjadi kesalahan tidak terduga.';
}

