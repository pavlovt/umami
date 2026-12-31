'use client';
import { useEffect } from 'react';
import { api } from '@/lib/api.rune';
import { removeClientAuthToken } from '@/lib/client';
import { setUser } from '@/store/app.rune';

async function logout() {
  try {
    // Sent before the token is removed: the server ends the session it authenticates.
    await api.post('/auth/logout', {});
  } catch {
    // The local logout below must still happen if the server call fails.
  } finally {
    removeClientAuthToken();
    setUser(null);
    window.location.href = `${process.env.basePath || ''}/login`;
  }
}

export function LogoutPage() {
  useEffect(() => {
    logout();
  }, []);

  return null;
}
