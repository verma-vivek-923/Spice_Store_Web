import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Customer from './Customer.jsx';
import Admin from './Admin.jsx';
import './styles.css';
import './admin.css';
import './root.css';
const queryClient = new QueryClient();
function Application() {
  const { pathname } = useLocation();
  return pathname === '/admin' || pathname.startsWith('/admin/') ? <div className="admin-app"><Admin /></div> : <div className="customer-app"><Customer /></div>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><QueryClientProvider client={queryClient}><BrowserRouter><Application /></BrowserRouter></QueryClientProvider></React.StrictMode>);
