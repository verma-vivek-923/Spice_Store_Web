import React, { createContext, useContext, useEffect, useRef, useState } from 'react'; import { createRoot } from 'react-dom/client'; import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'; import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'; import { ShoppingBag, Menu, X, Minus, Plus, ArrowRight, Leaf, Search, ShieldCheck, ClipboardList, LayoutDashboard, MapPin, LogOut, House, ChevronRight, Package, CalendarDays, Check, Store as StoreIcon, BookOpen, CircleHelp } from 'lucide-react';
import { request } from './api.js';
import Home from './Home.jsx';
import PhoneInput from './PhoneInput.jsx';
import { resolveSiteContent } from './siteContent.js';
import { notify, withFeedback } from './notifications.js';
const Store = createContext(); const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value / 100); const adminPurchaseWarning = 'Store administrators cannot purchase items.';
function useStore() { return useContext(Store); }
function StoreProvider({ children }) {
  const [cart, setCart] = useState({ items: [], subtotal: 0 });
  const [user, setUser] = useState(null);
  const refresh = withFeedback(async () => setCart(await request('/cart')));
  useEffect(() => {
    refresh();
    request('/auth/me').then(x => setUser(x.user)).catch(() => {});
  }, []);
  const addToCart = async (productId, variantId, quantity = 1) => {
    if (user?.role === 'ADMIN') {
      notify('warning', adminPurchaseWarning);
      return false;
    }
    await request('/cart/items', { method: 'POST', body: { productId, variantId, quantity } });
    setCart(await request('/cart'));
    return true;
  };
  const add = async (...args) => {
    try {
      if (await addToCart(...args)) notify('success', 'Added to your bag.');
    } catch (error) {
      notify('error', error.message);
    }
  };
  return <Store.Provider value={{ cart, refresh, add, buyNow: addToCart, user, setUser }}>{children}</Store.Provider>;
}
function Header({ site: initialSite } = {}) {
  const { data: siteData } = useQuery({ queryKey: ['home'], queryFn: () => request('/home') });
  const site = resolveSiteContent(siteData?.homeContent?.siteContent || initialSite);
  const { cart, user, setUser, refresh } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const navRef = useRef(null);
  const searchRef = useRef(null);
  const menuButtonRef = useRef(null);
  useEffect(() => setSearchInput(searchQuery), [searchQuery]);
  useEffect(() => {
    if (!open && !searchOpen) return undefined;
    const closeOnOutsideClick = event => {
      if (searchOpen && !searchRef.current?.contains(event.target)) setSearchOpen(false);
      if (open && !navRef.current?.contains(event.target) && !menuButtonRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, searchOpen]);
  const accountName = user?.name?.trim() || user?.email || 'Your account';
  const accountInitial = accountName.trim().charAt(0).toUpperCase();
  const searchProducts = event => {
    event.preventDefault();
    const params = new URLSearchParams();
    const query = searchInput.trim();
    if (query) params.set('q', query);
    if (location.pathname === '/shop' && searchParams.has('category')) {
      params.set('category', searchParams.get('category'));
    }
    navigate({ pathname: '/shop', search: params.toString() ? `?${params}` : '' });
    setSearchOpen(false);
    setOpen(false);
  };
  const logout = withFeedback(async () => {
    await request('/auth/logout', { method: 'POST' });
    setUser(null);
    await refresh();
  }, 'Signed out.');
  return <>
    {announcementVisible && <div className="notice store-announcement" role="region" aria-label="Store announcement">
      <span>{site.announcement.text}</span>
      <Link to={site.announcement.actionUrl || '/shop'}>{site.announcement.actionLabel} <ArrowRight size={14} aria-hidden="true" /></Link>
      <button type="button" className="announcement-dismiss" aria-label="Dismiss announcement" onClick={() => setAnnouncementVisible(false)}><X size={14} aria-hidden="true" /></button>
    </div>}
    <header className="store-header">
      <Link className="brand" to="/" aria-label={`${site.branding.name} ${site.branding.accent} home`} onClick={() => { setOpen(false); setSearchOpen(false); }}>
        <span className="brand-mark">{site.branding.logoUrl ? <img src={site.branding.logoUrl} alt="" /> : <Leaf size={22} aria-hidden="true" />}</span>
        <span className="brand-name"><span>{site.branding.name}</span><b>{site.branding.accent}</b></span>
      </Link>
      <nav ref={navRef} id="store-navigation" aria-label="Main navigation" className={open ? 'open' : ''}>
        <NavLink to="/" end onClick={() => setOpen(false)}><House className="mobile-nav-icon" size={18} aria-hidden="true" />Home</NavLink>
        <NavLink to="/shop" onClick={() => setOpen(false)}><StoreIcon className="mobile-nav-icon" size={18} aria-hidden="true" />Shop spices</NavLink>
        <a href="/#story" onClick={() => setOpen(false)}><BookOpen className="mobile-nav-icon" size={18} aria-hidden="true" />Our story</a>
        <a href="/#faq" onClick={() => setOpen(false)}><CircleHelp className="mobile-nav-icon" size={18} aria-hidden="true" />FAQs</a>
        <NavLink to="/orders" onClick={() => setOpen(false)}><ClipboardList className="mobile-nav-icon" size={18} aria-hidden="true" />Orders</NavLink>
        <NavLink className="mobile-cart-link" to="/cart" onClick={() => setOpen(false)}>
          <ShoppingBag size={18} aria-hidden="true" />
          <span>Shopping bag</span>
          <i>{cart.items.reduce((n, x) => n + x.quantity, 0)}</i>
        </NavLink>
      </nav>
      <form ref={searchRef} className={`header-search${searchOpen ? ' open' : ''}`} role="search" onSubmit={searchProducts}>
        <Search size={18} aria-hidden="true" />
        <input aria-label="Search products" type="search" placeholder="Search spices…" value={searchInput} onChange={event => setSearchInput(event.target.value)} />
        <button type="submit" aria-label="Search products"><ArrowRight size={17} aria-hidden="true" /></button>
        <button className="mobile-search-toggle" type="button" aria-label={searchOpen ? 'Close product search' : 'Open product search'} aria-expanded={searchOpen} onClick={() => { setSearchOpen(value => !value); setOpen(false); }}>
          {searchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
        </button>
      </form>
      <div className="header-actions">
        {user ? <div
          className={`account-menu${accountOpen ? ' open' : ''}`}
          onMouseEnter={() => setAccountOpen(true)}
          onMouseLeave={() => setAccountOpen(false)}
          onFocus={() => setAccountOpen(true)}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false);
          }}
        >
          <button
            type="button"
            className="account-avatar"
            aria-label={`Open ${accountName} account menu`}
            aria-expanded={accountOpen}
            aria-controls="account-dropdown"
            title={accountName}
            onClick={() => setAccountOpen(true)}
          >{accountInitial}</button>
          <div className="account-dropdown" id="account-dropdown">
            <p className="account-dropdown-name">{accountName}</p>
            {user.role === 'ADMIN' && <NavLink className="account-option account-option-dashboard" to="/admin" onClick={event => {
              setAccountOpen(false);
              event.currentTarget.blur();
            }}><span className="account-option-icon"><LayoutDashboard size={18} aria-hidden="true" /></span>Dashboard</NavLink>}
            <NavLink className="account-option account-option-orders" to={user.role === 'ADMIN' ? '/admin/orders' : '/orders'} onClick={event => {
              setAccountOpen(false);
              event.currentTarget.blur();
            }}><span className="account-option-icon"><ClipboardList size={18} aria-hidden="true" /></span>Orders</NavLink>
            {user.role !== 'ADMIN' && <NavLink className="account-option account-option-addresses" to="/addresses" onClick={event => {
              setAccountOpen(false);
              event.currentTarget.blur();
            }}><span className="account-option-icon"><MapPin size={18} aria-hidden="true" /></span>Addresses</NavLink>}
            <button className="account-option account-option-logout" type="button" onClick={() => {
              setAccountOpen(false);
              logout();
            }}><span className="account-option-icon"><LogOut size={18} aria-hidden="true" /></span>Sign out</button>
          </div>
        </div> : <Link className="account" to="/login" state={{ returnTo: location.pathname + location.search + location.hash }}>Sign in</Link>}
        <Link aria-label="View shopping bag" className="bag" to="/cart">
          <ShoppingBag size={20} aria-hidden="true" />
          <i>{cart.items.reduce((n, x) => n + x.quantity, 0)}</i>
        </Link>
        <button ref={menuButtonRef} className="menu" type="button" aria-controls="store-navigation" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => { setOpen(value => !value); setSearchOpen(false); }}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  </>;
}
function ProductCard({ item, homepage = false }) {
  const variants = (item.variants || []).filter(v => v.active);
  const available = variants.find(v => v.onHand - v.reserved - v.allocated > 0);
  const variant = available || variants[0];
  const ingredients = homepage && item.ingredients?.map(value => value?.trim()).filter(Boolean).join(', ');
  return <article className="product-card">
    <Link to={`/shop/${item.slug}`}>
      <div className="product-card-visual">
        <img src={item.images?.[0]?.url} alt={item.images?.[0]?.alt || item.name} loading="lazy" />
        <div className="tag-row">
          {item.bestseller && <span>Best seller</span>}
          {item.newArrival && <span>New</span>}
        </div>
      </div>
      {homepage && item.category?.name && <span className="product-category">{item.category.name}</span>}
      <h3>{item.name}</h3>
      {homepage
        ? ingredients && <p className="product-ingredients" title={ingredients}>{ingredients}</p>
        : <p>{item.shortDescription}</p>}
      {variant && <Price variant={variant} homepage={homepage} />}
      {(!homepage || !available) && <small className={available ? 'in-stock' : 'out-stock'}>
        {available ? 'Available' : 'Out of stock'}
      </small>}
    </Link>
  </article>;
}
function StorefrontHome() {
  const { add } = useStore();
  return <Home ProductCard={ProductCard} add={add} />;
}
function Shop() { const [searchParams, setSearchParams] = useSearchParams(); const search = searchParams.get('q') || ''; const category = searchParams.get('category') || ''; const { data: cats } = useQuery({ queryKey: ['cats'], queryFn: () => request('/categories') }); const { data, isLoading, refetch } = useQuery({ queryKey: ['products', search, category], queryFn: () => request(`/products?limit=30${search ? `&q=${encodeURIComponent(search)}` : ''}${category ? `&category=${encodeURIComponent(category)}` : ''}`) }); const updateFilter = (key, value) => setSearchParams(params => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true }); return <main className="shop section"><p className="eyebrow">THE SPICE CUPBOARD</p><h1>Find your next favourite.</h1><div className="filters"><input aria-label="Search spices" placeholder="Search turmeric, pepper, masala…" value={search} onChange={e => updateFilter('q', e.target.value)}/><select value={category} onChange={e => updateFilter('category', e.target.value)}><option value="">All collections</option>{cats?.items.map(x => <option key={x._id} value={x._id}>{x.name}</option>)}</select></div>{isLoading ? <p>Loading products…</p> : !data ? <button onClick={() => refetch()}>Retry loading products</button> : <div className="products">{data.items.map(x => <ProductCard key={x._id} item={x}/>)}</div>}{data && !data.items.length && <p className="empty">Nothing matched that search. Try a different spice or collection.</p>}</main> }
function Price({ variant, homepage = false }) {
  const savings = variant.mrp - variant.sellingPrice;
  const discount = savings > 0 && variant.mrp > 0 ? Math.round(savings / variant.mrp * 100) : 0;
  const price = <div className="product-price">
    <strong>{money(variant.sellingPrice)}</strong>
    {discount > 0 && <del>{money(variant.mrp)}</del>}
    {!homepage && discount > 0 && <span>{discount}% OFF</span>}
  </div>;
  if (!homepage) return price;
  return <div className="product-offer">
    {price}
    <span className="product-weight">{variant.weightGrams ? `${variant.weightGrams} g` : variant.label}</span>
    {discount > 0 && <span className="product-savings">Save {money(savings)} ({discount}% OFF)</span>}
  </div>;
}
function Detail() {
  const { slug } = useParams();
  const { data, isLoading, refetch } = useQuery({ queryKey: ['product', slug], queryFn: () => request(`/products/${slug}`) });
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [slug]);

  return <main className="detail">
    <div className="detail-links">
      <Link to="/" className="detail-home"><House size={17} aria-hidden="true"/>Home</Link>
      <ChevronRight size={15} aria-hidden="true"/>
      <Link to="/shop">All spices</Link>
    </div>
    {isLoading ? <p className="loading" role="status">Loading spice…</p>
      : data?.item ? <ProductDetails key={slug} product={data.item}/>
      : <div className="loading"><button className="button saffron" onClick={() => refetch()}>Retry loading product</button></div>}
  </main>;
}

function ProductPhoto({ src, alt }) {
  const [failed, setFailed] = useState(false);
  return src && !failed
    ? <img src={src} alt={alt} onError={() => setFailed(true)}/>
    : <span className="detail-placeholder"><Leaf aria-hidden="true"/>{alt && 'Image unavailable'}</span>;
}

function ProductDetails({ product: p }) {
  const { add, buyNow } = useStore();
  const navigate = useNavigate();
  const [variantId, setVariantId] = useState();
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState('');
  const sizes = p.variants.filter(v => v.active);
  const selected = sizes.find(v => v._id === variantId)
    || sizes.find(v => v.onHand - v.reserved - v.allocated > 0) || sizes[0];
  if (!selected) return <p className="loading">This product has no available packet sizes.</p>;

  const available = Math.max(0, selected.onHand - selected.reserved - selected.allocated);
  const limit = Math.min(25, available || 1);
  const count = Math.min(quantity || 1, limit);
  const image = p.images?.[imageIndex] || p.images?.[0];
  const src = image?.url || selected.image;
  const facts = [
    [Leaf, 'Ingredients', p.ingredients?.map(value => value?.trim()).filter(Boolean).join(', ')],
    [MapPin, 'Origin', p.origin],
    [Package, 'Storage', p.storage],
    [CalendarDays, 'Shelf life', p.shelfLife],
  ].filter(([, , value]) => value?.trim());

  const purchase = async action => {
    setPending(action);
    try {
      if (action === 'add') await add(p._id, selected._id, count);
      else if (await buyNow(p._id, selected._id, count)) navigate('/checkout');
    } catch (error) {
      notify('error', error.message);
    } finally {
      setPending('');
    }
  };

  return <div className="detail-layout">
    <div className="detail-media">
      <div className="detail-image">
        <ProductPhoto key={src} src={src} alt={image?.alt || p.name}/>
      </div>
      {p.images?.length > 1 && <div className="product-gallery">
        {p.images.map((photo, i) => <button type="button" key={photo.url + i}
          aria-label={`Show product image ${i + 1}`} aria-pressed={image === photo} onClick={() => setImageIndex(i)}>
          <ProductPhoto src={photo.url} alt=""/>
        </button>)}
      </div>}
    </div>
    <div className="detail-info">
      {p.category?.name && <p className="eyebrow">{p.category.name}</p>}
      <h1>{p.name}</h1>
      {p.shortDescription && <p className="detail-description">{p.shortDescription}</p>}
      <div aria-live="polite"><Price variant={selected}/></div>
      <div className="variant-picker" role="group" aria-labelledby="size-label">
        <div className="detail-row">
          <b id="size-label">Choose a size</b>
          <span className={available ? 'in-stock' : 'out-stock'} role="status">
            {available ? `${available} ${available === 1 ? 'pack' : 'packs'} available` : 'Currently unavailable'}
          </span>
        </div>
        <div className="detail-sizes">
          {sizes.map(v => <button key={v._id} aria-pressed={selected === v}
            onClick={() => { setVariantId(v._id); setQuantity(1); }}>
            <span>{v.label}</span><strong>{money(v.sellingPrice)}</strong>
            {selected === v && <Check size={14} aria-hidden="true"/>}
          </button>)}
        </div>
      </div>
      <div className="detail-row">
        <label htmlFor="product-quantity">Quantity</label>
        <div className="product-quantity">
          <button aria-label="Decrease quantity" disabled={count <= 1} onClick={() => setQuantity(count - 1)}><Minus size={17}/></button>
          <input id="product-quantity" type="number" inputMode="numeric" min="1" max={limit} disabled={!available}
            value={quantity === '' ? '' : count} onBlur={() => setQuantity(count)}
            onChange={e => setQuantity(e.target.value === '' ? '' : Math.max(1, Math.min(limit, Math.trunc(e.target.valueAsNumber))))}/>
          <button aria-label="Increase quantity" disabled={count >= limit} onClick={() => setQuantity(count + 1)}><Plus size={17}/></button>
        </div>
      </div>
      <div className="detail-actions">
        <button disabled={!available || !!pending} className="button button-outline" onClick={() => purchase('add')}>
          <ShoppingBag size={18} aria-hidden="true"/>{pending === 'add' ? 'Adding…' : 'Add to bag'}
        </button>
        <button disabled={!available || !!pending} className="button saffron" onClick={() => purchase('buy')}>
          {pending === 'buy' ? 'Preparing…' : 'Buy now'} <ArrowRight size={18} aria-hidden="true"/>
        </button>
      </div>
      {facts.length > 0 && <dl className="detail-facts">
        {facts.map(([Icon, label, value]) => <div key={label}>
          <dt><Icon size={17} aria-hidden="true"/>{label}</dt><dd>{value}</dd>
        </div>)}
      </dl>}
    </div>
  </div>;
}
function Cart() {
  const { cart, refresh, user } = useStore();
  const navigate = useNavigate();
  const change = withFeedback(async (id, q) => {
    await request(`/cart/items/${id}`, { method: 'PATCH', body: { quantity: q } });
    await refresh();
  });
  const checkout = () => {
    if (user?.role === 'ADMIN') {
      notify('warning', adminPurchaseWarning);
      return;
    }
    navigate('/checkout');
  };
  return <main className="section cart"><p className="eyebrow">YOUR BAG</p><h1>Good things, waiting.</h1>{!cart.items.length ? <div className="empty"><p>Your bag is empty. A fragrant dinner is one spice away.</p><Link className="button saffron" to="/shop">Shop spices</Link></div> : <><div className="cart-layout"><div>{cart.items.map(x => <article className="cart-line" key={x.variant._id}><img src={x.variant.image || x.product.images?.[0]?.url} alt=""/><div><h3>{x.product.name}</h3><p>{x.variant.label} · {money(x.variant.sellingPrice)}</p><div className="quantity"><button aria-label="Decrease quantity" onClick={() => change(x.variant._id, x.quantity-1)}><Minus size={16}/></button><span>{x.quantity}</span><button aria-label="Increase quantity" onClick={() => change(x.variant._id, x.quantity+1)}><Plus size={16}/></button></div></div><strong>{money(x.lineTotal)}</strong></article>)}</div><aside className="summary"><h2>Order summary</h2><p><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></p><small>Shipping is calculated at checkout. Free over ₹999.</small><button className="button saffron wide" onClick={checkout}>Checkout <ArrowRight size={18}/></button></aside></div></>}</main>;
}
function Checkout() {
  const { cart, refresh, user } = useStore();
  const nav = useNavigate();
  const [form, setForm] = useState({ recipient: '', email: '', phone: '', line1: '', city: '', state: '', postalCode: '', country: 'India' });
  const [addressId, setAddressId] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: addressData, isLoading: loadingAddresses } = useQuery({ queryKey: ['addresses', user?.id], queryFn: () => request('/addresses'), enabled: Boolean(user) });
  const addresses = addressData?.items ?? [];
  useEffect(() => {
    setForm(current => ({ ...current, recipient: current.recipient || user?.name || '', email: current.email || user?.email || '' }));
  }, [user]);
  useEffect(() => {
    if (!addressId && addresses.length) setAddressId(addresses[0]._id);
  }, [addressId, addresses]);
  const submit = async event => {
    event.preventDefault();
    if (user?.role === 'ADMIN') return notify('warning', adminPurchaseWarning);
    if (user && !addressId) return notify('error', 'Choose a saved delivery address.');
    setBusy(true);
    try {
      const body = user
        ? { paymentMethod: 'COD', addressId }
        : { paymentMethod: 'COD', email: form.email, address: form };
      const { order } = await request('/orders/checkout', { method: 'POST', body });
      await refresh();
      notify('success', 'Order placed.');
      nav(`/confirmation/${order._id}`, { state: order });
    } catch (error) {
      notify('error', error.message);
    } finally {
      setBusy(false);
    }
  };
  if (user?.role === 'ADMIN') return <main className="section empty"><p role="alert">{adminPurchaseWarning}</p></main>;
  if (!cart.items.length) return <main className="section empty">Your bag is empty.</main>;
  return <main className="section checkout"><div><p className="eyebrow">CHECKOUT</p><h1>Where should it go?</h1>{user && loadingAddresses ? <p>Loading saved addresses…</p> : user && !addresses.length ? <div className="address-empty"><p>Save a delivery address once, then select it for future orders.</p><Link className="button saffron" to="/addresses">Add an address</Link></div> : <form onSubmit={submit}>{user ? <fieldset className="address-picker"><legend>Saved delivery addresses</legend>{addresses.map(address => <label className="address-choice" key={address._id}><input type="radio" name="delivery-address" value={address._id} checked={addressId === address._id} onChange={() => setAddressId(address._id)}/><span><b>{address.label || address.recipient}{address.isDefault && ' · Default'}</b><small>{address.recipient} · {address.phone}<br/>{address.line1}{address.line2 && `, ${address.line2}`}, {address.city}, {address.state} {address.postalCode}</small></span></label>)}<Link className="text-link" to="/addresses">Manage addresses</Link></fieldset> : [['recipient','Full name'],['email','Email address'],['phone','Mobile number'],['line1','Address'],['city','City'],['state','State'],['postalCode','PIN code']].map(([key,label]) => key === 'phone' ? <PhoneInput key={key} label={label} required value={form.phone} onChange={value => setForm({ ...form, phone: value })}/> : <label key={key}>{label}<input required type={key === 'email' ? 'email' : key === 'postalCode' ? 'tel' : 'text'} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>)}<div className="payment-note"><b>Cash on Delivery</b><span>Pay when your manually managed delivery arrives.</span></div><button disabled={busy} className="button saffron wide">{busy ? 'Placing your order…' : `Place COD order · ${money(cart.subtotal)}`}</button></form>}</div><aside className="summary"><h2>In your bag</h2>{cart.items.map(x => <p key={x.variant._id}><span>{x.product.name} × {x.quantity}</span><strong>{money(x.lineTotal)}</strong></p>)}</aside></main>;
}
const emptyAddress = { label: '', recipient: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India' };
function Addresses() {
  const { user } = useStore();
  const [form, setForm] = useState(emptyAddress);
  const [busy, setBusy] = useState(false);
  const { data, isLoading, refetch } = useQuery({ queryKey: ['addresses', user?.id], queryFn: () => request('/addresses'), enabled: Boolean(user) });
  if (!user) return <main className="section empty"><p>Sign in to save delivery addresses.</p><Link className="button saffron" to="/login" state={{ returnTo: '/addresses' }}>Sign in</Link></main>;
  const addresses = data?.items ?? [];
  const save = async event => { event.preventDefault(); setBusy(true); try { await request('/addresses', { method: 'POST', body: form }); setForm(emptyAddress); await refetch(); notify('success', 'Address saved.'); } catch (error) { notify('error', error.message); } finally { setBusy(false); } };
  const makeDefault = async id => { try { await request(`/addresses/${id}`, { method: 'PATCH', body: { isDefault: true } }); await refetch(); } catch (error) { notify('error', error.message); } };
  const remove = async id => { try { await request(`/addresses/${id}`, { method: 'DELETE' }); await refetch(); notify('success', 'Address removed.'); } catch (error) { notify('error', error.message); } };
  return <main className="section addresses">
    <h1 className="sr-only">Delivery addresses</h1>
    <div className="addresses-layout"><section className="saved-addresses"><div className="address-section-heading"><div><p className="eyebrow">YOUR PLACES</p><h2>Saved addresses</h2></div><span>{addresses.length} saved</span></div>{isLoading ? <p>Loading addresses…</p> : addresses.length ? <div className="address-list">{addresses.map(address => <article className="address-card" key={address._id}><div><div className="address-card-title"><span className="address-pin" aria-hidden="true">⌂</span><b>{address.label || address.recipient}</b>{address.isDefault && <span className="address-default">Default</span>}</div><p>{address.recipient}<br/>{address.phone}<br/>{address.line1}{address.line2 && `, ${address.line2}`}<br/>{address.city}, {address.state} {address.postalCode}</p></div><div className="address-actions"><button type="button" disabled={address.isDefault} className="text-link" onClick={() => makeDefault(address._id)}>{address.isDefault ? 'Default address' : 'Make default'}</button><button type="button" className="text-link danger-link" onClick={() => remove(address._id)}>Remove</button></div></article>)}</div> : <div className="address-list-empty"><span aria-hidden="true">⌂</span><h3>Your address book is waiting.</h3><p>Add your first delivery address and it will be ready for your next order.</p></div>}</section><form className="address-form" onSubmit={save}><div className="address-form-heading"><p className="eyebrow">NEW DELIVERY SPOT</p><h2>Add an address</h2><p>Include a mobile number for this delivery.</p></div>{[['label','Address label (Home, Work)'],['recipient','Full name'],['phone','Mobile number'],['line1','Address line 1'],['line2','Address line 2 (optional)'],['city','City'],['state','State'],['postalCode','PIN code']].map(([key, label]) => key === 'phone' ? <PhoneInput key={key} label={label} required value={form.phone} onChange={value => setForm({ ...form, phone: value })}/> : <label className={key === 'line1' || key === 'line2' ? 'address-field-wide' : ''} key={key}>{label}<input required={!['label', 'line2'].includes(key)} type={key === 'postalCode' ? 'tel' : 'text'} value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })}/></label>)}<button disabled={busy} className="button saffron wide">{busy ? 'Saving…' : 'Save address'} <ArrowRight size={17} aria-hidden="true"/></button></form></div></main>;
}
function Login() {
  const { setUser, refresh } = useStore();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { user, redirectTo } = await request(register ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: register ? values : { email: values.email, password: values.password, returnTo: state?.returnTo },
      });
      if (user.role === 'CUSTOMER') {
        setUser(user);
        await refresh();
      }
      notify('success', register ? 'Account created.' : 'Signed in.');
      navigate(redirectTo ?? (user.role === 'ADMIN' ? '/admin' : '/'), { replace: true });
    } catch (error) {
      notify('error', error.message);
    } finally {
      setBusy(false);
    }
  };
  return <main className="auth section customer-auth">
    <section className="auth-welcome">
      <span className="auth-emblem"><Leaf size={25} aria-hidden="true" /></span>
      <p className="eyebrow">CUSTOMER ACCOUNT</p>
      <h1>{register ? 'A pantry worth knowing.' : 'Welcome back to your pantry.'}</h1>
      <p className="auth-welcome-copy">Save delivery addresses and keep every Spice &amp; Stem order together.</p>
      <div className="auth-benefits">
        <p><ShieldCheck size={19} aria-hidden="true" /> Your account and addresses, all in one place</p>
        <p><ShoppingBag size={19} aria-hidden="true" /> Keep track of every spice order</p>
      </div>
      <p className="auth-signoff">Good food starts with a well-loved pantry.</p>
    </section>
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-form-heading">
        <p className="eyebrow">{register ? 'CREATE AN ACCOUNT' : 'WELCOME BACK'}</p>
        <h2>{register ? 'Join the pantry.' : 'Sign in'}</h2>
        <p>{register ? 'Create an account to keep your orders in one place.' : 'Pick up where your next favourite left off.'}</p>
      </div>
      {register && <label>Full name<input required minLength="2" value={values.name} onChange={event => setValues({ ...values, name: event.target.value })} autoComplete="name" /></label>}
      <label>Email address<input required type="email" value={values.email} onChange={event => setValues({ ...values, email: event.target.value })} autoComplete="username" /></label>
      <label>Password<input required type="password" minLength="8" value={values.password} onChange={event => setValues({ ...values, password: event.target.value })} autoComplete={register ? 'new-password' : 'current-password'} /></label>
      <button className="button saffron wide" type="submit" disabled={busy}>{register ? 'Create account' : 'Sign in'} <ArrowRight size={18} aria-hidden="true" /></button>
      <button type="button" className="switch" disabled={busy} onClick={() => setRegister(!register)}>{register ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
    </form>
  </main>;
}
function Confirmation() { useParams(); return <main className="section confirmation"><Leaf size={40}/><p className="eyebrow">ORDER PLACED</p><h1>Thank you for bringing flavour home.</h1><p>Your COD order is in. We’ll email delivery information when our store team manually updates the shipment.</p><Link className="button saffron" to="/orders">View my orders</Link></main> }
const deliveryStages = [
  { label: 'Placed', statuses: ['PLACED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Shipped', statuses: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Out for delivery', statuses: ['OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Delivered', statuses: ['DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
];

function TrackingDetails({ order }) {
  const timeline = [...(order.timeline || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
  const shipment = order.shipment || {};
  const observedStatuses = [order.status, ...timeline.map(entry => entry.status)];
  const reached = deliveryStages.map(stage => stage.statuses.some(status => observedStatuses.includes(status)));
  const lastReached = reached.lastIndexOf(true);
  const halted = ['CANCELLED', 'RETURN_REQUESTED', 'RETURNED'].includes(order.status);
  return <section className="tracking-details" aria-live="polite">
    <div className="tracking-summary"><div><p className="eyebrow">ORDER {order.orderNumber}</p><h2>{order.status.replaceAll('_', ' ')}</h2></div><p>Placed {new Date(order.createdAt).toLocaleDateString('en-IN')}</p></div>
    <h3 className="tracking-heading">Delivery progress</h3>
    {halted && <p className="tracking-state">This order is {order.status.replaceAll('_', ' ').toLowerCase()}.</p>}
    <ol className="tracking-progress" aria-label="Delivery progress">
      {deliveryStages.map((stage, index) => {
        const state = reached[index] ? (index === lastReached && !halted ? 'current' : 'complete') : 'upcoming';
        const event = timeline.find(entry => stage.statuses[0] === entry.status);
        return <li key={stage.label} className={`tracking-step ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
          <span className="tracking-dot" aria-hidden="true">{state === 'complete' ? '✓' : ''}</span>
          <span className="tracking-step-label">{stage.label}</span>
          <span className="tracking-step-state">{state === 'upcoming' ? 'Upcoming' : event?.at ? new Date(event.at).toLocaleDateString('en-IN') : 'Reached'}</span>
        </li>;
      })}
    </ol>
    {shipment.awb && <div className="shipment-details"><b>Shipment details</b><span>{shipment.courier || 'Courier'} · {shipment.awb}</span>{shipment.estimatedDelivery && <span>Estimated delivery: {new Date(shipment.estimatedDelivery).toLocaleDateString('en-IN')}</span>}{shipment.notes && <span>{shipment.notes}</span>}{shipment.trackingUrl && <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">Open courier tracking</a>}</div>}
    <h3 className="tracking-heading tracking-history-heading">Order updates</h3>
    <ol className="tracking-timeline">{timeline.length ? timeline.map((entry, index) => <li key={`${entry.status}-${entry.at}-${index}`}><b>{entry.status.replaceAll('_', ' ')}</b><span>{entry.note}</span><time>{new Date(entry.at).toLocaleString('en-IN')}</time></li>) : <li><b>{order.status.replaceAll('_', ' ')}</b><span>Your order is being updated by the store.</span></li>}</ol>
  </section>;
}
function Orders() { const { user } = useStore(); const [searchParams] = useSearchParams(); const { data, isError, refetch } = useQuery({ queryKey: ['orders', user?.id], queryFn: () => request('/orders'), enabled: Boolean(user) }); const [lookup, setLookup] = useState({ orderNumber: searchParams.get('order') || '', email: '' }); const [guestOrder, setGuestOrder] = useState(null); const [selected, setSelected] = useState(null); useEffect(() => { setSelected(null); setGuestOrder(null); }, [user?.id]); const [lookupError, setLookupError] = useState(''); const [lookingUp, setLookingUp] = useState(false); const trackGuestOrder = async event => { event.preventDefault(); setLookingUp(true); setLookupError(''); try { const result = await request('/orders/track', { method: 'POST', body: lookup }); setGuestOrder(result.order); setSelected(null); } catch (error) { setGuestOrder(null); setLookupError(error.message); } finally { setLookingUp(false); } }; const visibleOrder = selected || guestOrder; return <main className="section"><p className="eyebrow">ORDER TRACKING</p><h1>Your spice deliveries.</h1>{user ? <><p className="tracking-intro">Choose an order to see its live store updates and courier details.</p>{isError && <button onClick={() => refetch()}>Retry loading orders</button>}{data?.items.map(o => <article className="order-card" key={o._id}><div><b>{o.orderNumber}</b><p>{new Date(o.createdAt).toLocaleDateString('en-IN')}</p></div><span className="status">{o.status.replaceAll('_',' ')}</span><strong>{money(o.total)}</strong><button type="button" className="tracking-link" onClick={() => { setSelected(o); setGuestOrder(null); }}>View tracking</button></article>)}{data && !data.items.length && <p className="empty">You have not placed an order from this account yet.</p>}</> : <p className="tracking-intro">Sign in to see orders from your account, or use the order number and email from checkout to track a guest order.</p>}<section className="guest-tracking"><h2>Track a guest order</h2><form onSubmit={trackGuestOrder}><label>Order number<input required value={lookup.orderNumber} placeholder="SS-2026-ABC123" onChange={event => setLookup({ ...lookup, orderNumber: event.target.value })}/></label><label>Email used at checkout<input required type="email" value={lookup.email} onChange={event => setLookup({ ...lookup, email: event.target.value })}/></label><button className="button saffron" disabled={lookingUp}>{lookingUp ? 'Finding order…' : 'Track order'}</button></form>{lookupError && <p className="tracking-error" role="alert">{lookupError}</p>}</section>{visibleOrder && <TrackingDetails order={visibleOrder}/>}</main> }
function Quality() { const [tab, setTab] = useState(new URLSearchParams(location.search).get('tab') || 'reports'); const { data, isError, refetch } = useQuery({ queryKey: ['quality', tab], queryFn: () => request(`/quality/${tab}`).catch(error => { if (error.code === 'NOT_AVAILABLE') return { items: [] }; throw error; }) }); return <main className="section"><p className="eyebrow">QUALITY DOCUMENTS</p><h1>Proof, when available.</h1><div className="tabs"><button className={tab==='reports'?'active':''} onClick={()=>setTab('reports')}>Lab reports</button><button className={tab==='certificates'?'active':''} onClick={()=>setTab('certificates')}>Certificates</button></div>{isError ? <button onClick={() => refetch()}>Retry loading documents</button> : data && !data.items.length ? <p className="empty">This section is not currently published.</p> : <div className="docs">{data?.items.map(x => <article key={x._id}><ShieldCheck/><h3>{x.title}</h3><p>{x.laboratoryName || x.issuingAuthority}</p>{x.documentUrl && <a target="_blank" rel="noreferrer" href={x.documentUrl}>Preview document</a>}</article>)}</div>}</main> }
function App() { return <StoreProvider><Header/><Routes><Route path="/" element={<StorefrontHome/>}/><Route path="/shop" element={<Shop/>}/><Route path="/shop/:slug" element={<Detail/>}/><Route path="/product/:slug" element={<Detail/>}/><Route path="/register" element={<Login/>}/><Route path="/track-order" element={<Orders/>}/><Route path="/account" element={<Orders/>}/><Route path="/addresses" element={<Addresses/>}/><Route path="/cart" element={<Cart/>}/><Route path="/checkout" element={<Checkout/>}/><Route path="/login" element={<Login/>}/><Route path="/confirmation/:id" element={<Confirmation/>}/><Route path="/orders" element={<Orders/>}/><Route path="/quality" element={<Quality/>}/></Routes><footer><div className="brand"><Leaf/> SPICE & STEM</div><p>Small-batch spice essentials for a more delicious everyday.</p><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold"><Link to="/shop">Shop</Link><a href="/#story">Our story</a><Link to="/orders">Track your order</Link><a href="/#faq">FAQs</a><a href="/#contact">Contact us</a></div><small>© {new Date().getFullYear()} Spice &amp; Stem</small></footer></StoreProvider> }
export default App;
