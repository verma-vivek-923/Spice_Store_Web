import React, { createContext, useContext, useEffect, useRef, useState } from 'react'; import { createRoot } from 'react-dom/client'; import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'; import { QueryClient, QueryClientProvider, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'; import { ShoppingBag, RefreshCw, Menu, X, Minus, Plus, ArrowRight, ArrowUp, Leaf, Eye, EyeOff, LockKeyhole, Mail, UserRound, Search, ShieldCheck, ClipboardList, LayoutDashboard, MapPin, LogOut, House, ChevronRight, Package, CalendarDays, Check, Printer, Store as StoreIcon, BookOpen, CircleHelp } from 'lucide-react';
import { request } from './api.js';
import Home from './Home.jsx';
import CheckoutPage from './Checkout.jsx';
import PhoneInput from './PhoneInput.jsx';
import { AccountAvatar, StoreBrand, useStoreSite } from './StoreIdentity.jsx';
import { notify, withFeedback } from './notifications.js';
import { LoadingImage, useSingleFlight, AsyncButton, Retry, Skeleton, Spinner, useAction } from './Loading.jsx';
const Store = createContext(); const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value / 100); const adminPurchaseWarning = 'Store administrators cannot purchase items.';
function useStore() { return useContext(Store); }
function StoreProvider({ children }) {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: ['store-session'], gcTime: 0, staleTime: Infinity,
    queryFn: async ({ signal }) => {
      try { return (await request('/auth/me', { signal })).user ?? null; }
      catch (error) { if (error.status === 401) return null; throw error; }
    },
  });
  const bag = useQuery({
    queryKey: ['bag'], gcTime: 0, staleTime: Infinity,
    queryFn: ({ signal }) => request('/cart', { signal }),
  });
  const user = session.data;
  const cart = bag.data ?? { items: [], subtotal: 0 };
  const setUser = value => {
    client.cancelQueries({ queryKey: ['store-session'] });
    client.setQueryData(['store-session'], value);
  };
  const refresh = async () => {
    await client.cancelQueries({ queryKey: ['bag'] });
    return bag.refetch();
  };
  const sessionReady = !session.isPending;
  const storeReady = sessionReady && !bag.isPending;
  const writes = useAction();
  const change = (variantId, quantity) => writes.run(variantId, withFeedback(async () => {
    await request(`/cart/items/${variantId}`, { method: 'PATCH', body: { quantity } });
    await refresh();
  }));
  const retryStore = () => Promise.all([
    session.isError && session.refetch(),
    bag.isError && refresh(),
  ]);
  const addToCart = async (productId, variantId, quantity = 1) => {
    if (user?.role === 'ADMIN') {
      notify('warning', adminPurchaseWarning);
      return false;
    }
    return writes.run(variantId, async () => {
      await request('/cart/items', { method: 'POST', body: { productId, variantId, quantity } });
      const result = await refresh();
      return !result.isError;
    });
  };
  const add = async (...args) => {
    try {
      if (await addToCart(...args)) notify('success', 'Added to your bag.');
    } catch (error) {
      notify('error', error.message);
    }
  };
  return <Store.Provider value={{ storeReady, sessionReady, cart, refresh, add, buyNow: addToCart, user, setUser, change,
    changing: writes.pending, retryStore, sessionError: session.isError, cartError: bag.isError, refreshing: bag.isFetching }}>{children}</Store.Provider>;
}
function Header() {
  const site = useStoreSite();
  const { cart, user, setUser, refresh, sessionReady, refreshing, changing, sessionError, cartError, retryStore } = useStore();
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
  const roleLabel = user?.role === 'ADMIN' ? 'Administrator' : 'Customer';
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
      <Link className="brand" to="/" aria-label={`${site.name} home`} onClick={() => { setOpen(false); setSearchOpen(false); }}>
        <StoreBrand/>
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
          <i>{refreshing || changing ? <Spinner label="Updating bag"/> : cartError ? '!' : cart.items.reduce((n, x) => n + x.quantity, 0)}</i>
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
        {!sessionReady ? <span className="wait-account"><Spinner label="Checking account"/></span>
        : sessionError ? <AsyncButton className="wait-account" aria-label="Retry account" title="Retry account" progress="" onClick={retryStore}><RefreshCw size={18}/></AsyncButton> : user ? <div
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
            aria-label={`Open ${accountName} ${roleLabel.toLowerCase()} account menu`}
            aria-expanded={accountOpen}
            aria-controls="account-dropdown"
            title={`${accountName} · ${roleLabel}`}
            onClick={() => setAccountOpen(true)}
          ><AccountAvatar user={user}/></button>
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
            <AsyncButton className="account-option account-option-logout" progress="Signing out…" onClick={logout}>
              <span className="account-option-icon"><LogOut size={18} aria-hidden="true" /></span>Sign out
            </AsyncButton>
          </div>
        </div> : <Link className="account" to="/login" state={{ returnTo: location.pathname + location.search + location.hash }}>Sign in</Link>}
        <Link aria-label={cartError ? 'Shopping bag unavailable. Open to retry' : 'View shopping bag'} className="bag" to="/cart">
          <ShoppingBag size={20} aria-hidden="true" />
          <i>{refreshing || changing ? <Spinner label="Updating bag"/> : cart.items.reduce((n, x) => n + x.quantity, 0)}</i>
        </Link>
        <button ref={menuButtonRef} className="menu" type="button" aria-controls="store-navigation" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => { setOpen(value => !value); setSearchOpen(false); }}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  </>;
}
function ProductCard({ item }) {
  const once = useSingleFlight();
  const { add, changing, storeReady } = useStore();
  const [adding, setAdding] = useState(false);
  const variants = (item.variants || []).filter(v => v.active);
  const available = variants.find(v => v.onHand - v.reserved - v.allocated > 0);
  const variant = available || variants[0];
  const ingredients = item.ingredients?.map(value => value?.trim()).filter(Boolean).join(', ');

  const addPack = async () => {
    setAdding(true);
    try {
      await add(item._id, available._id);
    } finally {
      setAdding(false);
    }
  };

  return <div className="home-product-tile flex min-w-0 flex-col gap-3 border">
    <article className="product-card">
      <Link to={`/shop/${item.slug}`}>
        <div className="product-card-visual">
          <ProductPhoto src={item.images?.[0]?.url || variant?.image} alt={item.images?.[0]?.alt || item.name} thumbnail/>
          <div className="tag-row">
            {item.bestseller && <span>Best seller</span>}
            {item.newArrival && <span>New</span>}
          </div>
        </div>
        {item.category?.name && <span className="product-category">{item.category.name}</span>}
        <h3>{item.name}</h3>
        {ingredients && <p className="product-ingredients" title={ingredients}>{ingredients}</p>}
        {variant && <Price variant={variant} showPack/>}
        {!available && <small className="out-stock">Out of stock</small>}
      </Link>
    </article>
    {available && <button type="button" className="button button-outline mt-auto" aria-busy={adding} disabled={adding || !!changing || !storeReady}
      aria-label={`Add ${item.name}, ${available.label}, to bag`} onClick={once(addPack)}>
      {adding ? <Spinner/> : <ShoppingBag size={16} aria-hidden="true"/>}{adding ? 'Adding…' : `Add ${available.label}`}
    </button>}
  </div>;
}
function StorefrontHome() {
  return <Home ProductCard={ProductCard}/>;
}
function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const collectionBar = useRef(null);
  const page = Math.max(1, parseInt(searchParams.get('page'), 10) || 1);
  const { data: cats, isPending: catsPending, isError: catsError, refetch: retryCats } = useQuery({ queryKey: ['cats'], queryFn: () => request('/categories') });
  const { data, isLoading, isFetching, isPlaceholderData, refetch } = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['products', search, category, page],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ limit: '30', page: String(page) });
      if (search) params.set('q', search);
      if (category) params.set('category', category);
      return request(`/products?${params}`, { signal });
    },
  });

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: key !== 'page' });
  };
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [page]);
  useEffect(() => {
    const bar = collectionBar.current;
    const active = bar.querySelector('[aria-pressed="true"]');
    if (active && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }
  }, [category, cats]);
  const count = data?.pagination?.total ?? data?.items.length;
  const pages = data?.pagination?.pages || 1;

  return <main className="shop">
    <div className="detail-links">
      <Link className="detail-home" to="/"><House size={17} aria-hidden="true"/>Home</Link>
    </div>
    <div className="shop-heading">
      <div>
        <p className="eyebrow">THE SPICE CUPBOARD</p>
        <h1>Find your next favourite.</h1>
      </div>
      <label className="shop-search">
        {isFetching && !isLoading ? <Spinner label="Searching products"/> : <Search size={19} aria-hidden="true"/>}
        <input type="search" aria-label="Search the catalogue" placeholder="Search turmeric, pepper, masala…"
          value={search} onChange={e => updateFilter('q', e.target.value)}/>
      </label>
    </div>
    <div className="shop-toolbar">
      <div className="shop-collections" ref={collectionBar} role="group" aria-label="Filter by collection">
        <button aria-pressed={!category} onClick={() => updateFilter('category', '')}>All collections</button>
        {catsPending && <span role="status" className="wait-collections"><span className="sr-only">Loading collections…</span></span>}
        {catsError && <Retry onRetry={retryCats}>Retry collections</Retry>}
        {cats?.items.map(item => <button key={item._id} aria-pressed={category === item._id}
          onClick={() => updateFilter('category', item._id)}>{item.name}</button>)}
      </div>
      <span role="status">{isLoading ? null : isFetching ? 'Updating…' : count != null && `${count} ${count === 1 ? 'product' : 'products'}`}</span>
    </div>
    {isLoading ? <Skeleton kind="products" layout="products" count={8} label="Loading products"/>
      : !data ? <div className="shop-message"><p>We couldn’t load the products.</p>
        <button className="button saffron" onClick={() => refetch()}>Try again</button></div>
      : data.items.length ? <div className="products" aria-busy={isPlaceholderData}>
        {data.items.map(item => <ProductCard key={item._id} item={item}/>)}
      </div> : isPlaceholderData ? <Skeleton kind="products" layout="products" count={4} label="Searching products"/> : <div className="shop-message">
        <p>No spices found. Try a different search or collection.</p>
        <button className="button saffron" onClick={() => setSearchParams({}, { replace: true })}>Clear filters</button>
      </div>}
    {pages > 1 && <div className="shop-pages">
      <button disabled={isPlaceholderData || page <= 1} onClick={() => updateFilter('page', page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button disabled={isPlaceholderData || page >= pages} onClick={() => updateFilter('page', page + 1)}>Next</button>
    </div>}
  </main>;
}
function Price({ variant, showPack = false }) {
  const savings = variant.mrp - variant.sellingPrice;
  const discount = savings > 0 && variant.mrp > 0 ? Math.round(savings / variant.mrp * 100) : 0;
  const price = <div className="product-price">
    <strong>{money(variant.sellingPrice)}</strong>
    {discount > 0 && <del>{money(variant.mrp)}</del>}
    {!showPack && discount > 0 && <span>{discount}% OFF</span>}
  </div>;
  if (!showPack) return price;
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
    {isLoading ? <Skeleton kind="detail" count={1} label="Loading product details"/>
      : data?.item ? <ProductDetails key={slug} product={data.item}/>
      : <div className="loading"><button className="button saffron" onClick={() => refetch()}>Retry loading product</button></div>}
  </main>;
}

function ProductPhoto({ src, alt, thumbnail = false }) {
  const [failed, setFailed] = useState();
  if (!src || failed === src) {
    return <span className="detail-placeholder"><Leaf aria-hidden="true"/>{alt && 'Image unavailable'}</span>;
  }
  // Resize only standard, versioned Cloudinary uploads. Keep the original as a fallback.
  const preview = thumbnail && src.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1c_limit,w_600,f_auto,q_auto/');
  const url = preview && failed !== preview ? preview : src;
  return <LoadingImage src={url} alt={alt} loading={thumbnail ? 'lazy' : undefined} onError={() => setFailed(url)}/>;
}

function ProductDetails({ product: p }) {
  const once = useSingleFlight();
  const { changing, storeReady } = useStore();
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
    if (pending) return;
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
        <button aria-busy={pending === 'add'} disabled={!available || !!pending || !!changing || !storeReady} className="button button-outline" onClick={once(() => purchase('add'))}>
          {pending === 'add' ? <Spinner/> : <ShoppingBag size={18} aria-hidden="true"/>}{pending === 'add' ? 'Adding…' : 'Add to bag'}
        </button>
        <button aria-busy={pending === 'buy'} disabled={!available || !!pending || !!changing || !storeReady} className="button saffron" onClick={once(() => purchase('buy'))}>
          {pending === 'buy' ? 'Preparing…' : 'Buy now'} {pending === 'buy' ? <Spinner/> : <ArrowRight size={18} aria-hidden="true"/>}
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
  const { cart, change, changing, user, storeReady, cartError, sessionError, retryStore } = useStore();
  const navigate = useNavigate();
  if (!storeReady) return <main className="section"><Skeleton kind="panels" label="Loading shopping bag" count={2}/></main>;
  if (cartError || sessionError) return <main className="section"><AsyncButton progress="Retrying…" onClick={retryStore}>Retry loading bag</AsyncButton></main>;
  const checkout = () => {
    if (user?.role === 'ADMIN') {
      notify('warning', adminPurchaseWarning);
      return;
    }
    navigate('/checkout');
  };
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  return <main className="section cart">
    <div className="cart-topbar">
      <Link className="confirmation-home" to="/"><House size={16} aria-hidden="true"/> Back to home</Link>
      {cart.items.length > 0 && <span>{itemCount} {itemCount === 1 ? 'item' : 'items'} in bag</span>}
    </div>
    <div className="cart-head">
      <p className="eyebrow">YOUR BAG</p>
      <h1>Good things, waiting.</h1>
    </div>
    {!cart.items.length ? <div className="empty cart-empty">
      <span className="cart-empty-icon" aria-hidden="true"><ShoppingBag size={28}/></span>
      <h2>Your bag is empty</h2>
      <p>A fragrant dinner is one spice away.</p>
      <Link className="button saffron" to="/shop">Shop spices <ArrowRight size={18} aria-hidden="true"/></Link>
    </div> : <div className="cart-layout">
      <section className="cart-items" aria-label="Bag items">
        <div className="cart-items-head">
          <h2>Your items</h2>
          <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
        </div>
        {cart.items.map(x => <article className="cart-line" key={x.variant._id}>
          <span className="cart-line-image"><ProductPhoto src={x.variant.image || x.product.images?.[0]?.url} alt=""/></span>
          <div className="cart-line-copy">
            <h3>{x.product.name}</h3>
            <p>{x.variant.label} · {money(x.variant.sellingPrice)}</p>
            <div className="quantity">
              <button type="button" disabled={!!changing} aria-label={`Decrease ${x.product.name} quantity`} onClick={() => change(x.variant._id, x.quantity-1)}><Minus size={16}/></button>
              <span>{changing === x.variant._id ? <Spinner label="Updating quantity"/> : x.quantity}</span>
              <button type="button" disabled={!!changing} aria-label={`Increase ${x.product.name} quantity`} onClick={() => change(x.variant._id, x.quantity+1)}><Plus size={16}/></button>
            </div>
          </div>
          <strong>{money(x.lineTotal)}</strong>
        </article>)}
      </section>
      <aside className="summary cart-summary" aria-label="Order summary">
        <h2>Order summary</h2>
        <p><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></p>
        <small>Shipping is calculated at checkout. Free over ₹999.</small>
        <button className="button saffron wide" disabled={!!changing} onClick={checkout}>Checkout <ArrowRight size={18} aria-hidden="true"/></button>
        <Link className="order-link" to="/shop">Continue shopping</Link>
      </aside>
    </div>}
  </main>;
}
function Checkout() {
  const { cart, refresh, user, storeReady, changing, sessionError, cartError, retryStore } = useStore();
  if (sessionError || cartError) return <main className="section"><AsyncButton progress="Retrying…" onClick={retryStore}>Retry loading checkout</AsyncButton></main>;
  return <CheckoutPage cart={cart} refresh={refresh} user={user} ready={storeReady && !changing} adminWarning={adminPurchaseWarning}/>;
}
const emptyAddress = { label: '', recipient: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India' };
function Addresses() {
  const once = useSingleFlight();
  const addressAction = useAction();
  const { sessionReady, sessionError, retryStore, user } = useStore();
  const [form, setForm] = useState(emptyAddress);
  const [busy, setBusy] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['addresses', user?.id], queryFn: () => request('/addresses'), enabled: Boolean(user) });
  if (!sessionReady) return <main className="section"><Skeleton label="Checking account"/></main>;
  if (sessionError) return <main className="section"><Retry onRetry={retryStore}>Retry account</Retry></main>;
  if (!user) return <main className="section empty"><p>Sign in to save delivery addresses.</p><Link className="button saffron" to="/login" state={{ returnTo: '/addresses' }}>Sign in</Link></main>;
  const addresses = data?.items ?? [];
  const save = async event => { event.preventDefault(); if (busy || addressAction.pending) return; setBusy(true); try { await request('/addresses', { method: 'POST', body: form }); setForm(emptyAddress); await refetch(); notify('success', 'Address saved.'); } catch (error) { notify('error', error.message); } finally { setBusy(false); } };
  const makeDefault = async id => { try { await request(`/addresses/${id}`, { method: 'PATCH', body: { isDefault: true } }); await refetch(); } catch (error) { notify('error', error.message); } };
  const remove = async id => { try { await request(`/addresses/${id}`, { method: 'DELETE' }); await refetch(); notify('success', 'Address removed.'); } catch (error) { notify('error', error.message); } };
  return <main className="section addresses">
    <h1 className="sr-only">Delivery addresses</h1>
    <div className="addresses-layout"><section className="saved-addresses"><div className="address-section-heading"><div><p className="eyebrow">YOUR PLACES</p><h2>Saved addresses</h2></div><span>{!isLoading && !isError && `${addresses.length} saved`}</span></div>{isLoading ? <Skeleton label="Loading addresses" count={2}/> : isError ? <Retry onRetry={refetch}>Retry addresses</Retry> : addresses.length ? <div className="address-list">{addresses.map(address => <article className="address-card" key={address._id}><div><div className="address-card-title"><span className="address-pin" aria-hidden="true">⌂</span><b>{address.label || address.recipient}</b>{address.isDefault && <span className="address-default">Default</span>}</div><p>{address.recipient}<br/>{address.phone}<br/>{address.line1}{address.line2 && `, ${address.line2}`}<br/>{address.city}, {address.state} {address.postalCode}</p></div><div className="address-actions"><button type="button" disabled={busy || !!addressAction.pending || address.isDefault} className="text-link" onClick={() => addressAction.run('default' + address._id, () => makeDefault(address._id))}>{addressAction.pending === 'default' + address._id ? <Spinner label="Setting default"/> : address.isDefault ? 'Default address' : 'Make default'}</button><button type="button" className="text-link danger-link" disabled={busy || !!addressAction.pending} onClick={() => addressAction.run('remove' + address._id, () => remove(address._id))}>{addressAction.pending === 'remove' + address._id ? <Spinner label="Removing address"/> : 'Remove'}</button></div></article>)}</div> : <div className="address-list-empty"><span aria-hidden="true">⌂</span><h3>Your address book is waiting.</h3><p>Add your first delivery address and it will be ready for your next order.</p></div>}</section><form className="address-form" onSubmit={once(save)}><div className="address-form-heading"><p className="eyebrow">NEW DELIVERY SPOT</p><h2>Add an address</h2><p>Include a mobile number for this delivery.</p></div>{[['label','Address label (Home, Work)'],['recipient','Full name'],['phone','Mobile number'],['line1','Address line 1'],['line2','Address line 2 (optional)'],['city','City'],['state','State'],['postalCode','PIN code']].map(([key, label]) => key === 'phone' ? <PhoneInput key={key} label={label} required value={form.phone} onChange={value => setForm({ ...form, phone: value })}/> : <label className={key === 'line1' || key === 'line2' ? 'address-field-wide' : ''} key={key}>{label}<input required={!['label', 'line2'].includes(key)} type={key === 'postalCode' ? 'tel' : 'text'} value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })}/></label>)}<button disabled={busy || !!addressAction.pending} aria-busy={busy} className="button saffron wide">{busy && <Spinner/>}{busy ? 'Saving…' : 'Save address'} <ArrowRight size={17} aria-hidden="true"/></button></form></div></main>;
}
function Login({ createAccount = false }) {
  const once = useSingleFlight();
  const { name: storeName } = useStoreSite();
  const { setUser, refresh } = useStore();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(createAccount);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setErrorMessage('');
    const invalid = event.currentTarget.querySelector('input:invalid');
    if (invalid) {
      const messages = {
        name: 'Enter your full name (at least 2 characters).',
        email: 'Enter a valid email address.',
        password: 'Enter your password (at least 8 characters).',
      };
      invalid.focus();
      notify('warning', messages[invalid.name]);
      return;
    }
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
      setErrorMessage(error.message);
      notify('error', error.message);
    } finally {
      setBusy(false);
    }
  };
  return <main className="customer-auth">
    <div className="auth-card">
      <div className="auth-welcome">
        <Link className="brand" to="/" aria-label={`${storeName} home`}><StoreBrand/></Link>
        <div className="auth-intro">
          <span className="auth-flourish" aria-hidden="true"><Leaf size={22}/></span>
          <p className="auth-display">{register ? 'Welcome' : 'Welcome back'} <em>to your pantry.</em></p>
          <p>Track your orders and manage your delivery addresses in one place.</p>
        </div>
      </div>
      <Link className="auth-home" to="/"><House size={17} aria-hidden="true"/> Home</Link>
      <form className="auth-form" aria-labelledby="auth-title" onSubmit={once(submit)} noValidate aria-busy={busy}>
        <div className="auth-heading">
          <h1 id="auth-title">{register ? 'Create account' : 'Sign in'}</h1>
          <p>{register ? 'Save your details for faster checkout.' : 'Use your email and password to continue.'}</p>
        </div>
        {register && <div className="auth-field">
          <label htmlFor="auth-name">Full name</label>
          <div className="auth-input">
            <UserRound size={18} aria-hidden="true"/>
            <input id="auth-name" name="name" required minLength="2" placeholder="Your full name" autoComplete="name"
              value={values.name} onChange={event => setValues({ ...values, name: event.target.value })}/>
          </div>
        </div>}
        <div className="auth-field">
          <label htmlFor="auth-email">Email address</label>
          <div className="auth-input">
            <Mail size={18} aria-hidden="true"/>
            <input id="auth-email" name="email" required type="email" placeholder="you@example.com" autoComplete="username"
              value={values.email} onChange={event => setValues({ ...values, email: event.target.value })}/>
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <div className="auth-input">
            <LockKeyhole size={18} aria-hidden="true"/>
            <input id="auth-password" name="password" required type={showPassword ? 'text' : 'password'} minLength="8"
              placeholder={register ? '8+ characters' : 'Your password'}
              autoComplete={register ? 'new-password' : 'current-password'}
              value={values.password} onChange={event => setValues({ ...values, password: event.target.value })}/>
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(visible => !visible)}>
              {showPassword ? <EyeOff size={19} aria-hidden="true"/> : <Eye size={19} aria-hidden="true"/>}
            </button>
          </div>
        </div>
        {errorMessage && <p className="auth-error">{errorMessage}</p>}
        <button className="auth-submit" type="submit" disabled={busy} aria-busy={busy}>
          {busy && <Spinner/>}{register ? (busy ? 'Creating account…' : 'Create account') : (busy ? 'Signing in…' : 'Sign in')}
          <ArrowRight size={18} aria-hidden="true"/>
        </button>
        <button className="switch" type="button" disabled={busy} onClick={() => {
          setRegister(!register);
          setShowPassword(false);
          setErrorMessage('');
        }}>
          {register ? 'Have an account?' : 'New here?'} <strong>{register ? 'Sign in' : 'Create an account'}</strong>
        </button>
      </form>
    </div>
  </main>;
}
const FIREWORK_BURSTS = [
  { x: '15%', y: '20%', delay: '0s', color: '#e99d98' },
  { x: '82%', y: '16%', delay: '.18s', color: '#f2c14e' },
  { x: '24%', y: '68%', delay: '.32s', color: '#6fae7f' },
  { x: '78%', y: '64%', delay: '.46s', color: '#c8553d' },
  { x: '50%', y: '42%', delay: '.1s', color: '#f6d77a' },
  { x: '8%', y: '48%', delay: '.6s', color: '#d98c7f' },
  { x: '92%', y: '42%', delay: '.68s', color: '#8fbf9b' },
];
function Fireworks() {
  return <div className="order-fireworks" aria-hidden="true">
    {FIREWORK_BURSTS.map((burst, index) => <span className="firework" key={index} style={{ '--x': burst.x, '--y': burst.y, '--d': burst.delay, '--c': burst.color }}>
      {Array.from({ length: 12 }, (_, particle) => <i key={particle} style={{ '--a': `${particle * 30}deg` }}/>)}
    </span>)}
  </div>;
}
function Confirmation() {
  const { name: storeName } = useStoreSite();
  const { id } = useParams();
  const location = useLocation();
  const { user, sessionReady, sessionError, retryStore } = useStore();
  const [animate] = useState(() => {
    try {
      if (globalThis.sessionStorage.getItem('ss:order-anim') === id) {
        globalThis.sessionStorage.removeItem('ss:order-anim');
        return true;
      }
    } catch { /* storage can be blocked */ }
    return false;
  });
  const [phase, setPhase] = useState(animate ? 'placing' : 'page');
  const [celebrate, setCelebrate] = useState(animate);
  const [savedOrder] = useState(() => {
    if (location.state?.orderNumber) return location.state;
    try {
      const saved = JSON.parse(globalThis.sessionStorage.getItem('ss:last-order') || 'null');
      if (saved?._id === id) return saved;
    } catch { /* storage can be blocked */ }
    return null;
  });
  const query = useQuery({ queryKey: ['order', id], queryFn: () => request(`/orders/${id}`), enabled: Boolean(user) && !savedOrder, retry: false });
  const order = savedOrder || query.data?.order || null;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!animate) return undefined;
    const timer = globalThis.setTimeout(() => setPhase('page'), 1900);
    return () => globalThis.clearTimeout(timer);
  }, [animate]);
  useEffect(() => {
    if (!celebrate) return undefined;
    const timer = globalThis.setTimeout(() => setCelebrate(false), 2900);
    return () => globalThis.clearTimeout(timer);
  }, [celebrate]);

  if (phase === 'placing') return <main className="section confirmation confirmation-stage">
    {celebrate && <Fireworks/>}
    <div className="order-placed-anim" role="status" aria-live="polite">
      <span className="order-placed-ring" aria-hidden="true"><Check size={44}/></span>
      <p className="eyebrow">ORDER PLACED</p>
      <h2>{order?.orderNumber || 'Thank you'}</h2>
      <p>Opening your order confirmation…</p>
    </div>
  </main>;

  if (!order) return <main className="section confirmation">
    <div className="confirmation-topbar">
      <Link className="confirmation-home" to="/"><House size={16} aria-hidden="true"/> Back to home</Link>
    </div>
    {!sessionReady || query.isLoading ? <Skeleton label="Loading your order"/> : sessionError || query.isError ?
      <Retry onRetry={sessionError ? retryStore : query.refetch}>Retry loading order</Retry> : <>
      <p className="eyebrow">ORDER PLACED</p>
      <h1>Thank you for bringing flavour home.</h1>
      <p>Your COD order is in. To see it again, track it with your order number and checkout email.</p>
      <Link className="button saffron" to="/orders">Track your order</Link>
    </>}
  </main>;

  const address = order.deliveryAddress || {};
  const addressLines = [address.recipient, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean);
  return <main className="section confirmation">
    {celebrate && <Fireworks/>}
    <div className="confirmation-reveal">
      <div className="confirmation-topbar">
        <Link className="confirmation-home" to="/"><House size={16} aria-hidden="true"/> Back to home</Link>
        <span className="confirmation-topbar-note">Order {order.orderNumber}</span>
      </div>
      <header className="confirmation-hero">
        <span className="confirmation-seal" aria-hidden="true"><Check size={34}/></span>
        <p className="eyebrow">ORDER PLACED</p>
        <h1>Thank you for bringing flavour home.</h1>
        <p className="confirmation-lead">Your COD order is in. We’ll update delivery details as our store team ships it.</p>
        <div className="confirmation-code">
          <small>Order number</small>
          <b>{order.orderNumber}</b>
        </div>
        <div className="confirmation-meta">
          <span><CalendarDays size={15} aria-hidden="true"/> Placed {orderDate(order.createdAt)}</span>
          <OrderStatus status={order.status}/>
          <span><Package size={15} aria-hidden="true"/> Cash on delivery</span>
        </div>
      </header>
      {!user && <div className="confirmation-guest">
        <ShieldCheck size={18} aria-hidden="true"/>
        <p>Guest order: keep your order number and the email you used at checkout. You need both to track this order later.</p>
      </div>}
      {order.items?.length > 0 && <section className="confirmation-card" aria-label="Order items">
        <h2>Your items</h2>
        <ul className="confirmation-items">
          {order.items.map((item, index) => <li className="confirmation-item" key={item._id || item.variantId || index}>
            <span className="confirmation-item-image"><ProductPhoto src={item.image} alt=""/></span>
            <span className="confirmation-item-copy">
              <b>{item.name}</b>
              <small>{item.variant && `${item.variant} · `}Qty {item.quantity} × {money(item.unitPrice)}</small>
            </span>
            <span><b>{money(item.lineTotal)}</b></span>
          </li>)}
        </ul>
        <div className="confirmation-totals">
          <span>Subtotal</span><b>{money(order.subtotal)}</b>
          {order.discount > 0 && <><span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span><b>−{money(order.discount)}</b></>}
          <span>Shipping</span><b>{order.shipping > 0 ? money(order.shipping) : 'Free'}</b>
          <span className="confirmation-grand">Order total</span><b className="confirmation-grand">{money(order.total)}</b>
        </div>
      </section>}
      <section className="confirmation-card confirmation-info" aria-label="Delivery details">
        <div>
          <h2>Delivery address</h2>
          <p className="confirmation-address">{addressLines.length ? addressLines.map((line, index) => <span key={`${line}-${index}`}>{line}</span>) : <span>No delivery address saved.</span>}</p>
        </div>
        <div>
          <h2>Payment</h2>
          <p className="confirmation-address"><span>{order.paymentMethod === 'COD' ? 'Cash on delivery' : order.paymentMethod}</span><span>{statusText(order.paymentStatus || 'PENDING')}</span></p>
        </div>
      </section>
      <div className="confirmation-actions">
        <button type="button" className="button saffron" onClick={() => printInvoice(order, storeName)}><Printer size={17} aria-hidden="true"/> Print invoice</button>
        <Link className="button button-outline" to={user ? '/orders' : `/orders?order=${encodeURIComponent(order.orderNumber)}`}>{user ? 'View my orders' : 'Track this order'} <ArrowRight size={17} aria-hidden="true"/></Link>
        <Link className="order-link" to="/shop">Continue shopping</Link>
      </div>
    </div>
  </main>;
}
const deliveryStages = [
  { label: 'Placed', statuses: ['PLACED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Shipped', statuses: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Out for delivery', statuses: ['OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
  { label: 'Delivered', statuses: ['DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] },
];

const orderDate = value => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const statusText = status => status.replaceAll('_', ' ').toLowerCase().replace(/^./, char => char.toUpperCase());
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
function printInvoice(order, storeName) {
  const address = order.deliveryAddress || {};
  const customer = order.customerSnapshot || {};
  const addressLines = [address.recipient, address.phone, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean);
  const rows = (order.items || []).map(item => '<tr><td><b>' + escapeHtml(item.name) + '</b>' + (item.variant || item.sku ? '<small>' + escapeHtml([item.variant, item.sku && 'SKU ' + item.sku].filter(Boolean).join(' · ')) + '</small>' : '') + '</td><td class="num">' + escapeHtml(item.quantity) + '</td><td class="num">' + escapeHtml(money(item.unitPrice)) + '</td><td class="num"><b>' + escapeHtml(money(item.lineTotal)) + '</b></td></tr>').join('');
  const placed = order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Invoice ${escapeHtml(order.orderNumber)}</title><style>
    *{box-sizing:border-box}body{margin:0;padding:24px;font-family:Arial,sans-serif;color:#2e2722;background:#fff}
    .receipt{max-width:680px;margin:0 auto}
    header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:2px solid #762021;padding-bottom:12px}
    h1{margin:0;font-size:24px;letter-spacing:.04em}h1 small{display:block;font-family:Arial,sans-serif;font-size:10px;letter-spacing:.22em;color:#762021;margin-top:4px}
    .meta{text-align:right;font-family:Arial,sans-serif;font-size:12px;color:#5c5049;line-height:1.6}
    .meta b{color:#2e2722;font-size:14px}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
    .box{border:1px solid #e3d6c8;border-radius:8px;padding:10px 12px;font-family:Arial,sans-serif;font-size:12px;line-height:1.6}
    .box h2{margin:0 0 4px;font-family:Arial,sans-serif;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#762021}
    .box p{margin:0}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-family:Arial,sans-serif;font-size:12px}
    th{text-align:left;padding:8px 6px;border-bottom:1.5px solid #762021;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#762021}
    td{padding:8px 6px;border-bottom:1px solid #eee3d7;vertical-align:top}
    td small{display:block;margin-top:2px;color:#76675c;font-size:10px}
    .num{text-align:right;white-space:nowrap}
    .totals{margin-left:auto;margin-top:10px;width:260px;font-family:Arial,sans-serif;font-size:12px}
    .totals div{display:flex;justify-content:space-between;padding:4px 0}
    .totals .grand{border-top:1.5px solid #762021;margin-top:4px;padding-top:8px;font-size:14px;font-weight:700}
    footer{margin-top:22px;border-top:1px dashed #d9cbb8;padding-top:10px;font-family:Arial,sans-serif;font-size:10px;color:#76675c;text-align:center;line-height:1.6}
    @media print{body{padding:0}.receipt{max-width:none}}
  </style></head><body><div class="receipt">
    <header><h1>${escapeHtml(storeName)}<small>ORDER INVOICE</small></h1>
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
    <footer>${escapeHtml(storeName)} · Small-batch spice essentials for a more delicious everyday.<br>This is a computer-generated invoice.</footer>
  </div></body></html>`;
  const win = window.open('', '_blank', 'width=760,height=920');
  if (!win) { notify('error', 'Allow pop-ups in your browser to print the invoice.'); return; }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  globalThis.setTimeout(() => win.print(), 300);
}

function OrderStatus({ status }) {
  return <span className="order-status" data-status={status}>{statusText(status)}</span>;
}

function TrackingDetails({ order, guest = false }) {
  const { name: storeName } = useStoreSite();
  const timeline = [...(order.timeline || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
  const shipment = order.shipment || {};
  const observedStatuses = [order.status, ...timeline.map(entry => entry.status)];
  const reached = deliveryStages.map(stage => stage.statuses.some(status => observedStatuses.includes(status)));
  const lastReached = reached.lastIndexOf(true);
  const halted = ['CANCELLED', 'RETURN_REQUESTED', 'RETURNED'].includes(order.status);
  return <div className="tracking-details">
    {guest && <div className="order-meta tracking-meta">
      <div><b>{order.orderNumber}</b><p>Placed {orderDate(order.createdAt)}</p></div>
      <OrderStatus status={order.status}/>
      {order.items?.length > 0 && <button type="button" className="order-invoice" onClick={() => printInvoice(order, storeName)}><Printer size={15} aria-hidden="true"/>Print invoice</button>}
    </div>}
    {guest && order.items?.length > 0 && <>
      <h3>Items</h3>
      <ul className="tracking-items">
        {order.items.map((item, index) => <li key={item.variantId || index}>
          <span className="order-image"><ProductPhoto src={item.image} alt=""/></span>
          <span className="tracking-item-copy"><b>{item.name}</b><small>{item.variant && `${item.variant} · `}Qty {item.quantity} · {money(item.lineTotal)}</small></span>
        </li>)}
      </ul>
      <p className="tracking-total">Order total <strong>{money(order.total)}</strong></p>
    </>}
    <h3>Delivery progress</h3>
    <ol className="tracking-progress" aria-label="Delivery progress">
      {deliveryStages.map((stage, index) => {
        const state = reached[index] ? (index === lastReached && !halted ? 'current' : 'complete') : 'upcoming';
        const event = timeline.find(entry => stage.statuses[0] === entry.status);
        return <li key={stage.label} className={`tracking-step ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
          <span className="tracking-dot" aria-hidden="true">{state === 'complete' && <Check size={14}/>}</span>
          <b>{stage.label}</b>
          <span>{state === 'upcoming' ? (halted ? '—' : 'Upcoming') : event?.at ? orderDate(event.at) : 'Reached'}</span>
        </li>;
      })}
    </ol>
    {shipment.awb && <div className="shipment-details">
      <b>Shipment details</b>
      <span>{shipment.courier || 'Courier'} · {shipment.awb}</span>
      {shipment.estimatedDelivery && <span>Estimated delivery: {orderDate(shipment.estimatedDelivery)}</span>}
      {shipment.notes && <span>{shipment.notes}</span>}
      {shipment.trackingUrl && <a className="order-link" href={shipment.trackingUrl} target="_blank" rel="noreferrer">
        Open courier tracking <ArrowRight size={16} aria-hidden="true"/>
      </a>}
    </div>}
    <h3>Order updates</h3>
    <ol className="tracking-timeline">
      {timeline.length ? timeline.map((entry, index) => <li key={`${entry.status}-${entry.at}-${index}`}>
        <b>{statusText(entry.status)}</b>
        <time dateTime={entry.at}>{new Date(entry.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time>
        {entry.note && <p>{entry.note}</p>}
      </li>) : <li><b>{statusText(order.status)}</b><p>Your order is being updated by the store.</p></li>}
    </ol>
  </div>;
}

function OrderCard({ order, expanded, toggle }) {
  const { name: storeName } = useStoreSite();
  const items = order.items || [];
  const visibleItems = expanded ? items : items.slice(0, 3);
  const remaining = items.length - visibleItems.length;
  const trackingId = `tracking-${order._id}`;
  const trackingRef = useRef(null);
  useEffect(() => {
    if (expanded) trackingRef.current.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [expanded]);
  return <article className="order-card">
    <div className="order-meta" onClick={toggle}>
      <div><h2>{order.orderNumber}</h2><p>Placed {orderDate(order.createdAt)}</p></div>
      <OrderStatus status={order.status}/>
      <button type="button" className="order-link" aria-expanded={expanded} aria-controls={trackingId}>
        {expanded ? 'Hide tracking' : 'View tracking'} <ChevronRight size={16} aria-hidden="true"/>
      </button>
    </div>
    {items.length > 0 && <ul>
      {visibleItems.map((item, index) => <li key={item.variantId || index}>
        <button type="button" className="order-product" aria-expanded={expanded} aria-controls={trackingId} onClick={toggle}>
          <span className="order-image"><ProductPhoto src={item.image} alt=""/></span>
          <span className="order-item-copy">
            <b>{item.name}</b>
            <span>{item.variant && `${item.variant} · `}Qty {item.quantity}
              {remaining > 0 && index === visibleItems.length - 1 && <span className="order-more">+{remaining} more</span>}
            </span>
          </span>
          <span className="sr-only">{expanded ? 'Hide tracking' : 'View tracking'}</span>
          <ChevronRight size={15} aria-hidden="true"/>
        </button>
      </li>)}
    </ul>}
    <div className="order-actions">
      <span className="order-total">Total <strong>{money(order.total)}</strong></span>
      <button type="button" className="order-invoice" onClick={() => printInvoice(order, storeName)}><Printer size={15} aria-hidden="true"/>Print invoice</button>
    </div>
    <div hidden={!expanded} id={trackingId} ref={trackingRef}>{expanded && <TrackingDetails order={order}/>}</div>
  </article>;
}

function OrderHistory({ user }) {
  const { data, isError, isLoading, refetch } = useQuery({ queryKey: ['orders', user.id], queryFn: () => request('/orders') });
  const [selected, setSelected] = useState(null);
  return <section className="order-history">
    <h1>Your orders</h1>
    {isLoading && <Skeleton label="Loading orders"/>}
    {isError && <button className="order-link" onClick={() => refetch()}>Retry loading orders</button>}
    {data?.items.map(order => <OrderCard key={order._id} order={order} expanded={selected === order._id}
      toggle={() => setSelected(selected === order._id ? null : order._id)}/>)}
    {data && !data.items.length && <div className="orders-empty">
      <ShoppingBag size={32} aria-hidden="true"/>
      <h2>No orders yet</h2>
      <p>Orders placed with this account will appear here.</p>
      <Link className="button saffron" to="/shop">Shop spices <ArrowRight size={16} aria-hidden="true"/></Link>
    </div>}
  </section>;
}

function GuestTracking({ signedIn }) {
  const once = useSingleFlight();
  const [searchParams] = useSearchParams();
  const resultRef = useRef(null);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const heading = signedIn ? <h2>Track a guest order</h2> : <h1>Track your order</h1>;
  useEffect(() => {
    if (order) {
      resultRef.current.focus({ preventScroll: true });
      resultRef.current.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [order]);
  const track = async event => {
    event.preventDefault();
    if (lookingUp) return;
    const body = Object.fromEntries(new window.FormData(event.currentTarget));
    setLookingUp(true);
    setError('');
    setOrder(null);
    try {
      const result = await request('/orders/track', { method: 'POST', body });
      setOrder(result.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLookingUp(false);
    }
  };
  return <section className="guest-tracking">
    <div className="tracking-lookup">
      <div className="tracking-intro">
        <span className="tracking-icon"><Package aria-hidden="true"/></span>
        {heading}
        <p>Enter your order number and the email you used at checkout to see delivery updates.</p>
      </div>
      <form onSubmit={once(track)}>
        <label>Order number<input name="orderNumber" required minLength={4} maxLength={40}
          defaultValue={searchParams.get('order') || ''} placeholder="SS-2026-ABC123" autoCapitalize="characters" spellCheck={false}/></label>
        <label>Email used at checkout<input name="email" required type="email" maxLength={254} autoComplete="email" placeholder="you@example.com"/></label>
        {error && <p role="alert">{error}</p>}
        <button className="button saffron" disabled={lookingUp} aria-busy={lookingUp}>
          {lookingUp ? 'Finding order…' : 'Track order'} {lookingUp ? <Spinner/> : <ArrowRight size={17} aria-hidden="true"/>}
        </button>
        {!signedIn && <p className="tracking-login"><Link className="order-link" to="/login" state={{ returnTo: '/orders' }}>Sign in</Link> to see all your orders</p>}
      </form>
    </div>
    {order && <div ref={resultRef} tabIndex={-1} className="tracking-result" role="region" aria-label={`Tracking for ${order.orderNumber}`}>
      <TrackingDetails order={order} guest/>
    </div>}
  </section>;
}

function Orders() {
  const { user, sessionReady, sessionError, retryStore } = useStore();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  return <main className="orders-page">
    <div className="detail-links">
      <Link className="detail-home" to="/"><House size={17} aria-hidden="true"/>Home</Link>
    </div>
    {!sessionReady ? <Skeleton label="Loading orders"/> : sessionError ? <Retry onRetry={retryStore}>Retry account</Retry> :
      <div key={user?.id || 'guest'} className={user ? 'orders-layout' : 'orders-guest'}>
        {user && <OrderHistory user={user}/>}
        <GuestTracking signedIn={Boolean(user)}/>
      </div>}
  </main>;
}
function Quality() { const [tab, setTab] = useState(new URLSearchParams(location.search).get('tab') || 'reports'); const { data, isPending, isError, refetch } = useQuery({ queryKey: ['quality', tab], queryFn: () => request(`/quality/${tab}`).catch(error => { if (error.code === 'NOT_AVAILABLE') return { items: [] }; throw error; }) }); return <main className="section"><p className="eyebrow">QUALITY DOCUMENTS</p><h1>Proof, when available.</h1><div className="tabs"><button className={tab==='reports'?'active':''} onClick={()=>setTab('reports')}>Lab reports</button><button className={tab==='certificates'?'active':''} onClick={()=>setTab('certificates')}>Certificates</button></div>{isPending ? <Skeleton label="Loading documents"/> : isError ? <button onClick={() => refetch()}>Retry loading documents</button> : data && !data.items.length ? <p className="empty">This section is not currently published.</p> : <div className="docs">{data?.items.map(x => <article key={x._id}><ShieldCheck/><h3>{x.title}</h3><p>{x.laboratoryName || x.issuingAuthority}</p>{x.documentUrl && <a target="_blank" rel="noreferrer" href={x.documentUrl}>Preview document</a>}</article>)}</div>}</main> }
function StoreFooter() {
  const { name } = useStoreSite();
  return <footer className="store-footer">
    <div className="footer-inner">
      <div className="footer-main">
        <div className="footer-intro">
          <a className="brand" href="/#top" aria-label={`${name} home`}><StoreBrand/></a>
          <p>Small-batch spices for everyday cooking.</p>
        </div>
        <div className="footer-actions">
          <Link to="/shop"><ShoppingBag size={17} aria-hidden="true"/>Shop spices</Link>
          <Link to="/orders"><Package size={17} aria-hidden="true"/>Track your order</Link>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <div>
            <h2>Explore</h2>
            <a href="/#collections"><StoreIcon size={17} aria-hidden="true"/>Collections</a>
            <a href="/#story"><BookOpen size={17} aria-hidden="true"/>Our story</a>
          </div>
          <div>
            <h2>Support</h2>
            <a href="/#faq"><CircleHelp size={17} aria-hidden="true"/>FAQs</a>
            <a href="/#contact"><Mail size={17} aria-hidden="true"/>Contact us</a>
          </div>
        </nav>
      </div>
      <div className="footer-base">
        <small>© {new Date().getFullYear()} {name}</small>
        <a className="footer-top" href="#top">Back to top <ArrowUp size={16} aria-hidden="true"/></a>
      </div>
    </div>
  </footer>;
}

function StoreLayout() {
  return <>
    <Header/>
    <Outlet/>
    <StoreFooter/>
  </>;
}

function App() {
  return <StoreProvider><Routes>
    <Route path="/login" element={<Login/>}/>
    <Route path="/register" element={<Login createAccount/>}/>
    <Route element={<StoreLayout/>}>
      <Route path="/" element={<StorefrontHome/>}/>
      <Route path="/shop" element={<Shop/>}/>
      <Route path="/shop/:slug" element={<Detail/>}/>
      <Route path="/product/:slug" element={<Detail/>}/>
      <Route path="/track-order" element={<Orders/>}/>
      <Route path="/account" element={<Orders/>}/>
      <Route path="/addresses" element={<Addresses/>}/>
      <Route path="/cart" element={<Cart/>}/>
      <Route path="/checkout" element={<Checkout/>}/>
      <Route path="/confirmation/:id" element={<Confirmation/>}/>
      <Route path="/orders" element={<Orders/>}/>
      <Route path="/quality" element={<Quality/>}/>
    </Route>
  </Routes></StoreProvider>;
}
export default App;
