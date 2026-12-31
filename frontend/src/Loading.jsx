import { useRef, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { ImageOff } from 'lucide-react';
import './loading.css';

export function LoadingImage({ src, alt, className = '', onError, ...props }) {
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <ImageOff size={20} role="img" aria-label="Image unavailable"/>;
  return <img {...props} key={src} src={src} alt={alt} className={`wait-photo ${className}`}
    onLoad={event => { event.currentTarget.dataset.ready = 'true'; }}
    onError={onError ?? (() => setFailed(src))}/>;
}

export function Spinner({ label }) {
  return <span className="wait-spin" role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}>
    {label && <span className="sr-only">{label}</span>}
  </span>;
}

// Reserve the final geometry immediately. Only paint the placeholders for slower responses.
export function Skeleton({ label, kind = 'rows', count = 3, layout = '' }) {
  return <div role="status" className={`wait-block wait-${kind}`}>
    <span className="sr-only">{label}</span>
    <div className={`wait-shapes ${layout}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div className="wait-piece" key={i}>
        <div className="wait-media"/>
        <div className="wait-copy"><div/><div/><div/></div>
        <div className="wait-end"/>
      </div>)}
    </div>
  </div>;
}

export function Retry({ onRetry, children = 'Try again' }) {
  return <button type="button" className="wait-retry" onClick={() => onRetry()}>{children}</button>;
}

// Refetches retain their content. Initial reads use the local skeleton instead.
export function RefreshProgress() {
  const fetching = useIsFetching({ predicate: query => query.state.data !== undefined });
  return fetching ? <div className="wait-refresh" role="status"><span className="sr-only">Updating content…</span></div> : null;
}

// The ref also covers two activations before React commits the disabled state.
export function useSingleFlight() {
  const locked = useRef(false);
  return action => async (...args) => {
    if (locked.current) {
      args[0]?.preventDefault?.();
      return;
    }
    locked.current = true;
    try { return await action(...args); }
    finally { locked.current = false; }
  };
}

export function useAction() {
  const once = useSingleFlight();
  const [pending, setPending] = useState(null);
  const run = once(async (key, action) => {
    setPending(key);
    try { return await action(); }
    finally { setPending(null); }
  });
  return { pending, run };
}

export function AsyncButton({ onClick, disabled, children, progress = 'Saving…', ...props }) {
  const { pending, run } = useAction();
  return <button type="button" {...props} aria-busy={!!pending} disabled={disabled || !!pending}
    onClick={event => run(true, () => onClick(event))}>
    {pending ? <><Spinner label={progress ? undefined : props['aria-label']}/>{progress}</> : children}
  </button>;
}

export function AsyncForm({ onSubmit, label, children, onBusyChange }) {
  const { pending, run } = useAction();
  return <form aria-busy={!!pending} onSubmit={event => {
    event.preventDefault();
    run(true, async () => {
      onBusyChange?.(true);
      try { await onSubmit(event); }
      finally { onBusyChange?.(false); }
    });
  }}>
    <fieldset disabled={!!pending} className="contents">{children}</fieldset>
    <button type="submit" className="primary" disabled={!!pending} aria-busy={!!pending}>
      {pending ? <><Spinner/>Saving…</> : label}
    </button>
  </form>;
}
