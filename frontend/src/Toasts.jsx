import { useSyncExternalStore } from 'react';
import { CheckCircle2, CircleAlert, TriangleAlert, X } from 'lucide-react';
import { dismissNotification, getNotifications, pauseNotification, resumeNotification, subscribe } from './notifications.js';

const styles = {
  success: { title: 'Done', Icon: CheckCircle2, accent: '[--toast-accent:#356146]' },
  warning: { title: 'Check this', Icon: TriangleAlert, accent: '[--toast-accent:#8a5618]' },
  error: { title: 'Something went wrong', Icon: CircleAlert, accent: '[--toast-accent:#a5362a]' },
};

export default function Toasts() {
  const items = useSyncExternalStore(subscribe, getNotifications);
  return <div className="fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[1100] grid max-h-[calc(100dvh-2rem)] gap-2.5 overflow-y-auto overscroll-contain empty:hidden sm:left-auto sm:w-[26rem]" aria-label="Notifications">
    {items.map(({ id, type, message }) => {
      const { title, Icon, accent } = styles[type];
      return <div key={id} className={`toast-card grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-xl border border-[#d9ddd5] border-s-4 border-s-[color:var(--toast-accent)] bg-[#fffdf7] py-2 pl-3 pr-1 font-sans text-[#233129] shadow-md sm:gap-3 sm:py-3 sm:pl-4 ${accent}`}
        onMouseEnter={() => pauseNotification(id)} onMouseLeave={event => {
          if (!event.currentTarget.contains(document.activeElement)) resumeNotification(id);
        }}
        onFocus={() => pauseNotification(id)} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) resumeNotification(id);
        }}>
        <Icon className="mt-1 text-[color:var(--toast-accent)]" size={20} aria-hidden="true" />
        <div className="[overflow-wrap:anywhere]" role={type === 'error' ? 'alert' : 'status'} aria-atomic="true">
          <strong className="font-bold">{title}</strong>
          <p className="mt-0.5 text-sm">{message}</p>
        </div>
        <button className="grid size-11 place-items-center rounded-lg hover:bg-[#eeeae0]" type="button" aria-label="Dismiss notification" onClick={() => dismissNotification(id)}><X size={18} aria-hidden="true" /></button>
      </div>;
    })}
  </div>;
}
