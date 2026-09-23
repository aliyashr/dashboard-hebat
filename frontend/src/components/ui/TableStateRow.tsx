import React from 'react';
import { ErrorState, LoadingState } from './QueryState';

/**
 * Baris tabel untuk kondisi loading / error / kosong, supaya tiap tabel
 * tidak perlu menulis ulang ternary panjang di <tbody>.
 * Mengembalikan null jika data siap ditampilkan.
 */
export const TableStateRow: React.FC<{
  colSpan: number;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  isEmpty: boolean;
  loadingLabel?: string;
  emptyContent: React.ReactNode;
  emptyClassName?: string;
}> = ({ colSpan, isLoading, error, onRetry, isEmpty, loadingLabel, emptyContent, emptyClassName }) => {
  if (isLoading) {
    return (
      <tr>
        <td colSpan={colSpan}>
          <LoadingState label={loadingLabel} />
        </td>
      </tr>
    );
  }
  if (error) {
    return (
      <tr>
        <td colSpan={colSpan}>
          <ErrorState error={error} onRetry={onRetry} />
        </td>
      </tr>
    );
  }
  if (isEmpty) {
    return (
      <tr>
        <td colSpan={colSpan} className={emptyClassName}>
          {emptyContent}
        </td>
      </tr>
    );
  }
  return null;
};
