import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, ChevronRight, RefreshCw, ArrowUpDown, BarChart3, Boxes, CalendarDays, ClipboardList, EyeOff, FileCheck2, FolderTree, House, LayoutDashboard, LayoutGrid, List, LogOut, Package, PanelsTopLeft, Pencil, Plus, Printer, RotateCcw, Search, Send, Settings, ShieldCheck, Tag, Trash2, Truck, X } from 'lucide-react';
import AdminLogin from './AdminLogin.jsx';
import { LoadingImage, useSingleFlight, AsyncButton, AsyncForm, Retry, Skeleton, Spinner, useAction } from './Loading.jsx';
import Categories from './Categories.jsx';
import { MoveButtons } from './ContentItems.jsx';
import { displayLimits, moveItem } from './homepage.js';
import { loadCatalogue, sortCatalogue } from './catalogue.js';
import ProductEditor from './ProductEditor.jsx';
import SiteContentEditor from './SiteContentEditor.jsx';
import PhoneInput from './PhoneInput.jsx';
import { request as api } from './api.js';
import { notify, withFeedback } from './notifications.js';
import { AccountAvatar, StoreBrand, useStoreSite } from './StoreIdentity.jsx';
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format((n || 0) / 100);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
function printReceipt(order, storeName) {
  const address = order.deliveryAddress || {};
  const customer = order.customerSnapshot || {};
  const addressLines = [address.recipient, address.phone, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean);
  const rows = (order.items || []).map(item => '<tr><td><b>' + escapeHtml(item.name) + '</b>' + (item.variant || item.sku ? '<small>' + escapeHtml([item.variant, item.sku && 'SKU ' + item.sku].filter(Boolean).join(' · ')) + '</small>' : '') + '</td><td class="num">' + escapeHtml(item.quantity) + '</td><td class="num">' + escapeHtml(money(item.unitPrice)) + '</td><td class="num"><b>' + escapeHtml(money(item.lineTotal)) + '</b></td></tr>').join('');
  const placed = order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Receipt ${escapeHtml(order.orderNumber)}</title><style>
    *{box-sizing:border-box}body{margin:0;padding:24px;font-family:Arial,sans-serif;color:#2e2722;background:#fff}
    .receipt{max-width:680px;margin:0 auto}
    header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:2px solid #2e5a40;padding-bottom:12px}
    h1{margin:0;font-size:24px;letter-spacing:.04em}h1 small{display:block;font-family:Arial,sans-serif;font-size:10px;letter-spacing:.22em;color:#714227;margin-top:4px}
    .meta{text-align:right;font-family:Arial,sans-serif;font-size:12px;color:#5c5049;line-height:1.6}
    .meta b{color:#2e2722;font-size:14px}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
    .box{border:1px solid #e3d6c8;border-radius:8px;padding:10px 12px;font-family:Arial,sans-serif;font-size:12px;line-height:1.6}
    .box h2{margin:0 0 4px;font-family:Arial,sans-serif;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#714227}
    .box p{margin:0}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-family:Arial,sans-serif;font-size:12px}
    th{text-align:left;padding:8px 6px;border-bottom:1.5px solid #2e5a40;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#2e5a40}
    td{padding:8px 6px;border-bottom:1px solid #eee3d7;vertical-align:top}
    td small{display:block;margin-top:2px;color:#76675c;font-size:10px}
    .num{text-align:right;white-space:nowrap}
    .totals{margin-left:auto;margin-top:10px;width:260px;font-family:Arial,sans-serif;font-size:12px}
    .totals div{display:flex;justify-content:space-between;padding:4px 0}
    .totals .grand{border-top:1.5px solid #2e5a40;margin-top:4px;padding-top:8px;font-size:14px;font-weight:700}
    footer{margin-top:22px;border-top:1px dashed #d9cbb8;padding-top:10px;font-family:Arial,sans-serif;font-size:10px;color:#76675c;text-align:center;line-height:1.6}
    @media print{body{padding:0}.receipt{max-width:none}}
  </style></head><body><div class="receipt">
    <header><h1>${escapeHtml(storeName)}<small>ORDER RECEIPT</small></h1>
      <div class="meta"><b>${escapeHtml(order.orderNumber)}</b><br>Placed: ${escapeHtml(placed)}<br>Status: ${escapeHtml((order.status || '').replaceAll('_', ' '))}</div></header>
    <div class="cols">
      <div class="box"><h2>Customer</h2><p><b>${escapeHtml(customer.name || address.recipient || 'Guest customer')}</b><br>${escapeHtml(customer.email || 'No email provided')}<br>${escapeHtml(customer.phone || address.phone || 'No mobile number provided')}</p></div>
      <div class="box"><h2>Delivery address</h2>${addressLines.length ? addressLines.map(line => '<p>' + escapeHtml(line) + '</p>').join('') : '<p>No delivery address saved.</p>'}</div>
    </div>
    <table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="totals">
      <div><span>Subtotal</span><span>${escapeHtml(money(order.subtotal))}</span></div>
      ${order.discount ? '<div><span>Discount</span><span>-' + escapeHtml(money(order.discount)) + '</span></div>' : ''}
      <div><span>Shipping</span><span>${escapeHtml(money(order.shipping))}</span></div>
      <div class="grand"><span>Total</span><span>${escapeHtml(money(order.total))}</span></div>
    </div>
    <div class="box" style="margin-top:16px"><h2>Payment</h2><p>${escapeHtml(order.paymentMethod || 'COD')} · ${escapeHtml(order.paymentStatus || 'PENDING')}${order.couponCode ? ' · Coupon ' + escapeHtml(order.couponCode) : ''}</p>${order.shipment?.awb ? '<p>Shipment: ' + escapeHtml(order.shipment.courier || 'Courier') + ' · ' + escapeHtml(order.shipment.awb) + '</p>' : ''}</div>
    <footer>${escapeHtml(storeName)} · Small-batch spice essentials for a more delicious everyday.<br>This is a computer-generated receipt.</footer>
  </div></body></html>`;
  const win = window.open('', '_blank', 'width=760,height=920');
  if (!win) { notify('error', 'Allow pop-ups in your browser to print the receipt.'); return; }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  globalThis.setTimeout(() => win.print(), 300);
}
const nav=[['/admin',LayoutDashboard,'Dashboard'],['/admin/content',PanelsTopLeft,'Website content'],['/admin/catalogue',Package,'Products'],['/admin/categories',FolderTree,'Categories'],['/admin/orders',ClipboardList,'Orders'],['/admin/shipping',Truck,'Shipping'],['/admin/quality',FileCheck2,'Quality docs'],['/admin/coupons',Tag,'Coupons'],['/admin/settings',Settings,'Settings'],['/admin/audit',ShieldCheck,'Audit logs']];
function Shell({ user, onLogout }) {
  return <div className="shell"><aside>
    <div className="identity">
      <div className="admin-brand"><StoreBrand/></div>
      <small>Store admin</small>
    </div>
    <nav>
  <Link to="/"><House size={18} aria-hidden="true"/>Home</Link>
  {nav.map(([to,Icon,label])=><NavLink key={label} to={to} end={to==='/admin'}><Icon size={18}/>{label}</NavLink>)}</nav><div className="side-bottom"><div className="side-user" title={user.email}><AccountAvatar user={user}/><span className="side-user-name">{user.name}</span></div><AsyncButton onClick={onLogout} progress="" aria-label="Sign out" title="Sign out"><LogOut size={17} aria-hidden="true"/></AsyncButton></div></aside><div className="mobile-nav">{nav.slice(0,5).map(([to,Icon,label])=><NavLink key={label} to={to} end={to==='/admin'}><Icon size={18}/><small>{label}</small></NavLink>)}</div><section className="workspace">
  <Link to="/" className="workspace-home-link"><ArrowLeft size={14} aria-hidden="true"/><House size={15} aria-hidden="true"/>Home</Link>
  <Routes><Route path="/admin" element={<Dashboard/>}/><Route path="/admin/dashboard" element={<Dashboard/>}/><Route path="/admin/login" element={<Dashboard/>}/><Route path="/admin/content" element={<SiteContentEditor/>}/><Route path="/admin/products" element={<Products/>}/><Route path="/admin/lab-reports" element={<Quality/>}/><Route path="/admin/certificates" element={<Quality/>}/><Route path="/admin/catalogue" element={<Products/>}/><Route path="/admin/categories" element={<Categories/>}/><Route path="/admin/orders" element={<Orders/>}/><Route path="/admin/shipping" element={<Shipping/>}/><Route path="/admin/quality" element={<Quality/>}/><Route path="/admin/coupons" element={<Coupons/>}/><Route path="/admin/settings" element={<SettingsPage/>}/><Route path="/admin/audit" element={<Audit/>}/></Routes></section></div> }
function Page({ eyebrow, title, action, children }) { return <><div className="page-head"><div><p>{eyebrow}</p><h1>{title}</h1></div>{action}</div>{children}</> }
function Dashboard() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'dash'],
    queryFn: async () => {
      const dashboard = await api('/admin/dashboard');
      if (!dashboard?.metrics || !Array.isArray(dashboard.recent) || !Array.isArray(dashboard.lowStock)) {
        throw new Error('The server returned an incomplete dashboard response.');
      }
      return dashboard;
    },
  });

  return <div className="store-overview">
    <header className="catalogue-hero">
      <div className="catalogue-hero-copy">
        <p className="catalogue-hero-eyebrow"><LayoutDashboard size={14} aria-hidden="true"/>DASHBOARD</p>
        <h1>Store overview</h1>
        <p className="catalogue-hero-text">{new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })}</p>
      </div>
      <button className="overview-refresh" disabled={isFetching} aria-busy={isFetching}
        aria-label="Refresh dashboard" title="Refresh dashboard" onClick={() => refetch()}>
        {isFetching ? <Spinner/> : <RefreshCw size={16} aria-hidden="true"/>}<span>Refresh</span>
      </button>
    </header>
    {isPending ? <>
      <Skeleton kind="dashboard" count={4} label="Loading dashboard metrics"/>
      <Skeleton kind="panels" count={2} label="Loading recent orders and stock"/>
    </> : !data ? <section className="panel">
      <p>Dashboard data is unavailable.</p>
      <button className="secondary" disabled={isFetching} onClick={() => refetch()}>Try again</button>
    </section> : <OverviewData {...data}/>}
  </div>;
}

function OverviewData({ metrics, recent, lowStock }) {
  const [expanded, setExpanded] = useState(false);
  const alerts = [...lowStock].sort((a, b) => a.available - b.available);
  const totals = [
    ['Total sales', money(metrics.totalSales), BarChart3, 'metric-sales'],
    ['Orders to fulfil', metrics.pendingOrders, ClipboardList, 'metric-orders'],
    ['Active products', metrics.activeProducts, Package, 'metric-products'],
    ['Stock alerts', metrics.lowStockVariants, Boxes, 'metric-stock'],
  ];
  return <>
    <dl className="metrics">
      {totals.map(([label, value, Icon, theme]) => <div key={theme} className={`metric ${theme}`}>
        <dt><Icon size={18} aria-hidden="true"/>{label}</dt>
        <dd style={{ '--value-length': String(value).length }}>{value}</dd>
      </div>)}
    </dl>
    <div className="overview-panels">
      <section className="overview-panel recent-sales">
        <header><h2>Recent orders</h2>
          <Link to="/admin/orders" aria-label="View all orders">View all <ArrowUpRight size={16}/></Link>
        </header>
        {recent.length ? <ul>{recent.map(order => <li key={order._id}>
          <Link className="overview-row" to="/admin/orders" state={{ orderId: order._id }}>
            <span className="overview-copy"><b>{order.orderNumber}</b><small>{order.customerSnapshot?.name || 'Guest'}</small></span>
            <span className={`overview-state order-state-${order.status.toLowerCase()}`}>{order.status.toLowerCase().replaceAll('_', ' ')}</span>
            <strong>{money(order.total)}</strong>
          </Link>
        </li>)}</ul> : <p className="overview-empty"><ClipboardList aria-hidden="true"/>No orders yet</p>}
      </section>
      <section className="overview-panel inventory-alerts">
        <header><h2>Stock alerts</h2>
          <Link to="/admin/catalogue">Products <ArrowUpRight size={16}/></Link>
        </header>
        {alerts.length ? <ul>{alerts.slice(0, expanded ? alerts.length : 7).map(item =>
          <li key={item.sku}>
            <Link className="overview-row" to="/admin/catalogue" state={{ sku: item.sku }}>
              <span className="overview-copy"><b>{item.name}</b><small>{item.sku}</small></span>
              <span className={item.available <= 0 ? 'inventory-level sold-out' : 'inventory-level'}
                title={`${item.available} available · Alert threshold: ${item.threshold}`}>
                {item.available <= 0 ? 'Out of stock' : `${item.available} left`}
              </span>
              <ChevronRight size={16} aria-hidden="true"/>
            </Link>
          </li>)}</ul> : <p className="overview-empty"><Boxes aria-hidden="true"/>All variants are above their stock thresholds.</p>}
        {alerts.length > 7 && <button className="overview-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer alerts' : `Show all ${alerts.length} alerts`}
        </button>}
      </section>
    </div>
  </>;
}
function Modal({ title, children, onClose, actions, busy }) {
  return <div className="modal-back" onMouseDown={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-head">
        <h2>{title}</h2>
        {actions}
        <button type="button" className="close" disabled={busy} onClick={onClose} aria-label="Close"><X aria-hidden="true"/></button>
      </header>
      <div className="modal-body">{children}</div>
    </section>
  </div>;
}
const publicationDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function PublishedDate({ item }) {
  return <span className="catalogue-date" title={item.publishedAt ? 'First published' : undefined}>
    {item.publishedAt ? <><CalendarDays size={14} aria-hidden="true"/><time dateTime={item.publishedAt}><span className="sr-only">First published </span>{publicationDate.format(new Date(item.publishedAt))}</time></>
      : item.status === 'PUBLISHED' ? 'Date unavailable' : 'Not published'}
  </span>;
}

function DeleteProductDialog({ item, onCancel, onDeleted }) {
  const once = useSingleFlight();
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('.secondary').focus();
    return () => element.close();
  }, []);
  const remove = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api(`/admin/products/${item._id}`, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return <dialog ref={dialog} className="category-dialog product-delete-dialog" aria-labelledby="delete-product-title"
    aria-describedby="delete-product-info" onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}
    onClick={e => { if (!busy && e.target === e.currentTarget) onCancel(); }}>
    <form onSubmit={once(remove)} aria-busy={busy}>
      <div className="category-dialog-head">
        <h2 id="delete-product-title">Delete product?</h2>
        <button type="button" disabled={busy} onClick={onCancel} aria-label="Close"><X size={20} aria-hidden="true"/></button>
      </div>
      <p id="delete-product-info" className="category-fields category-warning">
        <span>This will permanently remove <strong>{item.name}</strong> from the catalogue and shopping carts. Order history will be kept.</span>
      </p>
      <div className="category-dialog-actions">
        {error && <p role="alert">{error}</p>}
        <button className="secondary" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button className="primary category-confirm" type="submit" disabled={busy}>
          {busy ? <Spinner/> : <Trash2 size={16} aria-hidden="true"/>}{busy ? 'Deleting…' : 'Delete product'}
        </button>
      </div>
    </form>
  </dialog>;
}

function Products() {
  const once = useSingleFlight();
  const qc = useQueryClient();
  const location = useLocation();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['admin', 'products'], queryFn: loadCatalogue });
  const { data: cats, isError: categoriesError, refetch: retryCategories } = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => api('/admin/categories') });
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState(location.state?.sku ?? location.state?.categorySearch ?? '');
  const [status, setStatus] = useState('ALL');
  const [view, setView] = useState('list');
  const [sort, setSort] = useState('manual');
  const [moving, setMoving] = useState(null);
  const publishing = useAction();
  const [deleting, setDeleting] = useState(null);
  const invalidate = () => {
    const products = qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    for (const queryKey of [['admin', 'dash'], ['admin', 'categories'], ['products'], ['home'], ['home-catalogue'],
      ['admin', 'homepage-options', 'productIds'], ['admin', 'site-content']]) qc.invalidateQueries({ queryKey });
    return products;
  };
  const publish = withFeedback(async (item, status) => { await api(`/admin/products/${item._id}/publication`, { method: 'PATCH', body: { status } }); await invalidate(); }, 'Product status updated.');
  if (editing && !cats) return categoriesError ? <>
    <button className="secondary" onClick={() => setEditing(null)}>Back to products</button>
    <Retry onRetry={retryCategories}>Retry loading categories</Retry>
  </> : <Skeleton kind="form" count={1} label="Preparing product editor"/>;
  if (editing) return <ProductEditor product={editing === 'new' ? null : editing} categories={cats?.items || []} onBack={() => setEditing(null)} onSaved={message => { invalidate(); setEditing(null); notify('success', message); }}/>;
  const items = sortCatalogue(data?.items ?? [], 'manual');
  const positions = new Map(items.filter(item => item.status === 'PUBLISHED').map((item, index) => [item._id, index]));
  const term = query.trim().toLowerCase();
  const counts = { ALL: items.length, PUBLISHED: items.filter(item => item.status === 'PUBLISHED').length, DRAFT: items.filter(item => item.status === 'DRAFT').length, ARCHIVED: items.filter(item => item.status === 'ARCHIVED').length };
  const visible = (sort === 'manual' ? items : sortCatalogue(items, sort)).filter(item => (status === 'ALL' || item.status === status)
    && [item.name, item.category?.name, item.slug, ...item.variants.map(v => v.sku)]
      .some(value => value?.toLowerCase().includes(term)));
  const manual = sort === 'manual' && !term;
  const move = async (index, delta) => {
    if (moving || !manual || !positions.has(items[index + delta]?._id)) return;
    const item = items[index];
    setMoving({ id: item._id, delta });
    try {
      const { position } = await api(`/admin/products/${item._id}/position`, {
        method: 'PATCH', body: { delta, neighbor: items[index + delta]._id },
      });
      qc.setQueryData(['admin', 'products'], { items: moveItem(items, index, delta) });
      invalidate();
      notify('success', `${item.name} moved to position ${position}.`);
      globalThis.requestAnimationFrame(() => document.getElementById('catalogue-' + item._id)?.scrollIntoView({ block: 'nearest' }));
    } catch (err) {
      notify('error', err.message);
      refetch();
    } finally { setMoving(null); }
  };
  const deleted = () => {
    const index = visible.findIndex(item => item._id === deleting._id);
    const next = visible[index + 1] ?? visible[index - 1];
    qc.setQueryData(['admin', 'products'], current => current && ({
      ...current, items: current.items.filter(item => item._id !== deleting._id),
    }));
    setDeleting(null);
    qc.removeQueries({ queryKey: ['product', deleting.slug] });
    qc.invalidateQueries({ queryKey: ['quality'] });
    invalidate();
    notify('success', `${deleting.name} deleted.`);
    globalThis.requestAnimationFrame(() => {
      const target = next && document.getElementById('catalogue-' + next._id)?.querySelector('.catalogue-details');
      (target || document.querySelector('.catalogue-search input'))?.focus();
    });
  };
  const details = item => item.status === 'PUBLISHED'
    ? <a className="catalogue-details" href={`/shop/${item.slug}`} target="_blank" rel="noreferrer" aria-label={`View ${item.name} (opens in a new tab)`}>{item.name}</a>
    : <button type="button" className="catalogue-details" onClick={() => setEditing(item)}>{item.name}</button>;
  const packets = item => item.variants.reduce((sum, v) => sum + (v.active ? Math.max(0, v.onHand - v.reserved - v.allocated) : 0), 0);
  const price = item => item.variants.length ? `${item.variants.length > 1 ? 'From ' : ''}${money(Math.min(...item.variants.map(v => v.sellingPrice)))}` : 'No variants';
  const statuses = [['ALL', 'All'], ['PUBLISHED', 'Published'], ['DRAFT', 'Draft'], ['ARCHIVED', 'Archived']]
    .filter(([key]) => key !== 'ARCHIVED' || counts[key] || status === key);
  const clearFilters = () => { setQuery(''); setStatus('ALL'); setSort('manual'); };
  const actions = item => {
    const published = item.status === 'PUBLISHED';
    const archived = item.status === 'ARCHIVED';
    const updating = publishing.pending === item._id;
    const label = published ? 'Unpublish' : archived ? 'Restore' : 'Publish';
    const Icon = published ? EyeOff : archived ? RotateCcw : Send;
    return <div className="catalogue-tools">
      {positions.has(item._id) && <MoveButtons name={item.name} index={positions.get(item._id)} count={positions.size}
        pending={moving?.id === item._id ? moving.delta : null}
        disabled={!!moving || !!publishing.pending || !manual} onMove={once(delta => move(positions.get(item._id), delta))}/>}
      <div className="catalogue-card-actions">
        <button type="button" className="catalogue-act-edit" title="Edit" disabled={updating} aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
          <Pencil size={16} aria-hidden="true"/><span>Edit</span>
        </button>
        <button type="button" className={`catalogue-act-${label.toLowerCase()}`} title={label} aria-label={`${label} ${item.name}`}
          disabled={!!moving || !!publishing.pending} aria-busy={updating}
          onClick={() => publishing.run(item._id, () => publish(item, published || archived ? 'DRAFT' : 'PUBLISHED'))}>
          {updating ? <Spinner label="Updating publication"/> : <Icon size={16} aria-hidden="true"/>}<span>{label}</span>
        </button>
        <button type="button" className="catalogue-delete" aria-label={`Delete ${item.name}`} title="Delete product"
          disabled={!!moving || updating} onClick={() => setDeleting(item)}><Trash2 size={17} aria-hidden="true"/></button>
      </div>
    </div>;
  };
  return <div className="product-catalogue">
    <header className="catalogue-hero">
      <div className="catalogue-hero-copy">
        <p className="catalogue-hero-eyebrow"><Package size={14} aria-hidden="true"/>CATALOGUE</p>
        <h1>Products</h1>
      </div>
      <p className="catalogue-hero-text">The first {displayLimits.productIds} published products appear on Home.</p>
      <button className="primary catalogue-hero-action" onClick={() => setEditing('new')}><Plus aria-hidden="true"/>New product</button>
    </header>
    <section className="product-filters" aria-label="Product filters">
      <label className="catalogue-search">
        <Search size={18} aria-hidden="true"/>
        <input type="search" aria-label="Search products" placeholder="Search name or SKU" value={query} onChange={e => setQuery(e.target.value)}/>
      </label>
      <div className="catalogue-filters" role="group" aria-label="Filter by status">
        {statuses.map(([key, label]) => <button key={key} type="button" className={status === key ? 'on' : ''}
          aria-pressed={status === key} onClick={() => setStatus(key)}>{label}<span>{isPending ? '…' : counts[key]}</span></button>)}
      </div>
      <label className="product-status-select">
        <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
          {statuses.map(([key, label]) => <option key={key} value={key}>{label} ({isPending ? '…' : counts[key]})</option>)}
        </select>
      </label>
      <label className="catalogue-sortbar">
        <ArrowUpDown size={16} aria-hidden="true"/>
        <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="manual">Store order</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name A–Z</option>
        </select>
      </label>
      <div className="catalogue-view" role="group" aria-label="Product layout">
        <button type="button" aria-label="List" title="List" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={19} aria-hidden="true"/></button>
        <button type="button" aria-label="Grid" title="Grid" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={18} aria-hidden="true"/></button>
      </div>
    </section>
    {isPending && <Skeleton kind={view === 'list' ? 'catalogue' : 'products'} layout={view === 'list' ? 'catalogue-list' : 'catalogue-grid'} count={6} label="Loading catalogue"/>}
    {isError && <button className="secondary" onClick={() => refetch()}>Retry loading products</button>}
    {data && <>
      <p className="sr-only" role="status">{moving ? 'Saving order…' : `${visible.length} of ${items.length} products`}</p>
      {(!manual || status !== 'ALL') && !!visible.length && <div className="catalogue-summary">
        <span>{visible.length} of {items.length} products</span>
        <button className="catalogue-reset" onClick={manual ? clearFilters : () => { setQuery(''); setSort('manual'); }}>
          <RotateCcw size={14} aria-hidden="true"/>{manual || status === 'ALL' ? 'Reset filters' : 'Reset search and sort'}
        </button>
      </div>}
      {visible.length ? <div className={view === 'list' ? 'catalogue-list' : 'catalogue-grid'}>
        {view === 'list' && <div className="catalogue-columns" aria-hidden="true">
          <span>Product</span><span>Status</span><span>Price</span><span>Stock</span><span>Actions</span>
        </div>}
        {visible.map(item => {
          const available = packets(item);
          return <article className={view === 'list' ? 'catalogue-row' : 'catalogue-card'} key={item._id} id={'catalogue-' + item._id}>
            <div className={view === 'list' ? 'catalogue-row-thumb' : 'catalogue-thumb'}>
              {item.images?.[0]?.url ? <LoadingImage src={item.images[0].url} alt="" loading="lazy"/> : <Package aria-hidden="true"/>}
            </div>
            <div className={view === 'list' ? 'catalogue-row-title' : 'catalogue-title'}>
              <strong>{details(item)}</strong>
              <small>{item.category?.name || 'Uncategorised'} <span className="variant-count">· {item.variants.length} variant{item.variants.length === 1 ? '' : 's'}</span></small>
              <PublishedDate item={item}/>
            </div>
            <div className="product-publication">
              <span className={`catalogue-status catalogue-status-${item.status.toLowerCase()}`}>{statuses.find(([key]) => key === item.status)?.[1]}</span>
            </div>
            <span className="product-amount">{price(item)}</span>
            <span className={`product-stock${available <= 0 ? ' is-empty' : ''}`}>
              {available <= 0 ? 'Out of stock' : `${available} packet${available === 1 ? '' : 's'}`}
            </span>
            {actions(item)}
          </article>;
        })}
      </div> : <div className="catalogue-empty">
        <Package size={28} aria-hidden="true"/><p>{items.length ? 'No products match this search or filter.' : 'No products yet. Add your first product.'}</p>
        {items.length > 0 && <button className="secondary" onClick={clearFilters}>Clear filters</button>}
      </div>}
    </>}
    {deleting && <DeleteProductDialog item={deleting} onCancel={() => setDeleting(null)} onDeleted={deleted}/>}
  </div>;
}
function OrderDetails({ order }) { const address = order.deliveryAddress || {}; const timeline = [...(order.timeline || [])].sort((a, b) => new Date(b.at) - new Date(a.at)); const addressLines = [address.recipient, address.phone, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean); return <div className="order-details"><section><h3>Customer</h3><p><b>{order.customerSnapshot?.name || address.recipient || 'Guest customer'}</b></p><p>{order.customerSnapshot?.email || 'No email provided'}</p><p>{order.customerSnapshot?.phone || address.phone || 'No mobile number provided'}</p></section><section><h3>Delivery address</h3>{addressLines.length ? addressLines.map((line, index) => <p key={`${line}-${index}`}>{line}</p>) : <p>No delivery address saved.</p>}</section><section><h3>Items</h3>{order.items?.map(item => <div className="order-detail-item" key={item._id || `${item.sku}-${item.variantId}`}><span className="order-detail-goods"><span className="order-detail-thumb">{item.image ? <LoadingImage src={item.image} alt="" loading="lazy"/> : <Package size={16} aria-hidden="true"/>}</span><span><b>{item.name}</b><small>{item.variant} · SKU {item.sku}</small></span></span><span>{item.quantity} × {money(item.unitPrice)}<b>{money(item.lineTotal)}</b></span></div>)}<div className="order-detail-total"><span>Subtotal</span><b>{money(order.subtotal)}</b><span>Shipping</span><b>{money(order.shipping)}</b><span>Total</span><b>{money(order.total)}</b></div></section><section><h3>Payment</h3><p>{order.paymentMethod} · {order.paymentStatus}</p></section><section><h3>Shipment</h3>{order.shipment?.awb ? <><p><b>{order.shipment.courier}</b> · {order.shipment.awb}</p>{order.shipment.estimatedDelivery && <p>Estimated delivery: {new Date(order.shipment.estimatedDelivery).toLocaleDateString('en-IN')}</p>}{order.shipment.notes && <p>{order.shipment.notes}</p>}{order.shipment.trackingUrl && <a href={order.shipment.trackingUrl} target="_blank" rel="noreferrer">Open courier tracking</a>}</> : <p>No shipment details have been added.</p>}</section><section><h3>Order updates</h3><ol className="order-detail-timeline">{timeline.map((entry, index) => <li key={`${entry.status}-${entry.at}-${index}`}><b>{entry.status.replaceAll('_', ' ')}</b><span>{entry.note}</span><time>{new Date(entry.at).toLocaleString('en-IN')}</time></li>)}</ol></section></div> }
function Orders() {
  const { name: storeName } = useStoreSite();
  const qc = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['admin', 'orders'], queryFn: () => api('/admin/orders?limit=100') });
  const [selected, setSelected] = useState(null);
  const { state } = useLocation();
  const initialOrder = useRef(state?.orderId);
  useEffect(() => {
    if (!data || !initialOrder.current) return;
    setSelected(data.items.find(order => order._id === initialOrder.current) ?? null);
    initialOrder.current = null;
  }, [data]);
  const next = { PLACED: 'CONFIRMED', CONFIRMED: 'PROCESSING', PROCESSING: 'PACKED', PACKED: 'SHIPPED', SHIPPED: 'OUT_FOR_DELIVERY', OUT_FOR_DELIVERY: 'DELIVERED' };
  const move = withFeedback(async o => {
    await api(`/admin/orders/${o._id}/status`, { method: 'PATCH', body: { status: next[o.status] } });
    await qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
    setSelected(current => current?._id === o._id ? { ...current, status: next[o.status], timeline: [...(current.timeline || []), { status: next[o.status], note: 'Status updated by store', at: new Date().toISOString() }] } : current);
  }, 'Order status updated.');
  const items = data?.items ?? [];
  return <Page eyebrow="SALES" title="Orders" action={data && <span className="orders-count">{items.length} {items.length === 1 ? 'order' : 'orders'}</span>}>
    {isPending && <Skeleton count={5} label="Loading orders"/>}
    {isError && <Retry onRetry={refetch}>Retry orders</Retry>}
    {data && !items.length && <div className="orders-empty"><ClipboardList size={28} aria-hidden="true"/><p className="muted">No orders yet. New customer orders will appear here.</p></div>}
    {items.length > 0 && <div className="orders-list">
      {items.map(o => <article className="order-item" key={o._id}>
        <button type="button" className="order-summary" onClick={() => setSelected(o)} aria-label={`View details for ${o.orderNumber}`}>
          <span className="order-summary-head"><b>{o.orderNumber}</b><small>{o.customerSnapshot?.name || o.deliveryAddress?.recipient || 'Guest customer'} · {o.customerSnapshot?.phone || o.deliveryAddress?.phone || 'No phone'}</small></span>
          <span className="order-goods">
            <span className="order-thumbs">
              {o.items.slice(0, 4).map((x, index) => <span className="order-thumb" key={x._id || `${x.sku}-${x.variantId}-${index}`} title={`${x.name} (${x.quantity})`}>
                {x.image ? <LoadingImage src={x.image} alt={x.name} loading="lazy"/> : <Package size={14} aria-hidden="true"/>}
              </span>)}
              {o.items.length > 4 && <span className="order-thumb-more">+{o.items.length - 4}</span>}
            </span>
            <small className="order-summary-items">{o.items.map(x => `${x.name} (${x.quantity})`).join(', ')}</small>
          </span>
          <span className="order-summary-link">View details</span>
        </button>
        <span className={`order-state order-state-${o.status.toLowerCase()}`}>{o.status.replaceAll('_', ' ')}</span>
        <strong className="order-amount">{money(o.total)}</strong>
        {next[o.status] ? <AsyncButton progress="Updating…" className="secondary order-advance" onClick={() => move(o)}>Mark {next[o.status].replaceAll('_', ' ')}</AsyncButton> : <span className="order-done">Final status</span>}
      </article>)}
    </div>}
    {selected && <Modal title={`Order · ${selected.orderNumber}`} onClose={() => setSelected(null)} actions={<button type="button" className="modal-print" onClick={() => printReceipt(selected, storeName)}><Printer size={15} aria-hidden="true"/>Print receipt</button>}><OrderDetails order={selected}/></Modal>}
  </Page>;
}
function Shipping(){const [saving,setSaving]=useState(false);const qc=useQueryClient(),{data,isPending,isError,refetch}=useQuery({queryKey:['admin','shipping'],queryFn:()=>api('/admin/orders?limit=100')});const[editing,setEditing]=useState(null),[v,setV]=useState({courier:'',awb:'',trackingUrl:'',notes:''});const save=withFeedback(async e=>{e.preventDefault();await api(`/admin/orders/${editing._id}/shipment`,{method:'PATCH',body:{...v, trackingUrl:v.trackingUrl || undefined}});qc.invalidateQueries({queryKey:['admin','shipping']});setEditing(null)}, "Shipment saved.");return <Page eyebrow="FULFILMENT" title="Manual shipping"><p className="intro">No courier integration is connected. Enter the external courier details after packing; customers will see only the details you enter.</p>{isPending ? <Skeleton label="Loading records" count={5}/> : isError ? <Retry onRetry={refetch}>Retry loading records</Retry> : <section className="panel table">{data?.items.filter(x=>['PACKED','SHIPPED','OUT_FOR_DELIVERY'].includes(x.status)).map(x=><div className="order-row" key={x._id}><div><b>{x.orderNumber}</b><small>{x.customerSnapshot?.name} · {x.status.replaceAll('_',' ')}</small></div><span>{x.shipment?.awb?`${x.shipment.courier} · ${x.shipment.awb}`:'No shipment details'}</span><button className="secondary" onClick={()=>{setEditing(x);setV({courier:x.shipment?.courier||'',awb:x.shipment?.awb||'',trackingUrl:x.shipment?.trackingUrl||'',notes:x.shipment?.notes||''})}}>{x.shipment?.awb?'Edit':'Add'} shipment</button></div>)}</section>}{editing&&<Modal busy={saving} title={`Shipment · ${editing.orderNumber}`} onClose={()=>setEditing(null)}><AsyncForm onBusyChange={setSaving} onSubmit={save} label="Save shipment">{[['courier','Courier company'],['awb','AWB / tracking reference'],['trackingUrl','Tracking URL'],['notes','Shipment notes']].map(([key,label])=><label key={key}>{label}<input required={key==='courier'||key==='awb'} type={key==='trackingUrl'?'url':'text'} value={v[key]} onChange={e=>setV({...v,[key]:e.target.value})}/></label>)}</AsyncForm></Modal>}</Page>}
function Quality(){const [saving,setSaving]=useState(false);const qc=useQueryClient(),[tab,setTab]=useState('lab-reports'),{data,isPending,isError,refetch}=useQuery({queryKey:['admin','quality',tab],queryFn:()=>api(`/admin/${tab}`)});const[open,setOpen]=useState(false),[v,setV]=useState({title:'',laboratoryName:'',issuingAuthority:'',status:'DRAFT',documentUrl:''});const save=withFeedback(async e=>{e.preventDefault();await api(`/admin/${tab}`,{method:'POST',body:{...v, documentUrl:v.documentUrl || undefined}});qc.invalidateQueries({queryKey:['admin','quality',tab]});setOpen(false)}, "Quality document saved.");return <Page eyebrow="CONTENT" title="Quality documents" action={<button className="primary" onClick={()=>setOpen(true)}><Plus/>Add document</button>}><div className="tabs"><button className={tab==='lab-reports'?'on':''} onClick={()=>setTab('lab-reports')}>Laboratory reports</button><button className={tab==='certificates'?'on':''} onClick={()=>setTab('certificates')}>Certificates</button></div>{isPending ? <Skeleton label="Loading records" count={5}/> : isError ? <Retry onRetry={refetch}>Retry loading records</Retry> : <section className="panel table">{data?.items.map(x=><div className="row" key={x._id}><span><b>{x.title}</b><small>{x.laboratoryName||x.issuingAuthority||'No authority entered'}</small></span><em>{x.status}</em>{x.documentUrl?<a href={x.documentUrl} target="_blank" rel="noreferrer">Preview</a>:<span className="muted">No upload URL</span>}</div>)}</section>}{open&&<Modal busy={saving} title={`Add ${tab==='lab-reports'?'laboratory report':'certificate'}`} onClose={()=>setOpen(false)}><AsyncForm onBusyChange={setSaving} onSubmit={save} label="Save document"><label>Title<input required value={v.title} onChange={e=>setV({...v,title:e.target.value})}/></label><label>{tab==='lab-reports'?'Laboratory name':'Issuing authority'}<input value={tab==='lab-reports'?v.laboratoryName:v.issuingAuthority} onChange={e=>setV({...v,[tab==='lab-reports'?'laboratoryName':'issuingAuthority']:e.target.value})}/></label><label>Document URL (configured media storage)<input type="url" value={v.documentUrl} onChange={e=>setV({...v,documentUrl:e.target.value})}/></label><label>Status<select value={v.status} onChange={e=>setV({...v,status:e.target.value})}><option>DRAFT</option><option>PUBLISHED</option><option>ARCHIVED</option></select></label></AsyncForm></Modal>}</Page>}
function Coupons(){const qc=useQueryClient(),{data,isPending,isError,refetch}=useQuery({queryKey:['admin','coupons'],queryFn:()=>api('/admin/coupons')});const[v,setV]=useState({code:'',type:'PERCENTAGE',value:10,minimumSpend:0,active:true});const save=withFeedback(async e=>{e.preventDefault();await api('/admin/coupons',{method:'POST',body:{...v,value:+v.value,minimumSpend:+v.minimumSpend}});qc.invalidateQueries({queryKey:['admin','coupons']});setV({code:'',type:'PERCENTAGE',value:10,minimumSpend:0,active:true})}, "Coupon created.");return <Page eyebrow="MARKETING" title="Coupons"><div className="two"><section className="panel"><h2>Create coupon</h2><AsyncForm onSubmit={save} label="Create coupon"><label>Code<input required value={v.code} onChange={e=>setV({...v,code:e.target.value})}/></label><label>Discount type<select value={v.type} onChange={e=>setV({...v,type:e.target.value})}><option>PERCENTAGE</option><option>FIXED</option></select></label><label>Value {v.type==='FIXED'?'(paise)':'(%)'}<input type="number" value={v.value} onChange={e=>setV({...v,value:e.target.value})}/></label><label>Minimum spend (paise)<input type="number" value={v.minimumSpend} onChange={e=>setV({...v,minimumSpend:e.target.value})}/></label></AsyncForm></section><section className="panel"><h2>Current coupons</h2>{isPending && <Skeleton label="Loading coupons"/>}{isError && <Retry onRetry={refetch}>Retry coupons</Retry>}{data?.items.map(x=><div className="row" key={x._id}><span><b>{x.code}</b><small>{x.type==='FIXED'?money(x.value):`${x.value}%`} off</small></span><em>{x.active?'Active':'Inactive'}</em><strong>{x.uses} uses</strong></div>)}</section></div></Page>}
function SettingsPage(){const qc=useQueryClient(),{data,isPending,refetch}=useQuery({queryKey:['admin','settings'],queryFn:()=>api('/admin/settings')});const[v,setV]=useState(null);useEffect(()=>{if(data?.settings)setV(data.settings)},[data]);if (!v) return isPending || data?.settings ? <Skeleton label="Loading store settings" kind="form" count={1}/> : <button className="secondary" onClick={() => refetch()}>Retry loading settings</button>;const save=withFeedback(async e=>{e.preventDefault();await api('/admin/settings',{method:'PUT',body:{...v,shippingFlatRate:+(v.shippingFlatRate||0),freeShippingThreshold:+(v.freeShippingThreshold||0)}});qc.invalidateQueries({queryKey:['admin','settings']}); qc.invalidateQueries({queryKey:['home']})}, "Settings saved.");return <Page eyebrow="SYSTEM" title="Store settings"><section className="panel settings"><AsyncForm onSubmit={save} label="Save settings"><h2>Public quality sections</h2><label className="toggle"><input type="checkbox" checked={!!v.showLabReports} onChange={e=>setV({...v,showLabReports:e.target.checked})}/><span>Show laboratory reports when a published report exists</span></label><label className="toggle"><input type="checkbox" checked={!!v.showCertificates} onChange={e=>setV({...v,showCertificates:e.target.checked})}/><span>Show certificates when an eligible published certificate exists</span></label><h2>Google Review actions</h2>{[['googleBusinessUrl','Google Business URL'],['googleReadReviewsUrl','Read reviews URL'],['googleWriteReviewUrl','Write review URL']].map(([k,l])=><label key={k}>{l}<input type="url" value={v[k]||''} onChange={e=>setV({...v,[k]:e.target.value||null})}/></label>)}<h2>Homepage content</h2><label>Process video (direct HTTPS media URL)<input type="url" value={v.processVideoUrl||''} onChange={e=>setV({...v,processVideoUrl:e.target.value||null})}/></label><label>Customer support email<input type="email" value={v.supportEmail||''} onChange={e=>setV({...v,supportEmail:e.target.value||null})}/></label>{[['supportPhone', 'Public support mobile number'], ['supportWhatsApp', 'WhatsApp number']].map(([key, label]) => <PhoneInput key={key} label={label} value={v[key] || ''} onChange={value => setV({...v, [key]: value || null})}/>)}<h2>Shipping</h2><label>Flat shipping (paise)<input type="number" value={v.shippingFlatRate||0} onChange={e=>setV({...v,shippingFlatRate:e.target.value})}/></label><label>Free-shipping threshold (paise)<input type="number" value={v.freeShippingThreshold||0} onChange={e=>setV({...v,freeShippingThreshold:e.target.value})}/></label></AsyncForm></section></Page>}
function Audit(){const{data,isPending,isError,refetch}=useQuery({queryKey:['admin','audit'],queryFn:()=>api('/admin/audit-logs')});return <Page eyebrow="SYSTEM" title="Audit log">{isPending ? <Skeleton label="Loading records" count={5}/> : isError ? <Retry onRetry={refetch}>Retry loading records</Retry> : <section className="panel table">{data?.items.map(x=><div className="row" key={x._id}><span><b>{x.action}</b><small>{x.actor?.name||'System'} · {new Date(x.createdAt).toLocaleString()}</small></span><em>{x.entity}</em></div>)}</section>}</Page>}
function App() {
  const [user, setUser] = useState(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    const controller = new globalThis.AbortController();
    api('/auth/me', { signal: controller.signal }).then(({ user }) => {
      if (active && user?.role === 'ADMIN') setUser(user);
    }).catch(error => {
      if (active && error.status !== 401) { setAuthError(true); notify('error', error.message); }
    }).finally(() => {
      if (active) setAuthResolved(true);
    });
    return () => { active = false; controller.abort(); };
  }, [attempt]);

  const logout = withFeedback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    setUser(null);
    queryClient.removeQueries({ queryKey: ['admin'] });
    nav('/admin/login');
  }, 'Signed out.');
  if (!authResolved) return <main className="admin-auth-check" role="status"><span className="wait-access"><Spinner/> Checking administrator access…</span></main>;
  if (authError) return <main className="admin-auth-check"><Retry onRetry={() => {
    setAuthError(false); setAuthResolved(false); setAttempt(n => n + 1);
  }}>Retry administrator access</Retry></main>;
  if (!user) return pathname === '/admin/login' ? <AdminLogin onLogin={setUser} /> : <Navigate to="/admin/login" replace />;
  if (pathname === '/admin/login') return <Navigate to="/admin" replace />;
  return <Shell user={user} onLogout={logout} />;
}
export default App;
