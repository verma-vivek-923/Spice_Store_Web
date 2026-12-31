import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, ExternalLink, FileText, Image, Search, Star, Trash2, X } from 'lucide-react';
import { request } from './api.js';
import { displayLimits, moveItem, publicLink } from './homepage.js';

import { LoadingImage, Skeleton, Spinner } from './Loading.jsx';

function EditorDialog({ title, children, onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog className="picker-dialog" ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="picker-heading"><h3 id={titleId}>{title}</h3><button type="button" aria-label="Close" onClick={onClose}><X /></button></div>
    {children}
  </dialog>;
}

export function MoveButtons({ index, count, name, onMove, disabled, pending }) {
  return <div className="content-move">
    <button type="button" title="Move up" aria-label={`Move ${name} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}>{pending === -1 ? <Spinner label="Moving up"/> : <ArrowUp size={17} />}</button>
    <button type="button" title="Move down" aria-label={`Move ${name} down`} disabled={disabled || index === count - 1} onClick={() => onMove(1)}>{pending === 1 ? <Spinner label="Moving down"/> : <ArrowDown size={17} />}</button>
  </div>;
}

const sources = {
  productIds: { label: 'Products', url: '/products', manage: '/admin/catalogue', link: 'Manage products', Icon: Image },
  reportIds: { label: 'Lab reports', url: '/admin/lab-reports', manage: '/admin/quality', link: 'Manage reports', Icon: FileText },
  certificateIds: { label: 'Certificates', url: '/admin/certificates', manage: '/admin/quality', link: 'Manage certificates', Icon: FileText },
  reviewIds: { label: 'Customer reviews', url: '/admin/testimonials', manage: '/admin/settings', link: 'Review settings', Icon: Star },
};

async function loadChoices(field, signal) {
  const { url } = sources[field];
  if (field === 'productIds') {
    const first = await request(url + '?limit=100', { signal });
    const products = [...first.items];
    for (let page = 2; page <= first.pagination?.pages; page++) {
      const result = await request(url + '?limit=100&page=' + page, { signal });
      products.push(...result.items);
    }
    return products;
  }
  const { items } = await request(url, { signal });
  return items.filter(item => item.status === 'PUBLISHED'
    && (field !== 'certificateIds' || !item.expiryDate || Date.parse(item.expiryDate) >= Date.now())
    && (field !== 'reviewIds' || publicLink(item.sourceUrl)));
}

function describe(item, Icon) {
  if (!item) return { title: 'Unavailable item', unavailable: true, description: 'Not shown on the homepage. Remove or replace it.' };
  return {
    title: item.name || item.title || item.reviewerName,
    description: item.category?.name || item.shortDescription || item.laboratoryName || item.issuingAuthority || item.content,
    media: item.images?.[0]?.url ? <LoadingImage src={item.images[0].url} loading="lazy" alt="" /> : <Icon aria-hidden="true" />,
  };
}

function Picker({ source, limit, initial, options, onApply, onClose }) {
  const [query, setQuery] = useState('');
  const [onlySelected, setOnlySelected] = useState(false);
  const [chosen, setChosen] = useState(initial);
  const term = query.trim().toLowerCase();
  const results = options.filter(item => {
    if (onlySelected && !chosen.includes(item._id)) return false;
    const { title, description } = describe(item, source.Icon);
    return [title, description, item.slug].some(value => value?.toLowerCase().includes(term));
  });
  const toggle = id => setChosen(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  return <EditorDialog title={`Choose ${source.label.toLowerCase()}`} onClose={onClose}>
    <div className="picker-search"><Search /><input type="search" aria-label="Search available items" placeholder={`Search ${source.label.toLowerCase()}`} value={query} onChange={event => setQuery(event.target.value)} /></div>
    <div className="picker-tools">
      <span role="status">{chosen.length} of {limit} selected</span>
      <button type="button" aria-pressed={onlySelected} onClick={() => { setOnlySelected(!onlySelected); setQuery(''); }}>
        {onlySelected ? 'Show all' : 'Show selected'}
      </button>
      <button type="button" disabled={!chosen.length} onClick={() => { setChosen([]); setOnlySelected(false); }}>Clear all</button>
    </div>
    <div className="picker-dialog-body">
      <p>{chosen.length === limit ? 'Deselect one to replace it.' : 'New choices go at the end.'}</p>
      {!results.length && <p>No matching items.</p>}
      {results.map(item => {
        const { title, description, media } = describe(item, source.Icon);
        const index = chosen.indexOf(item._id);
        return <label key={item._id} className="picker-choice">
          <input type="checkbox" checked={index >= 0} disabled={index < 0 && chosen.length >= limit} onChange={() => toggle(item._id)} />
          <span className="picker-thumb">{media}</span>
          <span className="picker-summary"><strong>{title}</strong><span>{description}</span></span>
          {index >= 0 && <span className="picker-index">{index + 1}</span>}
        </label>;
      })}
    </div>
    <div className="picker-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button>
      <button type="button" className="primary" onClick={() => onApply(chosen)}><Check />Apply selection</button></div>
  </EditorDialog>;
}

export function Showcase({ field, ids, onChange, hidden, children }) {
  const [choosing, setChoosing] = useState(false);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['admin', 'homepage-options', field],
    queryFn: ({ signal }) => loadChoices(field, signal),
    refetchOnWindowFocus: false,
  });
  const source = sources[field];
  const limit = displayLimits[field];
  const automatic = !Array.isArray(ids);
  const byId = new Map(data?.map(item => [item._id, item]));
  const order = automatic ? [...byId.keys()].slice(0, limit) : ids;
  const change = next => { onChange(next); setChoosing(false); };
  return <section className="content-repeater content-showcase" aria-label={source.label}>
    <div className="repeat-toolbar">
      <div>
        <h3>{source.label} {data && <span className="picker-count">{order.length} / {limit}</span>}</h3>
        {data && <p>{field === 'productIds'
          ? 'The first 8 published products appear on Home. Chosen products go first, then the catalogue fills any open spots.'
          : <>{automatic ? 'Automatic' : 'Custom order'} · Published items only</>}</p>}
      </div>
      <div className="content-card-actions">
        {children}
        <button type="button" className="content-add" disabled={!data?.length}
          onClick={() => setChoosing(true)}>Choose {source.label.toLowerCase()}</button>
      </div>
    </div>
    {hidden && <p className="picker-warning">Hidden by store settings. <a href="/admin/settings" target="_blank" rel="noreferrer">Enable visibility</a> to show these items.</p>}
    {isPending ? <Skeleton label={`Loading ${source.label.toLowerCase()}`}/> : isError ?
      <button type="button" className="secondary" onClick={() => refetch()}>Retry loading {source.label.toLowerCase()}</button> :
      <>
        {order.map((id, index) => {
          const { title, description, media, unavailable } = describe(byId.get(id), source.Icon);
          return <article key={id} className="content-repeat-card">
            <div className="content-repeat-head">
              <span className="repeat-position">{index + 1}</span>
              {media && <div className="content-repeat-thumbnail">{media}</div>}
              <div className="content-summary"><strong>{title}</strong>
                <span className={unavailable ? 'picker-warning' : ''}>{description}</span>
              </div>
              <div className="content-card-actions">
                <MoveButtons index={index} count={order.length} name={title} onMove={delta => change(moveItem(order, index, delta))} />
                <button type="button" className="content-delete-icon" aria-label={`Remove ${title} from homepage`}
                  title="Remove from homepage" onClick={() => change(order.filter(value => value !== id))}><Trash2 size={18} /></button>
              </div>
            </div>
          </article>;
        })}
        {!order.length && <p className="picker-empty">{data.length ? (field === 'productIds' ? 'Using catalogue order.' : 'Nothing selected for the homepage.') : 'No eligible published items yet.'}</p>}
        {choosing && <Picker source={source} limit={limit} initial={order.filter(id => byId.has(id)).slice(0, limit)}
          options={[...byId.values()]} onApply={change} onClose={() => setChoosing(false)} />}
      </>}
    <div className="picker-links">
      <a href={source.manage} target="_blank" rel="noreferrer">{source.link}<ExternalLink /></a>
      {!automatic && <button type="button" onClick={() => change(undefined)}>Use automatic order</button>}
    </div>
  </section>;
}
