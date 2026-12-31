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

// Keep the uploaded wordmark's colours and clip only the tab icon to a circle.
function tabIcon(logo) {
  const canvas = window.document.createElement('canvas');
  const size = 128;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return '/favicon.svg';
  const scale = size / Math.max(logo.naturalWidth, logo.naturalHeight);
  const width = Math.max(1, Math.round(logo.naturalWidth * scale));
  const height = Math.max(1, Math.round(logo.naturalHeight * scale));
  const x = Math.floor((size - width) / 2);
  const y = Math.floor((size - height) / 2);
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2, 0, 2 * Math.PI);
  context.clip();
  context.fillStyle = '#fffaf4';
  context.fillRect(0, 0, size, size);
  // Blend the logo's white canvas into the cream background.
  context.globalCompositeOperation = 'multiply';
  context.imageSmoothingQuality = 'high';
  context.drawImage(logo, x, y, width, height);
  context.strokeStyle = '#e7caba';
  context.lineWidth = 4;
  context.stroke();
  return canvas.toDataURL();
}

export function StoreIdentityProvider({ children }) {
  const { data, isPending } = useQuery({
    queryKey: ['home'],
    queryFn: () => request('/home'),
    select: publishedSite,
  });
  const site = data ?? (isPending ? loadingSite : fallback);
  useEffect(() => { window.document.title = site.name; }, [site.name]);
  const logoUrl = site.branding?.logoUrl;
  useEffect(() => {
    if (!logoUrl) return;
    const icon = window.document.querySelector('link[rel="icon"]');
    const fallbackUrl = icon.href;
    const logo = new window.Image();
    logo.crossOrigin = 'anonymous';
    logo.onload = () => { icon.href = tabIcon(logo); };
    logo.src = logoUrl;
    return () => {
      logo.onload = null;
      icon.href = fallbackUrl;
    };
  }, [logoUrl]);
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
