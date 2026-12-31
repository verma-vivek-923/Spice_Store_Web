import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Banknote, Check, House, MapPin, Package, Plus, ShoppingBag, TicketPercent } from 'lucide-react';
import { request } from './api.js';
import { notify } from './notifications.js';
import PhoneInput from './PhoneInput.jsx';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 });
const money = paise => rupees.format(paise / 100);

import { LoadingImage, useSingleFlight, AsyncButton, Skeleton, Spinner } from './Loading.jsx';

function OrderLine({ item }) {
  const { product, variant, quantity, lineTotal } = item;
  const [failed, setFailed] = useState(false);
  const src = variant.image || product.images?.[0]?.url;
  return <li className="checkout-item">
    <div className="checkout-photo">
      {src && !failed ? <LoadingImage src={src} alt={product.name} width="80" height="80" onError={() => setFailed(true)}/>
        : <Package aria-hidden="true"/>}
    </div>
    <div>
      <h3>{product.name}</h3>
      <p>{variant.label} <span>Qty {quantity}</span></p>
      <small>{money(variant.sellingPrice)} each</small>
    </div>
    <strong>{money(lineTotal)}</strong>
  </li>;
}

function AddressFields({ user }) {
  const [phone, setPhone] = useState('');
  return <div className="checkout-fields">
    <label>Full name<input name="recipient" required minLength={2} autoComplete="name" defaultValue={user?.name}/></label>
    <PhoneInput required value={phone} onChange={setPhone}/>
    <input name="phone" type="hidden" value={phone}/>
    {user ? <label>Label (optional)<input name="label" maxLength={60} placeholder="Home or work"/></label>
      : <label>Email address<input name="email" type="email" autoComplete="email" required/></label>}
    <label>PIN code<input name="postalCode" inputMode="numeric" autoComplete="postal-code" minLength={4} required/></label>
    <label className="field-wide">Street address<input name="line1" autoComplete="address-line1" placeholder="House number, street and area" required minLength={3}/></label>
    <label className="field-wide">Apartment or landmark (optional)<input name="line2" autoComplete="address-line2"/></label>
    <label>City<input name="city" autoComplete="address-level2" required minLength={2}/></label>
    <label>State<input name="state" autoComplete="address-level1" required minLength={2}/></label>
  </div>;
}

function Delivery({ user, addresses, selectedId, onSelect, editing, setEditing, busy, place }) {
  const once = useSingleFlight();
  const client = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saveOrOrder = async event => {
    event.preventDefault();
    if (saving || busy) return;
    if (user && !editing) return place({ addressId: selectedId });
    const { email, ...address } = Object.fromEntries(new window.FormData(event.currentTarget));
    if (address.phone.length < 8) return setError('Please enter a complete mobile number.');
    setError('');
    if (!user) return place({ email, address });
    setSaving(true);
    try {
      const { item } = await request('/addresses', { method: 'POST', body: address });
      client.setQueryData(['addresses', user.id], { items: [item, ...addresses] });
      onSelect(item._id);
      setEditing(false);
      notify('success', 'Address saved and selected.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return <section className="checkout-panel">
    <div className="checkout-heading">
      <h2><MapPin aria-hidden="true"/>Delivery address</h2>
      {user && !editing && <button type="button" className="checkout-link" disabled={busy}
        onClick={() => setEditing(true)}><Plus size={16} aria-hidden="true"/>Add address</button>}
    </div>
    <form id={editing ? 'save-address' : 'checkout-order'} onSubmit={once(saveOrOrder)}>
      <fieldset disabled={busy || saving}>
        <legend className="sr-only">Delivery address</legend>
        {user && !editing ? addresses.map(address =>
          <label className="checkout-address" key={address._id}>
            <input type="radio" name="delivery-address" required value={address._id}
              checked={selectedId === address._id} onChange={() => onSelect(address._id)}/>
            <span>
              <strong>{address.recipient}</strong>
              {address.label && <span className="address-tag">{address.label}</span>}
              {address.isDefault && <span className="address-tag">Default</span>}
              <span className="address-lines">{[address.line1, address.line2, address.city, address.state].filter(Boolean).join(', ')} {address.postalCode}</span>
              {address.phone}
            </span>
          </label>) : <AddressFields user={user}/>}
        {error && <p role="alert">{error}</p>}
        {editing && <div className="address-buttons">
          <button type="submit" className="button saffron" aria-busy={saving}>{saving && <Spinner/>}{saving ? 'Saving…' : 'Save and use address'}</button>
          {addresses.length > 0 && <button type="button" className="checkout-link" onClick={() => {
            setEditing(false);
            setError('');
          }}>Cancel</button>}
        </div>}
      </fieldset>
    </form>
  </section>;
}

function OrderReview({ cart, user, refresh }) {
  const once = useSingleFlight();
  const navigate = useNavigate();
  const [addressId, setAddressId] = useState('');
  const [adding, setAdding] = useState(false);
  const [coupon, setCoupon] = useState(null);
  const [code, setCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [pending, setPending] = useState('');
  const addressQuery = useQuery({
    queryKey: ['addresses', user?.id], queryFn: () => request('/addresses'), enabled: Boolean(user),
  });
  const addresses = addressQuery.data?.items ?? [];
  const selected = addresses.find(a => a._id === addressId) || addresses.find(a => a.isDefault) || addresses[0];
  const editing = Boolean(user && (adding || !addresses.length));
  const busy = Boolean(pending);
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const applied = coupon?.subtotal === cart.subtotal ? coupon : null;
  const shipping = applied?.shipping ?? cart.shipping;
  const total = cart.subtotal - (applied?.discount ?? 0) + shipping;
  const priced = Number.isFinite(total);

  async function applyCoupon(event) {
    event.preventDefault();
    if (busy) return;
    setCouponError('');
    setOrderError('');
    if (code.trim().length < 2) return setCouponError('Enter a valid coupon code.');
    setPending('coupon');
    try {
      const result = await request('/validate-coupon', { method: 'POST', body: { code: code.trim(), subtotal: cart.subtotal } });
      setCoupon({ ...result, subtotal: cart.subtotal });
      setCode('');
    } catch (error) {
      setCouponError(error.message);
    } finally {
      setPending('');
    }
  }

  async function place(delivery) {
    if (busy || editing || !priced) return;
    setPending('order');
    setOrderError('');
    try {
      const body = { ...delivery, paymentMethod: 'COD', couponCode: applied?.code, expectedTotal: total };
      const { order } = await request('/orders/checkout', { method: 'POST', body });
      try {
        globalThis.sessionStorage.setItem('ss:last-order', JSON.stringify(order));
        globalThis.sessionStorage.setItem('ss:order-anim', order._id);
      } catch { /* storage can be blocked */ }
      navigate(`/confirmation/${order._id}`, { state: order });
      await refresh();
      notify('success', 'Order placed.');
    } catch (error) {
      if (error.code === 'COUPON_INVALID' || error.code === 'TOTAL_CHANGED') {
        setCoupon(null);
        setCode(applied?.code || '');
        if (error.code === 'TOTAL_CHANGED') await refresh();
      }
      setOrderError(error.code === 'TIMEOUT'
        ? 'Confirmation timed out. Check your orders or email before placing another order.'
        : error.message);
    } finally {
      setPending('');
    }
  }

  return <div className="checkout-grid">
    <div className="checkout-main">
      <section className="checkout-panel">
        <div className="checkout-heading">
          <h2><ShoppingBag aria-hidden="true"/>Your bag <span className="checkout-count">{count}</span></h2>
          <Link to="/cart" className="checkout-link">Edit bag</Link>
        </div>
        <ul>{cart.items.map(item => <OrderLine item={item} key={item.variant._id}/>)}</ul>
      </section>
      {user && addressQuery.isLoading ? <Skeleton count={2} label="Loading saved addresses"/>
        : user && addressQuery.isError && !addressQuery.data
          ? <button className="checkout-link" onClick={() => addressQuery.refetch()}>Retry loading addresses</button>
          : <Delivery user={user} addresses={addresses} selectedId={selected?._id} onSelect={setAddressId}
            editing={editing} setEditing={setAdding} busy={busy} place={once(place)}/>}
    </div>
    <aside className="checkout-panel checkout-bill" aria-label="Order summary">
      <h2>Order summary</h2>
      <form className="checkout-coupon" onSubmit={once(applyCoupon)}>
        <label htmlFor={applied ? undefined : 'coupon'}><TicketPercent size={18} aria-hidden="true"/>Coupon code</label>
        {applied ? <div className="coupon-success">
          <span role="status"><Check size={17} aria-hidden="true"/>{applied.code} applied</span>
          <button type="button" className="checkout-link" disabled={busy} onClick={() => { setCoupon(null); setOrderError(''); }}>Remove</button>
        </div> : <div className="coupon-entry">
          <input id="coupon" autoComplete="off" value={code} placeholder="Enter code" disabled={busy}
            aria-invalid={!!couponError} aria-describedby={couponError ? 'coupon-error' : undefined}
            onChange={event => { setCode(event.target.value); setCouponError(''); }}/>
          <button className="button button-outline" disabled={busy} aria-busy={pending === 'coupon'}>{pending === 'coupon' && <Spinner/>}{pending === 'coupon' ? 'Checking…' : 'Apply'}</button>
        </div>}
        {couponError && <p id="coupon-error" role="alert">{couponError}</p>}
      </form>
      <dl className="checkout-costs" aria-live="polite">
        <div><dt>Subtotal ({count} {count === 1 ? 'item' : 'items'})</dt><dd>{money(cart.subtotal)}</dd></div>
        {applied && <div className="checkout-saving"><dt>Coupon discount</dt><dd>−{money(applied.discount)}</dd></div>}
        <div><dt>Delivery</dt><dd className={shipping === 0 ? 'checkout-saving' : ''}>{shipping === 0 ? 'Free' : priced ? money(shipping) : '—'}</dd></div>
        <div className="checkout-total"><dt>Order total</dt><dd>{priced ? money(total) : '—'}</dd></div>
      </dl>
      <p className="checkout-payment"><Banknote aria-hidden="true"/>Cash on delivery</p>
      {!priced && <AsyncButton className="checkout-link" onClick={refresh} progress="Checking delivery…">Retry loading delivery charges</AsyncButton>}
      {editing && <p className="checkout-help">Save your delivery address to place the order.</p>}
      {orderError && <p role="alert">{orderError}</p>}
      <button type="submit" form="checkout-order" className="button saffron checkout-submit" aria-busy={pending === 'order'} disabled={busy || editing || !priced || (user && !addressQuery.data)}>
        {pending === 'order' ? 'Placing order…' : 'Place order'} {pending === 'order' ? <Spinner/> : <ArrowRight size={18} aria-hidden="true"/>}
      </button>
    </aside>
  </div>;
}

export default function CheckoutPage({ user, cart, refresh, ready, adminWarning }) {
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  return <main className="checkout">
    <h1 className="sr-only">Checkout</h1>
    <div className="detail-links">
      <Link to="/" className="detail-home"><House size={17} aria-hidden="true"/>Home</Link>
    </div>
    {!ready ? <Skeleton label="Loading checkout" kind="panels" count={2}/>
      : user?.role === 'ADMIN' ? <p role="alert">{adminWarning}</p>
      : !cart.items.length ? <div className="empty"><p>Your bag is empty.</p><Link to="/shop" className="button saffron">Shop spices</Link></div>
      : <OrderReview key={user?.id || 'guest'} cart={cart} user={user} refresh={refresh}/>}
  </main>;
}
