import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Customer from './Customer.jsx';
import Admin from './Admin.jsx';
import Toasts from './Toasts.jsx';
import { StoreIdentityProvider } from './StoreIdentity.jsx';
import { notify } from './notifications.js';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css';
import './app.css';
import { RefreshProgress } from './Loading.jsx';

const Agentation = import.meta.env.DEV
  ? React.lazy(() => import('agentation').then(({ Agentation }) => ({ default: Agentation })))
  : null;

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError(error) {
      notify('error', error.status === 401 ? 'Your session has ended. Sign in again.' : error.message);
    },
  }),
  defaultOptions: {
    queries: { networkMode: 'always', retry: (failureCount, error) => error.code !== 'TIMEOUT' && globalThis.navigator?.onLine !== false && !(error.status >= 400 && error.status < 500) && failureCount < 1 },
  },
});
function Application() {
  const { pathname } = useLocation();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  return <StoreIdentityProvider>
    {isAdmin
      ? <div className="admin-app min-h-dvh min-w-0 bg-[color:var(--paper)] text-[color:var(--pine)]"><Admin /></div>
      : <div className="customer-app flex min-h-dvh min-w-0 flex-col bg-[color:var(--cream)] text-[color:var(--ink)]"><Customer /></div>}
    <RefreshProgress/>
    {Agentation && <React.Suspense fallback={null}><Agentation /></React.Suspense>}
  </StoreIdentityProvider>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><QueryClientProvider client={queryClient}><BrowserRouter><Application /><Toasts /></BrowserRouter></QueryClientProvider></React.StrictMode>);
