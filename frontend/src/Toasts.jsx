import { useSyncExternalStore } from 'react';
import { CheckCircle2, CircleAlert, TriangleAlert, X } from 'lucide-react';
import { dismissNotification, getNotifications, pauseNotification, resumeNotification, subscribe, TOAST_DURATION } from './notifications.js';

const styles = {
  success: { title: 'Done', Icon: CheckCircle2, accent: '#647553', surface: '#eff4e9', border: '#d9e3d0' },
  warning: { title: 'Check this', Icon: TriangleAlert, accent: '#94651b', surface: '#fff5dc', border: '#eee0ba' },
  error: { title: 'Something went wrong', Icon: CircleAlert, accent: '#b94b40', surface: '#fff0ed', border: '#edd3ce' },
};

export default function Toasts() {
  const items = useSyncExternalStore(subscribe, getNotifications);
  return <div className="fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[1100] grid max-h-[calc(100dvh-2rem)] gap-2.5 overflow-y-auto overscroll-contain empty:hidden sm:left-auto sm:w-[26rem]" aria-label="Notifications">
    {items.map(({ id, type, message }) => {
      const { title, Icon, accent, surface, border } = styles[type];
      return <div key={id} className="toast-card grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 py-2 pl-3 pr-1 font-sans sm:gap-3 sm:py-3 sm:pl-4"
        style={{ '--toast-accent': accent, '--toast-surface': surface, '--toast-border': border, '--toast-duration': `${TOAST_DURATION}ms` }}
        onMouseEnter={() => pauseNotification(id)} onMouseLeave={event => {
          if (!event.currentTarget.contains(document.activeElement)) resumeNotification(id);
        }}
        onFocus={() => pauseNotification(id)} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) resumeNotification(id);
        }}>
        <span className="toast-icon-wrap"><Icon size={20} aria-hidden="true" /></span>
        <div className="[overflow-wrap:anywhere]" role={type === 'error' ? 'alert' : 'status'} aria-atomic="true">
          <strong className="toast-title font-bold">{title}</strong>
          <p className="mt-0.5 text-sm">{message}</p>
        </div>
        <button className="toast-dismiss grid size-11 place-items-center rounded-lg" type="button" aria-label="Dismiss notification" onClick={() => dismissNotification(id)}><X size={18} aria-hidden="true" /></button>
      </div>;
    })}
  </div>;
}
