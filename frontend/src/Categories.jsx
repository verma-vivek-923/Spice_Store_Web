import { useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FolderTree, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { request } from './api.js';
import { useSingleFlight, Skeleton, Spinner } from './Loading.jsx';
import { notify } from './notifications.js';

const statuses = { PUBLISHED: 'Published', DRAFT: 'Draft', ARCHIVED: 'Archived' };

function CategoryDialog({ category, deleting, onClose, onSaved }) {
  const once = useSingleFlight();
  const client = useQueryClient();
  const dialog = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const editing = Boolean(category._id);
  const [inUse, setInUse] = useState(deleting && category.productCount > 0);
  const title = deleting ? (inUse ? 'Category in use' : 'Delete category?') : (editing ? 'Edit category' : 'Add category');

  // Close before unmount so the browser can restore focus to the opener.
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('input, .secondary').focus();
    return () => element.close();
  }, []);

  const save = async event => {
    event.preventDefault();
    if (saving || inUse) return;
    const fields = event.currentTarget.elements;
    setSaving(true);
    setError('');
    try {
      const path = editing ? `/admin/categories/${category._id}` : '/admin/categories';
      await request(path, deleting ? { method: 'DELETE' } : {
        method: editing ? 'PATCH' : 'POST',
        body: { name: fields.namedItem('name').value.trim(), description: fields.description.value, status: fields.status.value },
      });
      onSaved();
      notify('success', deleting ? 'Category deleted.' : editing ? 'Category updated.' : 'Category created.');
    } catch (err) {
      if (err.code === 'CATEGORY_IN_USE') setInUse(true);
      else setError(err.message);
      if (err.code === 'CATEGORY_IN_USE' || err.status === 404) {
        client.invalidateQueries({ queryKey: ['admin', 'categories'] });
      }
      setSaving(false);
    }
  };

  return <dialog ref={dialog} className="category-dialog" aria-labelledby="category-title"
    aria-describedby={deleting ? 'category-warning' : undefined}
    onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
    onClick={event => { if (!saving && event.target === event.currentTarget) onClose(); }}>
    <form onSubmit={once(save)} aria-busy={saving}>
      <div className="category-dialog-head">
        <h2 id="category-title">{title}</h2>
        <button type="button" disabled={saving} onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true"/></button>
      </div>
      {deleting ? <div id="category-warning" className="category-fields category-warning" aria-live="polite">
        {inUse ? <p>Move all products in <strong>{category.name}</strong> to another category before deleting it. Check drafts and archived products too.</p>
          : <p>This will permanently delete <strong>{category.name}</strong>. You can’t undo this action.</p>}
      </div> : <div className="category-fields">
        <label>Name
          <input required minLength={2} pattern=".*\S.*\S.*" title="Enter at least two non-space characters"
            name="name" defaultValue={category.name} placeholder="e.g. Whole spices"/>
        </label>
        <label>Description
          <textarea name="description" rows={3} maxLength={1000} defaultValue={category.description}
            placeholder="What belongs in this category? (optional)"/>
        </label>
        <label>Status
          <select name="status" defaultValue={category.status ?? 'PUBLISHED'}>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            {category.status === 'ARCHIVED' && <option value="ARCHIVED">Archived</option>}
          </select>
        </label>
      </div>}
      <div className="category-dialog-actions">
        {error && <p role="alert">{error}</p>}
        <button type="button" className="secondary" disabled={saving} onClick={onClose}>Cancel</button>
        {inUse ? <Link className="primary" to="/admin/catalogue" state={{ categorySearch: category.name }}>View products</Link>
          : deleting ? <button type="submit" className="primary category-confirm" disabled={saving}>
            {saving ? <Spinner/> : <Trash2 size={16} aria-hidden="true"/>}{saving ? 'Deleting…' : 'Delete category'}
          </button> : <button type="submit" className="primary" disabled={saving} aria-busy={saving}>{saving && <Spinner/>}{saving ? 'Saving…' : 'Save category'}</button>}
      </div>
    </form>
  </dialog>;
}

export default function Categories() {
  const client = useQueryClient();
  const newCategory = useRef(null);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['admin', 'categories'], queryFn: () => request('/admin/categories'),
  });
  const [editor, setEditor] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const items = data?.items ?? [];
  const term = search.trim().toLowerCase();
  const matches = items.filter(item => !term || [item.name, item.slug, item.description]
    .some(value => value?.toLowerCase().includes(term)));
  const visible = matches.filter(item => status === 'ALL' || item.status === status);
  const reset = () => { setSearch(''); setStatus('ALL'); };
  const saved = () => {
    if (!editor.category._id) reset();
    if (editor.deleting) {
      const index = visible.findIndex(item => item._id === editor.category._id);
      const next = visible[index + 1] ?? visible[index - 1];
      client.setQueryData(['admin', 'categories'], current => current && ({
        ...current, items: current.items.filter(item => item._id !== editor.category._id),
      }));
      globalThis.requestAnimationFrame(() => {
        const target = next && document.getElementById(`edit-category-${next._id}`);
        (target || newCategory.current)?.focus();
      });
    }
    setEditor(null);
    for (const queryKey of [['admin', 'categories'], ['admin', 'products'], ['cats'], ['products'], ['home'], ['home-catalogue']]) {
      client.invalidateQueries({ queryKey });
    }
  };

  return <div className="category-page">
    <header className="catalogue-hero">
      <div className="catalogue-hero-copy">
        <p className="catalogue-hero-eyebrow"><FolderTree size={14} aria-hidden="true"/>CATALOGUE</p>
        <h1>Categories</h1>
        <p className="catalogue-hero-text">Organise the collections shoppers browse.</p>
      </div>
      <button ref={newCategory} className="primary catalogue-hero-action" onClick={() => setEditor({ category: {} })}>
        <Plus aria-hidden="true"/>New category
      </button>
    </header>
    {isPending && <Skeleton label="Loading categories" count={5}/>}
    {isError && <div className="catalogue-empty">
      <p>Couldn’t load categories.</p>
      <button className="secondary" onClick={() => refetch()}>Try again</button>
    </div>}
    {data && <>
      <section className="catalogue-toolbar" aria-label="Category filters">
        <label className="catalogue-search">
          <Search size={18} aria-hidden="true"/>
          <input type="search" aria-label="Search categories" placeholder="Search categories" value={search}
            onChange={e => setSearch(e.target.value)}/>
        </label>
        <div className="catalogue-filters" role="group" aria-label="Filter by status">
          {Object.entries({ ALL: 'All', ...statuses }).map(([key, label]) => {
            if (key === 'ARCHIVED' && status !== key && !items.some(item => item.status === key)) return null;
            const count = key === 'ALL' ? matches.length : matches.filter(item => item.status === key).length;
            return <button type="button" key={key} aria-pressed={status === key}
              className={status === key ? 'on' : ''} onClick={() => setStatus(key)}>
              {label}<span>{isPending ? '…' : count}</span>
            </button>;
          })}
        </div>
      </section>
      <p role="status" className="sr-only">{visible.length} of {items.length} categories shown</p>
      {visible.length ? <div className="category-list">
        <div className="category-columns" aria-hidden="true">
          <span>Category</span><span>Description</span><span>Products</span><span>Status</span><span>Actions</span>
        </div>
        <ul aria-label="Categories">
          {visible.map(item => <li key={item._id} className="category-row">
            <div className="category-identity">
              <div className="category-name">
                <span className="category-icon" data-tone={item.name.codePointAt(0) % 4} aria-hidden="true">
                  {item.image ? <img src={item.image} alt="" loading="lazy"/> :
                    item.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()}
                </span>
                <div><h2>{item.name}</h2><small>/{item.slug}</small></div>
              </div>
              <span className={`catalogue-status catalogue-status-${item.status.toLowerCase()}`}>{statuses[item.status]}</span>
            </div>
            <p className="category-description">{item.description || <span>No description</span>}</p>
            <span className="category-products">
              <Package size={16} aria-hidden="true"/>{item.productCount ?? '—'}
              <span>{item.productCount === 1 ? 'product' : 'products'}</span>
            </span>
            <div className="category-actions">
              <button id={`edit-category-${item._id}`} className="category-edit" aria-label={`Edit ${item.name}`} onClick={() => setEditor({ category: item })}>
                <Pencil size={15} aria-hidden="true"/>Edit
              </button>
              <button className="category-delete" aria-label={`Delete ${item.name}`} onClick={() => setEditor({ category: item, deleting: true })}>
                <Trash2 size={15} aria-hidden="true"/>Delete
              </button>
            </div>
          </li>)}
        </ul>
      </div> : <div className="catalogue-empty">
        <FolderTree size={30} aria-hidden="true"/>
        {items.length ? <>
          <p>No categories match these filters.</p>
          <button className="secondary" onClick={reset}>Clear filters</button>
        </> : <p>No categories yet. Use New category to add your first one.</p>}
      </div>}
    </>}
    {editor && <CategoryDialog {...editor} onClose={() => setEditor(null)} onSaved={saved}/>}
  </div>;
}
