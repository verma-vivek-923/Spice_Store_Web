import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { StoreBrand } from './StoreIdentity.jsx';
import { request } from './api.js';
import { notify } from './notifications.js';

import { useSingleFlight, Spinner } from './Loading.jsx';

export default function AdminLogin({ onLogin }) {
  const once = useSingleFlight();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invalidField, setInvalidField] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { email, password } = event.currentTarget.elements;
    const invalid = !email.validity.valid ? email : !password.validity.valid ? password : null;
    if (invalid) {
      setInvalidField(invalid.name);
      invalid.focus();
      notify('warning', invalid === email ? 'Enter a valid email address.' : 'Enter your password (at least 8 characters).');
      return;
    }

    setBusy(true);
    try {
      const { user } = await request('/auth/admin/login', {
        method: 'POST',
        body: { email: email.value.trim(), password: password.value },
      });
      if (user?.role !== 'ADMIN') {
        notify('warning', 'This account does not have administrator access.');
        return;
      }
      onLogin(user);
      notify('success', 'Signed in to the admin workspace.');
    } catch (error) {
      notify(error.code === 'FORBIDDEN' ? 'warning' : 'error', error.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-signin grid min-h-dvh place-items-center bg-[#eeeee6]">
    <div className="signin-frame grid w-full max-w-[65rem] grid-cols-1 rounded-3xl border border-[#d8ddd3] bg-[#fffdf7] md:min-h-[min(37rem,calc(100dvh-var(--signin-gutter)-var(--signin-gutter)))] md:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
      <div className="signin-brand-pane flex min-w-0 flex-col justify-between gap-[clamp(1rem,4dvh,2rem)] rounded-t-[calc(1.5rem-1px)] p-[clamp(1rem,4dvh,3rem)] md:rounded-bl-[calc(1.5rem-1px)] md:rounded-tr-none">
        <div className="admin-brand"><StoreBrand/></div>
        <div className="hidden md:block">
          <p className="signin-kicker">Store operations</p>
          <p className="signin-display">Behind the<br /> spice cabinet.</p>
          <p className="signin-caption">Manage your catalogue, orders, and fulfilment in one place.</p>
        </div>
        <span className="hidden items-center gap-2 text-sm text-[#e1ece2] md:flex"><ShieldCheck size={17} aria-hidden="true" /> Staff access only</span>
      </div>
      <div className="flex min-w-0 flex-col gap-[clamp(.5rem,2dvh,1rem)] p-[clamp(1rem,4dvh,3rem)]">
        <Link className="signin-back" to="/"><ArrowLeft size={17} aria-hidden="true" /> Back to storefront</Link>
        <div className="signin-form-wrap m-auto w-full max-w-sm">
          <p className="signin-kicker admin-access-label"><ShieldCheck size={16} aria-hidden="true" /> Staff access only</p>
          <h1>Admin sign in</h1>
          <p className="signin-description">Use your administrator account to continue.</p>
          <form onSubmit={once(submit)} noValidate aria-busy={busy}>
            <div className="signin-field">
              <label htmlFor="admin-email">Email address</label>
              <div className="signin-input">
                <Mail size={18} aria-hidden="true" />
                <input id="admin-email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required
                  aria-invalid={invalidField === 'email'} onChange={() => setInvalidField(null)} />
              </div>
            </div>
            <div className="signin-field">
              <label htmlFor="admin-password">Password</label>
              <div className="signin-input">
                <LockKeyhole size={18} aria-hidden="true" />
                <input id="admin-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required minLength={8} maxLength={128}
                  aria-invalid={invalidField === 'password'} onChange={() => setInvalidField(null)} />
                <button className="signin-reveal" type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>
                  {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <button className="signin-submit" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Signing in…' : 'Sign in to admin'}{busy ? <Spinner/> : <ArrowRight size={18} aria-hidden="true" />}</button>
          </form>
        </div>
      </div>
    </div>
  </main>;
}
