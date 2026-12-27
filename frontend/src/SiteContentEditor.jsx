import { useEffect, useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpenText, ChevronRight, CircleHelp, FileText, Image, LayoutTemplate, ListPlus, LoaderCircle, MessageCircle, PanelTop, Save, ShieldCheck, Sparkles, Store, Trash2 } from 'lucide-react';
import { request as api } from './api.js';
import { notify } from './notifications.js';
import { defaultSiteContent, resolveSiteContent } from './siteContent.js';

const sections = [
  ['branding', Store, 'App name & logo', 'Set the name and logo shown in the store header.'],
  ['announcement', PanelTop, 'Announcement bar', 'The small message at the very top of the storefront.'],
  ['hero', Sparkles, 'Hero', 'Create, edit, reorder, or remove homepage hero slides.'],
  ['catalogue', LayoutTemplate, 'Catalogue', 'The heading and call-to-action above your products.'],
  ['process', Image, 'Process', 'The title above your process video.'],
  ['story', BookOpenText, 'Our story', 'The image and copy introducing your store.'],
  ['quality', FileText, 'Quality documents', 'The heading for laboratory reports and certificates.'],
  ['contact', MessageCircle, 'Contact', 'The customer-support callout near the bottom of the page.'],
  ['reviews', MessageCircle, 'Reviews', 'The title and actions for customer reviews.'],
  ['footerBenefits', ShieldCheck, 'Bottom benefits', 'The reassurance row before the FAQs.'],
  ['faq', CircleHelp, 'FAQs', 'Add, edit, or remove frequently asked questions.'],
];

const fieldSets = {
  branding: [['name', 'Store name'], ['accent', 'Name accent']],
  announcement: [['text', 'Message'], ['actionLabel', 'Button label'], ['actionUrl', 'Button link']],
  catalogue: [['label', 'Eyebrow'], ['title', 'Title'], ['copy', 'Description', 'textarea'], ['action', 'Button label']],
  process: [['title', 'Section heading']],
  story: [['copy', 'Story', 'textarea'], ['title', 'Heading'], ['label', 'Eyebrow'], ['alt', 'Image description'], ['action', 'Button label']],
  quality: [['label', 'Eyebrow'], ['title', 'Title']],
  contact: [['label', 'Eyebrow'], ['title', 'Title'], ['copy', 'Description', 'textarea'], ['action', 'Primary button label'], ['whatsappAction', 'WhatsApp button label']],
  reviews: [['label', 'Eyebrow'], ['title', 'Title'], ['readAction', 'Read-review button'], ['writeAction', 'Write-review button']],
};

function Field({ label, value, type = 'text', onChange }) {
  const id = useId();
  return <label htmlFor={id}>{label}{type === 'textarea' ? <textarea id={id} value={value || ''} onChange={event => onChange(event.target.value)} /> : <input id={id} type={type} value={value || ''} onChange={event => onChange(event.target.value)} />}</label>;
}

function MediaField({ label, value, onChange, video = false }) {
  const [busy, setBusy] = useState(false);
  const upload = async event => {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/admin/${video ? 'site-videos' : 'product-images'}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': file.type }, body: file });
      const result = await response.json();
      if (!response.ok || !result.data?.url) throw new Error(result.error?.message || 'Upload failed.');
      const apiBase = import.meta.env.VITE_API_BASE_URL;
      const mediaUrl = result.data.url.startsWith('/') && apiBase?.startsWith('http') ? new window.URL(result.data.url, apiBase).href : result.data.url;
      onChange(mediaUrl); notify('success', `${label} uploaded. Publish changes to show it on your store.`);
    } catch (error) { notify('error', error.message); } finally { setBusy(false); event.target.value = ''; }
  };
  return <div className="content-media"><div className="content-media-preview">{value ? video ? <video src={value} controls /> : <img src={value} alt="Current selection" /> : <Image size={30} />}</div><div><strong>{label}</strong><p>{video ? 'MP4 or WebM, up to 50 MB' : 'JPEG, PNG or WebP, up to 5 MB'}</p><label className="content-upload">{busy ? 'Uploading…' : value ? 'Replace file' : 'Choose file'}<input type="file" accept={video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} disabled={busy} onChange={upload} /></label>{value && <button type="button" className="content-remove-media" onClick={() => onChange('')}>Remove</button>}</div></div>;
}

function Repeater({ items, onChange, kind, onSave, saving }) {
  const [editing, setEditing] = useState(null);
  const add = () => { onChange([...items, kind === 'hero' ? { label: '', title: 'New slide', copy: '', image: '', alt: '', action: '', target: '/shop' } : kind === 'video' ? { src: '', title: 'New video', description: '' } : kind === 'faq' ? { question: 'New question', answer: '' } : 'New benefit']); setEditing(items.length); };
  const update = (index, value) => onChange(items.map((item, itemIndex) => itemIndex === index ? value : item));
  return <div className="content-repeater">{items.map((item, index) => <article key={`${kind}-${index}`} className="content-repeat-card">
    <div className="content-repeat-head">{(kind === 'hero' || kind === 'video') && <div className="content-repeat-thumbnail" aria-hidden="true">{kind === 'hero' && item.image ? <img src={item.image} alt="" /> : kind === 'video' && item.src ? <video src={item.src} preload="metadata" muted playsInline /> : <Image size={20} />}</div>}<div className="content-summary"><small>{kind === 'hero' ? 'SLIDE' : kind === 'video' ? 'VIDEO' : kind === 'faq' ? 'QUESTION' : 'BENEFIT'} {index + 1}</small><strong>{typeof item === 'string' ? item : item.title || item.question || 'Untitled'}</strong><span>{item.copy || item.description || item.answer}</span></div><button type="button" className="secondary" aria-expanded={editing === index} onClick={() => setEditing(editing === index ? null : index)}>{editing === index ? 'Close' : 'Edit'}</button></div>
    {editing === index && <><div className="content-fields">{kind === 'hero' ? <><MediaField label="Slide image" value={item.image} onChange={value => update(index, { ...item, image: value })} />{[['copy', 'Description', 'textarea'], ['title', 'Heading'], ['label', 'Eyebrow'], ['alt', 'Image description'], ['action', 'Button label'], ['target', 'Button link']].map(([key, label, type]) => <Field key={key} label={label} type={type} value={item[key]} onChange={value => update(index, { ...item, [key]: value })} />)}</> : kind === 'video' ? <><MediaField label="Video" video value={item.src} onChange={value => update(index, { ...item, src: value })} /><Field label="Caption" value={item.title} onChange={value => update(index, { ...item, title: value })} /><Field label="Description" type="textarea" value={item.description} onChange={value => update(index, { ...item, description: value })} /></> : kind === 'faq' ? <><Field label="Question" value={item.question} onChange={value => update(index, { ...item, question: value })} /><Field label="Answer" type="textarea" value={item.answer} onChange={value => update(index, { ...item, answer: value })} /></> : <Field label="Benefit text" value={item} onChange={value => update(index, value)} />}</div><div className="content-item-actions"><button type="button" className="content-delete" onClick={() => { onChange(items.filter((_, i) => i !== index)); setEditing(null); }}><Trash2 size={16} />Delete</button><button type="button" className="primary" disabled={saving} onClick={async () => { if (await onSave()) setEditing(null); }}>Save item</button></div></>}
  </article>)}<button type="button" className="content-add" onClick={add}><ListPlus size={18} />Add {kind === 'faq' ? 'question' : kind === 'hero' ? 'hero slide' : kind === 'video' ? 'video' : 'benefit'}</button></div>;
}

export default function SiteContentEditor() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['admin', 'site-content'], queryFn: () => api('/admin/site-content') });
  const { data: settingsData } = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api('/admin/settings') });
  const [content, setContent] = useState(defaultSiteContent);
  const [settings, setSettings] = useState({});
  const [active, setActive] = useState('branding');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setContent(resolveSiteContent(data.content)); }, [data]);
  useEffect(() => { if (settingsData) setSettings(settingsData.settings || {}); }, [settingsData]);
  const activeEntry = sections.find(([key]) => key === active);
  const updateSection = (key, value) => setContent(current => ({ ...current, [key]: value }));
  const updateField = (key, field, value) => updateSection(key, { ...content[key], [field]: value });
  const save = async event => { event?.preventDefault(); setSaving(true); try { if (active === 'contact') await api('/admin/settings', { method: 'PUT', body: { supportEmail: settings.supportEmail || null, supportPhone: settings.supportPhone || null, supportWhatsApp: settings.supportWhatsApp || null } }); await api('/admin/site-content', { method: 'PUT', body: { content } }); queryClient.invalidateQueries({ queryKey: ['home'] }); queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }); notify('success', 'Website content published.'); return true; } catch (error) { notify('error', error.message); return false; } finally { setSaving(false); } };
  if (isPending) return <p role="status">Loading website content…</p>;
  if (isError) return <button className="secondary" onClick={() => refetch()}>Retry loading content</button>;
  const [, ActiveIcon, activeTitle, activeDescription] = activeEntry;
  return <div className="content-editor">
    <div className="content-editor-intro"><div><p>STOREFRONT</p><h1>Website content</h1><span>Update each section of the live store from one place.</span></div><a className="secondary" href="/" target="_blank" rel="noreferrer">Preview website <ChevronRight size={17} /></a></div>
    <div className="content-editor-layout"><aside className="content-section-nav" aria-label="Website sections"><p>PAGE SECTIONS</p>{sections.map(([key, Icon, label]) => <button type="button" key={key} className={key === active ? 'active' : ''} onClick={() => setActive(key)}><Icon size={18} /><span>{label}</span><ChevronRight size={16} /></button>)}</aside>
      <form className="content-form" onSubmit={save}><header><span className="content-icon"><ActiveIcon size={20} /></span><div><p>EDIT SECTION</p><h2>{activeTitle}</h2><small>{activeDescription}</small></div></header>
        {active === 'branding' && <div className="content-fields"><MediaField label="Store logo" value={content.branding.logoUrl} onChange={value => updateField('branding', 'logoUrl', value)} /></div>}
        {active === 'story' && <div className="content-fields"><MediaField label="Story image" value={content.story.image} onChange={value => updateField('story', 'image', value)} /></div>}
        {active === 'process' && <Repeater key="video" kind="video" onSave={save} saving={saving} items={content.process.videos ?? ((content.process.video ?? settings.processVideoUrl) ? [{ src: content.process.video ?? settings.processVideoUrl, title: content.process.videoTitle, description: content.process.videoDescription }] : [])} onChange={value => updateField('process', 'videos', value)} />}
        {['catalogue', 'quality', 'reviews'].includes(active) && <div className="content-manage"><strong>{active === 'catalogue' ? 'Manage the products customers see' : active === 'quality' ? 'Manage reports and certificates' : 'Manage customer reviews'}</strong><p>{active === 'catalogue' ? 'Add and edit products and their images in your catalogue.' : active === 'quality' ? 'Add documents and control which are published.' : 'Review links are configured in store settings.'}</p><a href={active === 'catalogue' ? '/admin/catalogue' : active === 'quality' ? '/admin/quality' : '/admin/settings'}>Open {active === 'catalogue' ? 'products' : active === 'quality' ? 'quality documents' : 'settings'} →</a></div>}
        {fieldSets[active] && <div className="content-fields">{fieldSets[active].map(([key, label, type]) => <Field key={key} label={label} type={type} value={content[active][key]} onChange={value => updateField(active, key, value)} />)}</div>}
        {active === 'contact' && <div className="content-fields content-fields--top"><Field label="Support email" type="email" value={settings.supportEmail} onChange={value => setSettings(current => ({ ...current, supportEmail: value }))} /><Field label="Support phone" type="tel" value={settings.supportPhone} onChange={value => setSettings(current => ({ ...current, supportPhone: value }))} /><Field label="WhatsApp number" type="tel" value={settings.supportWhatsApp} onChange={value => setSettings(current => ({ ...current, supportWhatsApp: value }))} /></div>}
        {active === 'hero' && <Repeater kind="hero" onSave={save} saving={saving} items={content.hero.slides} onChange={value => updateField('hero', 'slides', value)} />}
        {active === 'footerBenefits' && <Repeater kind="benefit" onSave={save} saving={saving} items={content[active]} onChange={value => updateSection(active, value)} />}
        {active === 'faq' && <><div className="content-fields content-fields--top"><Field label="Eyebrow" value={content.faq.label} onChange={value => updateField('faq', 'label', value)} /><Field label="Title" value={content.faq.title} onChange={value => updateField('faq', 'title', value)} /></div><Repeater kind="faq" onSave={save} saving={saving} items={content.faq.items} onChange={value => updateField('faq', 'items', value)} /></>}
        <footer><span>Publish after removing an item or editing section details.</span><button className="primary" disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : <Save />} {saving ? 'Publishing…' : 'Publish changes'}</button></footer>
      </form>
    </div>
  </div>;
}
