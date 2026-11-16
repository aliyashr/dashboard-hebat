import React, { useState } from 'react';
import { downloadProtectedFile, getErrorMessage } from '../../lib/api';

interface ProtectedFileLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> {
  url: string;
  fileName: string;
}

/** Link unduh berkas /uploads yang mengirim token login (pengganti <a href> biasa). */
export const ProtectedFileLink: React.FC<ProtectedFileLinkProps> = ({ url, fileName, children, ...rest }) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleClick = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await downloadProtectedFile(url, fileName);
    } catch (error) {
      window.alert(`Gagal mengunduh berkas: ${getErrorMessage(error)}`);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <a {...rest} href={url} onClick={handleClick} aria-busy={isDownloading}>
      {children}
    </a>
  );
};
