import { createContext, useContext, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Leaf, ShieldCheck } from 'lucide-react';
import { request } from './api.js';
import { resolveSiteContent } from './siteContent.js';

const SiteContext = createContext(null);
export const useStoreSite = () => useContext(SiteContext);

function publishedSite(data) {
  const { branding, announcement } = resolveSiteContent(data?.homeContent?.siteContent);
  const name = [branding.name, branding.accent].filter(Boolean).join(' ').trim();
  return { branding, announcement, name: name || 'Spice store' };
}

const loadingSite = { name: 'Spice store', branding: null, announcement: publishedSite().announcement };
const fallback = { ...loadingSite, branding: { name: loadingSite.name } };

export function StoreIdentityProvider({ children }) {
  const { data, isPending } = useQuery({
    queryKey: ['home'],
    queryFn: () => request('/home'),
    select: publishedSite,
  });
  const site = data ?? (isPending ? loadingSite : fallback);
  useEffect(() => { window.document.title = site.name; }, [site.name]);
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

export function StoreBrand() {
  const { branding, name } = useStoreSite();
  const [failedLogo, setFailedLogo] = useState('');
  if (!branding) return <span className="brand-placeholder" aria-hidden="true"/>;
  return <>
    <span className="brand-mark" aria-hidden="true">
      {branding.logoUrl && branding.logoUrl !== failedLogo
        ? <img src={branding.logoUrl} alt="" onError={() => setFailedLogo(branding.logoUrl)}/>
        : <Leaf size={22}/>}
    </span>
    <span className="brand-name">
      {branding.name && branding.accent && <span>{branding.name}</span>}
      <b>{branding.accent || name}</b>
    </span>
  </>;
}

// Seed the colour with the account ID so it stays the same across sessions and devices.
function avatarColour(user) {
  const key = user.id || user._id || user.email || user.name || '';
  let seed = 0;
  for (const char of String(key)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return `hsl(${seed % 360} ${48 + (seed >>> 8) % 24}% ${25 + (seed >>> 16) % 6}%)`;
}

export function AccountAvatar({ user }) {
  const admin = user.role === 'ADMIN';
  const initial = (user.name?.trim() || user.email || (admin ? 'Admin' : 'User')).charAt(0).toUpperCase();
  return <span className={`profile-ring${admin ? ' is-admin' : ''}`} aria-hidden="true"
    style={{ '--avatar-colour': avatarColour(user) }}>
    <span className="profile-initial">{initial}</span>
    {admin && <ShieldCheck className="profile-badge" size={16} strokeWidth={2.4}/>}
  </span>;
}
