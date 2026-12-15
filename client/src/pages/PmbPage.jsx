import { useEffect } from 'react';

// Halaman PMB ada di public/pages/pmb-daftar.html
export default function PmbPage() {
  useEffect(() => {
    window.location.replace('/pages/pmb-daftar.html');
  }, []);
  return null;
}
