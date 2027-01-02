import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpenText, Check, ChevronRight, CircleHelp, CloudUpload, ExternalLink, FileText, Image, LayoutTemplate, ListPlus, Mail, MessageCircle, PanelTop, Pencil, Phone, ShieldCheck, Sparkles, Store, Trash2, Upload, Video, X } from 'lucide-react';
import { LoadingImage, useSingleFlight, Skeleton, Spinner } from './Loading.jsx';
import { uploadFile, mediaUrl, request as api } from './api.js';
import { notify } from './notifications.js';
import { defaultSiteContent, resolveSiteContent } from './siteContent.js';
import PhoneInput from './PhoneInput.jsx';
import { contactKeys, moveItem, orderedKeys, qualityKeys } from './homepage.js';
import { MoveButtons, Showcase } from './ContentItems.jsx';

const sections = [
  ['branding', Store, 'App name & logo', 'Set the name and logo for the storefront and admin dashboard.'],
  ['announcement', PanelTop, 'Announcement bar', 'The small message at the very top of the storefront.'],
  ['hero', Sparkles, 'Hero', 'Create, edit, reorder, or remove homepage hero slides.'],
  ['benefits', ShieldCheck, 'Top benefits', 'The reassurance row below the hero.'],
  ['catalogue', LayoutTemplate, 'Catalogue', 'The heading and call-to-action above your products.'],
  ['process', Image, 'Process', 'The title above your process video.'],
  ['story', BookOpenText, 'Our story', 'The image and copy introducing your store.'],
  ['quality', FileText, 'Quality documents', 'The heading for laboratory reports and certificates.'],
  ['contact', MessageCircle, 'Contact', 'The customer-support callout near the bottom of the page.'],
  ['reviews', MessageCircle, 'Reviews', 'The title and actions for customer reviews.'],
  ['footerBenefits', ShieldCheck, 'Bottom benefits', 'The reassurance row before the FAQs.'],
  ['faq', CircleHelp, 'FAQs', 'Add, edit, or remove frequently asked questions.'],
];

const sectionGroups = [
  ['Store identity', ['branding', 'announcement']],
  ['Homepage', ['hero', 'benefits', 'catalogue', 'process', 'story', 'quality', 'contact', 'reviews']],
  ['Page footer', ['footerBenefits', 'faq']],
];
const categoryEnds = sectionGroups.slice(0, -1).map(([, keys]) => keys.at(-1));
const compactEditorQuery = '(max-width: 900px)';

function SectionTabs({ active, onSelect, disabled }) {
  const strip = useRef(null);
  const selected = sections.findIndex(([key]) => key === active);

  useEffect(() => {
    const row = strip.current;
    const tab = row.children[selected];
    const reveal = () => {
      if (tab.offsetLeft < row.scrollLeft || tab.offsetLeft + tab.offsetWidth > row.scrollLeft + row.clientWidth) {
        row.scrollLeft = tab.offsetLeft;
      }
    };
    reveal();
    window.addEventListener('resize', reveal);
    return () => window.removeEventListener('resize', reveal);
  }, [selected]);

  function jumpToCategory(key) {
    const row = strip.current;
    const index = sections.findIndex(([section]) => section === key);
    row.scrollLeft = row.children[index].offsetLeft;
    onSelect(key);
  }

  function navigate(event) {
    const next = {
      ArrowRight: (selected + 1) % sections.length,
      ArrowLeft: (selected + sections.length - 1) % sections.length,
      Home: 0,
      End: sections.length - 1,
    }[event.key];
    if (next === undefined || disabled) return;
    event.preventDefault();
    strip.current.children[next].focus({ preventScroll: true });
    onSelect(sections[next][0]);
  }

  return <>
    <div className="content-categories">
      {sectionGroups.map(([label, keys]) => <button key={label} type="button" disabled={disabled}
        aria-current={keys.includes(active) ? 'true' : undefined}
        onClick={() => jumpToCategory(keys[0])}>{label}</button>)}
    </div>
    <div className="content-tabs" ref={strip} role="tablist" aria-label="Page sections" onKeyDown={navigate}>
      {sections.map(([key, , label]) => <button key={key} type="button" role="tab" id={`section-tab-${key}`}
        className={categoryEnds.includes(key) ? 'category-end' : undefined}
        aria-controls="section-panel" aria-selected={active === key} tabIndex={active === key ? 0 : -1}
        disabled={disabled} onClick={() => onSelect(key)}>{label}</button>)}
    </div>
  </>;
}

const fieldSets = {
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

function InlineField({ label, value, onSave, saving }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  return <div className="content-inline-field"><div><small>{label}</small>{editing ? <input aria-label={label} value={draft} onChange={event => setDraft(event.target.value)} /> : <p>{value || 'Not set'}</p>}</div>{editing ? <div className="content-card-actions"><button type="button" aria-label={`Cancel editing ${label}`} onClick={() => setEditing(false)}><X size={18}/></button><button type="button" aria-label={`Save ${label}`} disabled={saving} onClick={async () => { if (await onSave(draft)) setEditing(false); }}>{saving ? <Spinner label="Saving"/> : <Check size={18}/>}</button></div> : <button type="button" aria-label={`Edit ${label}`} onClick={() => { setDraft(value || ''); setEditing(true); }}><Pencil size={18}/></button>}</div>;
}

function MediaField({ label, value, onChange, video = false, onBusyChange }) {
  const once = useSingleFlight();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const hintId = useId();
  const mounted = useRef(true);
  // Apply the uploaded URL to the latest draft, including edits made during the request.
  const applyChange = useRef(onChange);
  useEffect(() => { applyChange.current = onChange; }, [onChange]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; onBusyChange?.(false); };
  }, [onBusyChange]);

  const formats = video ? ['video/mp4', 'video/webm'] : ['image/jpeg', 'image/png', 'image/webp'];
  const maxMB = video ? 50 : 5;
  const formatLabel = video ? 'MP4 or WebM' : 'JPEG, PNG or WebP';
  const upload = async files => {
    if (busy || !files.length) return;
    if (files.length !== 1) return setError('Choose one file at a time.');
    const file = files[0];
    if (!formats.includes(file.type)) return setError(`Choose a file in one of these formats — ${formatLabel}.`);
    if (!file.size) return setError('This file is empty. Choose another file.');
    if (file.size > maxMB * 1024 * 1024) return setError(`This file is too large. Choose a file of ${maxMB} MB or less.`);
    setError('');
    setProgress(0);
    setBusy(true);
    onBusyChange?.(true);
    try {
      const { url } = await uploadFile(video ? '/admin/site-videos' : '/admin/product-images', file, fraction => {
        if (mounted.current) setProgress(Math.floor(fraction * 100));
      });
      const uploadedUrl = url.startsWith('/') && /^https?:\/\//i.test(import.meta.env.VITE_API_BASE_URL || '') ? mediaUrl(url) : url;
      if (mounted.current) {
        applyChange.current(uploadedUrl);
        notify('success', `${label} uploaded. Save changes to show it on your store.`);
      }
    } catch (error) {
      if (mounted.current) setError(error.message);
    } finally {
      if (mounted.current) { setBusy(false); onBusyChange?.(false); }
    }
  };
  const EmptyIcon = video ? Video : Image;
  return <div className={`content-media${dragging ? ' is-dragging' : ''}`} aria-busy={busy}
    onDragOver={event => { event.preventDefault(); if (!busy && event.dataTransfer.types.includes('Files')) setDragging(true); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={event => { event.preventDefault(); setDragging(false); once(upload)(event.dataTransfer.files); }}>
    <div className="content-media-row">
      <div className="content-media-preview">
        {!value ? <EmptyIcon size={24} aria-hidden="true" /> : video
          ? <video src={value} controls preload="metadata" aria-label={label} />
          : <LoadingImage src={value} alt={label} />}
      </div>
      <div className="content-media-details">
        <strong>{label}</strong>
        <p id={hintId}>{formatLabel} up to {maxMB} MB</p>
        <span className="content-drop-hint">{dragging ? 'Drop to upload' : 'Drag and drop here'}</span>
      </div>
      <div className="content-media-actions">
        <label className="content-upload">
          {busy ? <Spinner/> : <Upload size={16} />}
          {busy ? <span role="status">{progress === 100 ? 'Processing…' : `Uploading ${progress}%`}</span> : value ? 'Replace file' : 'Choose file'}
          <input type="file" accept={formats.join(',')} disabled={busy} aria-describedby={hintId}
            onChange={event => { once(upload)(event.target.files); event.target.value = ''; }} />
        </label>
        {value && <button type="button" className="content-remove-media" disabled={busy}
          onClick={() => { setError(''); onChange(''); }}><Trash2 size={16} />Remove</button>}
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function ContactCards({ settings, onSave, saving, order, onMove }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const cards = {
    supportPhone: ['Mobile', 'tel', Phone],
    supportWhatsApp: ['WhatsApp', 'tel', MessageCircle],
    supportEmail: ['Email', 'email', Mail],
  };
  return <div className="content-repeater">
    <div className="repeat-toolbar"><h3>Contact methods</h3></div>
    {order.map((key, index) => {
    const [label, type, Icon] = cards[key];
    return <article key={key} className="content-repeat-card">
    <div className="content-repeat-head">
      <span className="repeat-position">{index + 1}</span>
      <span className="content-repeat-thumbnail" aria-hidden="true"><Icon size={21} /></span>
      <div className="content-summary"><strong>{label}</strong><span>{settings[key] || 'Not set'}</span></div>
      <div className="content-card-actions">
      {editing !== key && <MoveButtons name={label} index={index} count={order.length} disabled={editing !== null || saving} onMove={delta => onMove(moveItem(order, index, delta))} />}
      {editing === key ? <><button type="button" className="secondary" disabled={saving} onClick={() => setEditing(null)}>Cancel</button><button type="button" className="primary" disabled={saving} onClick={async () => { if (await onSave(key, draft.trim())) setEditing(null); }}>{saving ? <><Spinner/>Saving…</> : 'Save'}</button></> : <button type="button" className="secondary" disabled={editing !== null || saving} aria-expanded="false" onClick={() => { setDraft(settings[key] || ''); setEditing(key); }}><Pencil size={15} aria-hidden="true" />Edit</button>}</div></div>
    {editing === key && <div className="content-fields">{type === 'tel' ? <PhoneInput label={`${label} number`} value={draft} onChange={setDraft} /> : <Field label="Email address" type="email" value={draft} onChange={setDraft} />}<p className="content-editor-help">Clear the field to remove this contact method.</p></div>}
  </article>; })}</div>;
}

function Repeater({ items, onChange, kind, onSave, saving, uploading, setUploading }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(null);

  const add = () => { setDraft(kind === 'hero' ? { label: '', title: 'New slide', copy: '', image: '', alt: '', action: '', target: '/shop' } : kind === 'video' ? { src: '', title: 'New video', description: '' } : kind === 'faq' ? { question: 'New question', answer: '' } : 'New benefit'); setEditing(items.length); };
  const [keys, setKeys] = useState(() => items.map((_, index) => index));
  const nextKey = useRef(items.length);
  const move = (index, delta) => {
    setKeys(moveItem(keys, index, delta));
    onChange(moveItem(items, index, delta));
  };
  const update = (_index, value) => setDraft(value);
  const displayedItems = editing === items.length ? [...items, draft] : items;
  const listTitle = { hero: 'Slides', video: 'Videos', faq: 'Questions', benefit: 'Benefits' }[kind];
  const newCard = useRef(null);
  useEffect(() => {
    if (editing === items.length) newCard.current?.querySelector('input:not([type=file]), textarea')?.focus();
  }, [editing, items.length]);
  return <div className="content-repeater">
    <div className="repeat-toolbar">
      <h3>{listTitle} <span className="picker-count">{displayedItems.length}</span></h3>
      <button type="button" className="content-add" disabled={editing !== null} onClick={add}><ListPlus size={18} />Add {kind === 'faq' ? 'question' : kind === 'hero' ? 'hero slide' : kind === 'video' ? 'video' : 'benefit'}</button>
    </div>
    {!displayedItems.length && <p className="content-editor-help">No items yet.</p>}
    {displayedItems.map((savedItem, index) => {
      const item = editing === index ? draft : savedItem;
      const description = item.copy || item.description || item.answer;
      return <article key={keys[index] ?? 'new'} ref={index === items.length ? newCard : null} className="content-repeat-card">
    <div className="content-repeat-head">
      <span className="repeat-position">{index + 1}</span>
      {(kind === 'hero' || kind === 'video') && <div className="content-repeat-thumbnail" aria-hidden="true">{kind === 'hero' && item.image ? <LoadingImage src={item.image} alt="" /> : kind === 'video' && item.src ? <video src={item.src} preload="metadata" muted playsInline /> : <Image size={20} />}</div>}
      <div className="content-summary">
        <strong>{typeof item === 'string' ? item : item.title || item.question || 'Untitled'}</strong>
        {description && editing !== index && <span title={description}>{description}</span>}
      </div>
      <div className="content-card-actions">
      {editing !== index && index < items.length && <MoveButtons index={index} count={items.length}
        name={typeof item === 'string' ? item : item.title || item.question || kind + ' ' + (index + 1)}
        disabled={editing !== null || saving} onMove={delta => move(index, delta)} />}
      {editing === index ? <><button type="button" className="secondary" disabled={saving} onClick={() => { setEditing(null); setDraft(null); setUploading(false); }}>Cancel</button><button type="button" className="primary" disabled={saving || uploading} onClick={async () => { const next = index === items.length ? [...items, draft] : items.map((entry, i) => i === index ? draft : entry); if (await onSave(next)) { if (index === items.length) setKeys([...keys, nextKey.current++]); onChange(next); setEditing(null); setDraft(null); } }}>{saving ? <><Spinner/>Saving…</> : 'Save'}</button></> : <button type="button" className="secondary" disabled={editing !== null} aria-expanded="false" onClick={() => { setDraft(typeof savedItem === 'object' ? { ...savedItem } : savedItem); setEditing(index); }}><Pencil size={15} aria-hidden="true" />Edit</button>}
      {index < items.length && <button type="button" className="content-delete-icon" aria-label={`Delete ${kind} ${index + 1}`} title="Delete" disabled={saving || (editing !== null && editing !== index)} onClick={() => { if (!window.confirm('Remove this item? Publish changes to apply the removal.')) return; setKeys(keys.filter((_, position) => position !== index)); onChange(items.filter((_, i) => i !== index)); setEditing(null); setDraft(null); setUploading(false); }}><Trash2 size={18} /></button>}
    </div></div>
    {editing === index && <div className="content-fields">{kind === 'hero' ? <><MediaField label="Slide image" onBusyChange={setUploading} value={item.image} onChange={value => update(index, { ...item, image: value })} />{[['copy', 'Description', 'textarea'], ['title', 'Heading'], ['label', 'Eyebrow'], ['alt', 'Image description'], ['action', 'Button label'], ['target', 'Button link']].map(([key, label, type]) => <Field key={key} label={label} type={type} value={item[key]} onChange={value => update(index, { ...item, [key]: value })} />)}</> : kind === 'video' ? <><MediaField label="Video" video onBusyChange={setUploading} value={item.src} onChange={value => update(index, { ...item, src: value })} /><Field label="Caption" value={item.title} onChange={value => update(index, { ...item, title: value })} /><Field label="Description" type="textarea" value={item.description} onChange={value => update(index, { ...item, description: value })} /></> : kind === 'faq' ? <><Field label="Question" value={item.question} onChange={value => update(index, { ...item, question: value })} /><Field label="Answer" type="textarea" value={item.answer} onChange={value => update(index, { ...item, answer: value })} /></> : <Field label="Benefit text" value={item} onChange={value => update(index, value)} />}</div>}
  </article>; })}</div>;
}

export default function SiteContentEditor() {
  const once = useSingleFlight();
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['admin', 'site-content'], queryFn: () => api('/admin/site-content') });
  const { data: settingsData, isError: settingsError, refetch: refetchSettings } = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api('/admin/settings') });
  const [content, setContent] = useState(defaultSiteContent);
  const [settings, setSettings] = useState({});
  const [active, setActive] = useState('branding');
  const [compact, setCompact] = useState(() => window.matchMedia(compactEditorQuery).matches);
  useEffect(() => {
    const media = window.matchMedia(compactEditorQuery);
    const resize = () => setCompact(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const [operation, setOperation] = useState('');
  const saving = Boolean(operation);
  const publishing = operation === 'publish';
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (data && !dirty) setContent(resolveSiteContent(data.content)); }, [data, dirty]);
  useEffect(() => { if (settingsData) setSettings(settingsData.settings || {}); }, [settingsData]);
  const panels = orderedKeys(qualityKeys, content.quality.order);
  const activeEntry = sections.find(([key]) => key === active);
  const updateSection = (key, value) => { setDirty(true); setContent(current => ({ ...current, [key]: value })); };
  const updateField = (key, field, value) => updateSection(key, { ...content[key], [field]: value });
  const saveSectionField = once(async (section, field, value) => {
    if (saving || uploading) return false;
    setOperation('save');
    try {
      const latest = resolveSiteContent((await api('/admin/site-content')).content);
      const next = { ...latest, [section]: field === null ? value : { ...latest[section], [field]: value } };
      await api('/admin/site-content', { method: 'PUT', body: { content: next } });
      queryClient.setQueryData(['admin', 'site-content'], { content: next });
      queryClient.invalidateQueries({ queryKey: ['home'] });
      notify('success', 'Saved to your website.');
      return true;
    } catch (error) { notify('error', error.message); return false; } finally { setOperation(''); }
  });
  const saveContact = async (key, value) => {
    if (saving) return false;
    if (key !== 'supportEmail' && value && !/^\+[1-9][0-9]{6,14}$/.test(value)) { notify('error', 'Enter a phone number with its country code, starting with +.'); return false; }
    if (key === 'supportEmail' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { notify('error', 'Enter a valid email address.'); return false; }
    setOperation('save');
    try { await api('/admin/settings', { method: 'PUT', body: { [key]: value || null } }); setSettings(current => ({ ...current, [key]: value || null })); queryClient.invalidateQueries({ queryKey: ['home'] }); queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }); notify('success', 'Contact method saved.'); return true; } catch (error) { notify('error', error.message); return false; } finally { setOperation(''); }
  };
  const save = async event => { event?.preventDefault(); if (saving || uploading) return false; setOperation('publish'); try { await api('/admin/site-content', { method: 'PUT', body: { content } }); queryClient.setQueryData(['admin', 'site-content'], { content }); setDirty(false); queryClient.invalidateQueries({ queryKey: ['home'] }); notify('success', 'Website content published.'); return true; } catch (error) { notify('error', error.message); return false; } finally { setOperation(''); } };
  if (isPending) return <Skeleton kind="panels" count={2} label="Loading website content"/>;
  if (isError && !data) return <button className="secondary" onClick={() => refetch()}>Retry loading content</button>;
  const [, ActiveIcon, activeTitle, activeDescription] = activeEntry;
  const headingFields = active === 'faq' ? [['label', 'Eyebrow'], ['title', 'Heading']] : (fieldSets[active] || []).filter(([key]) => ['label', 'title'].includes(key));
  const publishButton = <button type="submit" form="site-content-form" className="primary content-publish" disabled={saving || uploading}>
    {publishing ? <Spinner/> : <CloudUpload aria-hidden="true" />}
    {publishing ? 'Publishing…' : 'Publish changes'}
  </button>;
  return <div className="content-editor">
    <div className="content-editor-intro">
      <div><p>STOREFRONT</p><h1>Website content</h1><span>Update the text, media and sections customers see.</span></div>
      <div className="content-intro-actions">
        <span className={`content-save-state ${dirty ? 'is-dirty' : ''}`} role="status">
          <span aria-hidden="true" />{publishing ? 'Publishing' : saving ? 'Saving' : uploading ? 'Uploading' : dirty ? 'Unsaved changes' : 'All changes published'}
        </span>
        <a className="secondary content-preview" href="/" target="_blank" rel="noreferrer">
          <ExternalLink size={17} aria-hidden="true" /><span>Preview<span className="preview-suffix"> website</span></span>
        </a>
        {publishButton}
      </div>
    </div>
    <div className="content-editor-layout">
      <nav className="content-section-nav" aria-label="Website sections">
        <div className="content-nav-heading"><p>PAGE SECTIONS</p><span>{sections.length}</span></div>
        {compact ? <SectionTabs active={active} onSelect={setActive} disabled={uploading || saving} />
          : sectionGroups.map(([groupLabel, keys]) => <div className="content-nav-group" key={groupLabel}>
            <p>{groupLabel}</p>
            {sections.filter(([key]) => keys.includes(key)).map(([key, Icon, label]) =>
              <button type="button" key={key} className={key === active ? 'active' : ''}
                aria-current={key === active ? 'page' : undefined} disabled={uploading || saving} onClick={() => setActive(key)}>
                <Icon size={18} /><span>{label}</span><ChevronRight size={16} />
              </button>)}
          </div>)}
      </nav>
      <div id="section-panel" role={compact ? 'tabpanel' : undefined} aria-labelledby={compact ? `section-tab-${active}` : undefined}>
      <form id="site-content-form" className="content-form" onSubmit={once(save)}><header className="content-section-header"><div className="content-section-title"><span className="content-icon"><ActiveIcon size={20} /></span><div><p>EDIT SECTION</p><h2>{activeTitle}</h2><small>{activeDescription}</small></div></div>{headingFields.length > 0 && <div className="content-section-headings">{headingFields.map(([key, label]) => <InlineField key={`${active}-${key}`} label={label} value={content[active][key]} saving={saving} onSave={async value => { if (await saveSectionField(active, key, value)) { updateField(active, key, value); return true; } return false; }} />)}</div>}</header>
        {active === 'branding' && <div className="content-fields content-branding-fields">
          <MediaField label="Store logo" value={content.branding.logoUrl} onBusyChange={setUploading} onChange={value => updateField('branding', 'logoUrl', value)} />
          <Field label="Store name" value={content.branding.name} onChange={value => updateField('branding', 'name', value)} />
          <Field label="Name accent" value={content.branding.accent} onChange={value => updateField('branding', 'accent', value)} />
        </div>}
        {active === 'story' && <div className="content-fields"><MediaField label="Story image" onBusyChange={setUploading} value={content.story.image} onChange={value => updateField('story', 'image', value)} /></div>}
        {active === 'process' && !settingsData && (settingsError ? <button type="button" onClick={() => refetchSettings()}>Retry video settings</button> : <Skeleton label="Loading video settings"/>)}
        {active === 'process' && settingsData && <Repeater uploading={uploading} setUploading={setUploading} key="video" kind="video" onSave={value => saveSectionField('process', 'videos', value)} saving={saving} items={content.process.videos ?? ((content.process.video ?? settings.processVideoUrl) ? [{ src: content.process.video ?? settings.processVideoUrl, title: content.process.videoTitle, description: content.process.videoDescription }] : [])} onChange={value => updateField('process', 'videos', value)} />}
        {active === 'catalogue' && <Showcase key="products" field="productIds" ids={content.catalogue.productIds}
          onChange={value => updateField('catalogue', 'productIds', value)} />}
        {active === 'reviews' && <Showcase key="reviews" field="reviewIds" ids={content.reviews.reviewIds}
          onChange={value => updateField('reviews', 'reviewIds', value)} />}
        {active === 'quality' && panels.map((type, index) => {
          const reports = type === 'reports';
          const field = reports ? 'reportIds' : 'certificateIds';
          return <Showcase key={type} field={field} ids={content.quality[field]}
            hidden={settingsData && !(reports ? settings.showLabReports : settings.showCertificates)}
            onChange={value => updateField('quality', field, value)}>
            <MoveButtons name={type + ' panel'} index={index} count={panels.length} disabled={saving}
              onMove={delta => updateField('quality', 'order', moveItem(panels, index, delta))} />
          </Showcase>;
        })}
        {fieldSets[active]?.some(([key]) => !['title', 'label'].includes(key)) && <div className={`content-fields${active === 'contact' ? ' content-contact-fields' : ''}`}>{fieldSets[active].filter(([key]) => !['title', 'label'].includes(key)).map(([key, label, type]) => <Field key={key} label={label} type={type} value={content[active][key]} onChange={value => updateField(active, key, value)} />)}</div>}
        {active === 'contact' && (settingsData ? <ContactCards order={orderedKeys(contactKeys, content.contact.order)} onMove={order => updateField('contact', 'order', order)} settings={settings} onSave={once(saveContact)} saving={saving} /> : settingsError ? <div className="content-fields"><p role="alert">Contact details could not be loaded.</p><button type="button" className="secondary" onClick={() => refetchSettings()}>Try again</button></div> : <Skeleton label="Loading contact details"/>)}
        {active === 'hero' && <Repeater uploading={uploading} setUploading={setUploading} key="hero" kind="hero" onSave={value => saveSectionField('hero', 'slides', value)} saving={saving} items={content.hero.slides} onChange={value => updateField('hero', 'slides', value)} />}
        {['benefits', 'footerBenefits'].includes(active) && <Repeater uploading={uploading} setUploading={setUploading} key={active} kind="benefit" onSave={value => saveSectionField(active, null, value)} saving={saving} items={content[active]} onChange={value => updateSection(active, value)} />}
        {active === 'faq' && <Repeater uploading={uploading} setUploading={setUploading} key="faq" kind="faq" onSave={value => saveSectionField('faq', 'items', value)} saving={saving} items={content.faq.items} onChange={value => updateField('faq', 'items', value)} />}
        <footer><span>{dirty ? 'You have unpublished changes.' : 'Your storefront is up to date.'}</span>{publishButton}</footer>
      </form>
      </div>
    </div>
  </div>;
}
