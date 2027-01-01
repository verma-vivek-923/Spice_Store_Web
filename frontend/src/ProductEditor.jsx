import { useState } from 'react';
import { ArrowLeft, ArrowUp, ImagePlus, IndianRupee, Info, Layers, Package, Plus, Trash2, Upload } from 'lucide-react';
import { LoadingImage, useSingleFlight, Spinner } from './Loading.jsx';
import { uploadFile, mediaUrl, request } from './api.js';

const rupees = n => (Number(n || 0) / 100).toString();
const paise = n => Math.round(Number(n || 0) * 100);
const newVariant = () => ({ weightGrams: '', stock: '0', mrp: '', sellingPrice: '', priceOverride: false });

export default function ProductEditor({ product, categories, onBack, onSaved }) {
  const once = useSingleFlight();
  const [savedId, setSavedId] = useState(product?._id || null);
  const [form, setForm] = useState(() => ({
    name: product?.name || '', category: product?.category?._id || product?.category || '',
    shortDescription: product?.shortDescription || '', images: product?.images || [],
    ingredients: (product?.ingredients || []).join(', '), origin: product?.origin || '', storage: product?.storage || '', shelfLife: product?.shelfLife || '', packaging: product?.packaging || '', disclosures: product?.disclosures || '',
    pricingMode: product?.pricingMode || 'HYBRID', mrpPerKg: rupees(product?.basePricing?.mrpPerKgMinor), sellingPerKg: rupees(product?.basePricing?.sellingPricePerKgMinor),
    featured: !!product?.featured, bestseller: !!product?.bestseller, newArrival: !!product?.newArrival,
    variants: product?.variants?.filter(v => v.active).map(v => ({ ...v, stock: String(v.onHand), mrp: rupees(v.mrp), sellingPrice: rupees(v.sellingPrice) })) || [],
  }));
  const [error, setError] = useState('');
  const [operation, setOperation] = useState('');
  const busy = Boolean(operation);
  const [progress, setProgress] = useState(null);
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const changeVariant = (index, changes) => update('variants', form.variants.map((item, i) => i === index ? { ...item, ...changes } : item));
  const auto = variant => form.pricingMode === 'AUTO' || (form.pricingMode === 'HYBRID' && !variant.priceOverride);
  const calculated = (rate, weight) => Math.round(paise(rate) * Number(weight || 0) / 1000);
  const prices = variant => auto(variant) ? { mrp: calculated(form.mrpPerKg, variant.weightGrams), sellingPrice: calculated(form.sellingPerKg, variant.weightGrams) } : { mrp: paise(variant.mrp), sellingPrice: paise(variant.sellingPrice) };
  const adjustStock = async (variant, index) => {
    if (busy || progress !== null) return;
    const entry = window.prompt('Enter the packet stock adjustment (for example, 5 or -2):');
    if (entry === null) return;
    const delta = Number(entry);
    if (!Number.isInteger(delta) || !delta) return setError('Enter a nonzero whole-number stock adjustment.');
    setOperation(variant._id);
    try { const response = await request(`/admin/products/${savedId}/inventory`, { method: 'POST', body: { variantId: variant._id, delta, reason: 'Stock adjustment from product editor' } }); const updated = response.item.variants.find(item => item._id === variant._id); changeVariant(index, { stock: String(updated.onHand), reserved: updated.reserved, allocated: updated.allocated }); setError(''); } catch (err) { setError(err.message); } finally { setOperation(''); }
  };
  const packets = form.variants.reduce((sum, item) => sum + Number(item.stock || 0), 0);
  const grams = form.variants.reduce((sum, item) => sum + Number(item.stock || 0) * Number(item.weightGrams || 0), 0);
  const upload = async files => {
    if (progress !== null || busy) return;
    const chosen = [...files]; if (!chosen.length) return;
    setError(''); setProgress(0);
    try {
      for (let i = 0; i < chosen.length; i++) {
        const file = chosen[i];
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error(`${file.name}: choose a JPEG, PNG or WebP under 5 MB.`);
        const image = await uploadFile('/admin/product-images', file, fraction => {
          setProgress(Math.floor((i + fraction) / chosen.length * 100));
        });
        setForm(current => ({ ...current, images: [...current.images, { url: mediaUrl(image.url), alt: current.name || 'Product image' }] }));
      }
    } catch (err) { setError(err.message); } finally { setProgress(null); }
  };
  const save = async publish => {
    if (busy) return;
    setError('');
    if (progress !== null) return setError('Wait for image uploads to finish.');
    if (!form.name.trim() || !form.category || !form.shortDescription.trim()) return setError('Enter a product name, category and description.');
    if (!form.variants.length) return setError('Add at least one packet variant.');
    const weights = form.variants.map(v => Number(v.weightGrams));
    if (weights.some(w => !Number.isInteger(w) || w <= 0) || new Set(weights).size !== weights.length) return setError('Packet weights must be unique positive whole numbers.');
    if (form.variants.some(v => !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0 || prices(v).sellingPrice > prices(v).mrp)) return setError('Check packet stock and prices. Selling price cannot exceed MRP.');
    setOperation(publish ? 'publish' : 'save');
    try {
      const body = { name: form.name, category: form.category, shortDescription: form.shortDescription, images: form.images, ingredients: form.ingredients.split(',').map(x => x.trim()).filter(Boolean), origin: form.origin, storage: form.storage, shelfLife: form.shelfLife, packaging: form.packaging, disclosures: form.disclosures, featured: form.featured, bestseller: form.bestseller, newArrival: form.newArrival, pricingMode: form.pricingMode, basePricing: { mrpPerKgMinor: paise(form.mrpPerKg), sellingPricePerKgMinor: paise(form.sellingPerKg) }, variants: form.variants.map(v => ({ _id: v._id, weightGrams: Number(v.weightGrams), label: `${v.weightGrams} g`, onHand: Number(v.stock), active: true, priceOverride: !!v.priceOverride, ...prices(v) })) };
      const response = await request(savedId ? `/admin/products/${savedId}/editor` : '/admin/products/editor', { method: savedId ? 'PATCH' : 'POST', body });
      setSavedId(response.item._id);
      setForm(current => ({ ...current, variants: response.item.variants.filter(v => v.active).map(v => ({ ...v, stock: String(v.onHand), mrp: rupees(v.mrp), sellingPrice: rupees(v.sellingPrice) })) }));
      if (publish) await request(`/admin/products/${response.item._id}/publication`, { method: 'PATCH', body: { status: 'PUBLISHED' } });
      onSaved(publish ? 'Product published.' : 'Product saved.');
    } catch (err) { setError(err.message); } finally { setOperation(''); }
  };
  return <div className="product-editor">
    <header className="editor-header">
      <div className="editor-header-main">
        <button type="button" className="editor-back" disabled={busy || progress !== null} onClick={onBack}><ArrowLeft size={16} aria-hidden="true"/> Back to products</button>
        <p className="editor-eyebrow"><Package size={13} aria-hidden="true"/>PRODUCTS / {product ? 'EDIT PRODUCT' : 'ADD PRODUCT'}</p>
        <h1>{product ? 'Edit product' : 'Add product'}</h1>
      </div>
      <div className="editor-actions">
        <button type="button" className="secondary" disabled={busy || progress !== null} aria-busy={operation === 'save'} onClick={once(() => save(false))}>{operation === 'save' ? <><Spinner/>Saving…</> : product?.status === 'PUBLISHED' ? 'Save changes' : 'Save draft'}</button>
        <button type="button" className="primary" disabled={busy || progress !== null} aria-busy={operation === 'publish'} onClick={once(() => save(true))}>{operation === 'publish' ? <><Spinner/>Publishing…</> : <><Upload size={16} aria-hidden="true"/>Publish product</>}</button>
      </div>
    </header>
    {error && <p className="editor-error" role="alert">{error}</p>}
    <div className="editor-top">
      <section className="editor-card">
        <header className="editor-card-head">
          <span className="editor-card-icon"><Info size={18} aria-hidden="true"/></span>
          <div><h2>Product information</h2><p>Name, category and short description shown on the product page.</p></div>
        </header>
        <label>Product name<input value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Turmeric powder" /></label>
        <label>Category<select value={form.category} onChange={e => update('category', e.target.value)}><option value="">Select a category</option>{categories.filter(c => c.status === 'PUBLISHED').map(c => <option value={c._id} key={c._id}>{c.name}</option>)}</select></label>
        <label>Description<textarea rows="3" value={form.shortDescription} onChange={e => update('shortDescription', e.target.value)} /></label>
      </section>
      <section className="editor-card">
        <header className="editor-card-head">
          <span className="editor-card-icon"><ImagePlus size={18} aria-hidden="true"/></span>
          <div><h2>Product media</h2><p>The first image is the main product photo.</p></div>
        </header>
        {form.images.length ? <>
          <LoadingImage className="editor-main-image" src={form.images[0].url} alt={form.images[0].alt || form.name}/>
          <div className="editor-images">{form.images.map((img, i) => <div className="editor-image-item" key={`${img.url}-${i}`}>
            <LoadingImage src={img.url} alt={img.alt || `Product image ${i + 1}`}/>
            <div className="editor-image-info">
              <b>Image {i + 1}</b>
              {i === 0 ? <span className="editor-image-primary">Primary image</span> : <span className="editor-image-secondary">Gallery image</span>}
            </div>
            <div className="editor-image-actions">
              <button type="button" className="editor-image-up" disabled={i === 0} aria-label="Move image up" title="Move up" onClick={() => { const next = [...form.images]; [next[i-1], next[i]] = [next[i], next[i-1]]; update('images', next); }}><ArrowUp size={15} aria-hidden="true"/></button>
              <button type="button" className="editor-image-remove" onClick={() => update('images', form.images.filter((_, n) => n !== i))}>Remove</button>
            </div>
          </div>)}</div>
        </> : <p className="editor-placeholder"><ImagePlus size={26} aria-hidden="true"/><span>No product images added.</span></p>}
        <label className="editor-upload">
          <Upload size={18} aria-hidden="true"/>
          <span>Upload images</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || progress !== null} onChange={e => { once(upload)(e.target.files); e.target.value = ''; }}/>
        </label>
        {progress !== null && <p className="editor-upload-progress" role="status"><Spinner/> {progress === 100 ? 'Processing images…' : `Uploading ${progress}%`} <progress aria-label="Product images" max={100} value={progress}/></p>}
        <p className="editor-media-note">JPEG, PNG or WebP · up to 5 MB each</p>
      </section>
    </div>
    <section className="editor-card editor-pricing">
      <div className="editor-section-head">
        <div className="editor-card-head">
          <span className="editor-card-icon"><IndianRupee size={18} aria-hidden="true"/></span>
          <div><h2>Pricing &amp; variants</h2><p>Set prices and stock for each packet size. Automatic modes use the per-kilogram rates.</p></div>
        </div>
        <label>Pricing mode<select value={form.pricingMode} onChange={e => { const mode = e.target.value; if (mode !== 'MANUAL' && form.variants.length && !window.confirm('Changing to an automatic pricing mode will recalculate non-overridden packet prices from the per-kilogram rates. Continue?')) return; setForm(current => ({ ...current, pricingMode: mode, variants: current.variants.map(v => ({ ...v, mrp: rupees(prices(v).mrp), sellingPrice: rupees(prices(v).sellingPrice) })) })); }}><option value="HYBRID">Hybrid</option><option value="AUTO">Automatic</option><option value="MANUAL">Manual</option></select></label>
      </div>
      {form.pricingMode !== 'MANUAL' && <div className="editor-rates"><label>MRP per kg (₹)<input type="number" min="0" step="0.01" value={form.mrpPerKg} onChange={e => update('mrpPerKg', e.target.value)}/></label><label>Selling price per kg (₹)<input type="number" min="0" step="0.01" value={form.sellingPerKg} onChange={e => update('sellingPerKg', e.target.value)}/></label></div>}
      <div className="editor-variants">{form.variants.map((v, i) => <div className="editor-variant" key={v._id || i}>
        <label>Weight (g)<input type="number" min="1" step="1" list="packet-sizes" value={v.weightGrams} onChange={e => changeVariant(i, { weightGrams: e.target.value })}/></label>
        <label>Stock packets<input type="number" min="0" step="1" value={v.stock} disabled={!!v._id} onChange={e => changeVariant(i, { stock: e.target.value })}/>{v._id && <button type="button" className="editor-adjust-stock" disabled={busy || progress !== null} aria-busy={operation === v._id} onClick={once(() => adjustStock(v, i))}>{operation === v._id ? <><Spinner/>Updating…</> : 'Adjust stock'}</button>}</label>
        <label>MRP (₹)<input type="number" min="0" step="0.01" readOnly={auto(v)} value={auto(v) ? rupees(prices(v).mrp) : v.mrp} onChange={e => changeVariant(i, { mrp: e.target.value })}/></label>
        <label>Selling price (₹)<input type="number" min="0" step="0.01" readOnly={auto(v)} value={auto(v) ? rupees(prices(v).sellingPrice) : v.sellingPrice} onChange={e => changeVariant(i, { sellingPrice: e.target.value })}/></label>
        <label className="editor-override"><input type="checkbox" disabled={form.pricingMode !== 'HYBRID'} checked={!!v.priceOverride} onChange={e => changeVariant(i, { priceOverride: e.target.checked, ...(e.target.checked ? { mrp: rupees(prices(v).mrp), sellingPrice: rupees(prices(v).sellingPrice) } : {}) })}/> Override</label>
        <button type="button" className="editor-remove" aria-label="Remove variant" disabled={!!v._id} title={v._id ? 'Existing variants cannot be removed here' : 'Remove variant'} onClick={() => update('variants', form.variants.filter((_, n) => n !== i))}><Trash2 size={18}/></button>
      </div>)}</div>
      <datalist id="packet-sizes">{[50,100,200,250,500,1000].map(n => <option key={n} value={n}/>)}</datalist>
      <div className="editor-variant-footer"><button type="button" className="secondary" onClick={() => update('variants', [...form.variants, newVariant()])}><Plus size={16}/>Add variant</button><b>{packets} packets · {(grams / 1000).toLocaleString('en-IN')} kg</b></div>
    </section>
    <details className="editor-card editor-additional">
      <summary>
        <span className="editor-card-icon"><Layers size={18} aria-hidden="true"/></span>
        <span className="editor-additional-title"><b>Additional product information</b><small>Ingredients, origin, shelf life, storage and more.</small></span>
      </summary>
      <div>{[['ingredients','Ingredients (comma separated)'],['origin','Origin'],['shelfLife','Shelf life'],['storage','Storage instructions'],['packaging','Packaging information'],['disclosures','Product disclosures']].map(([key,label]) => <label key={key}>{label}<input value={form[key]} onChange={e => update(key, e.target.value)}/></label>)}</div>
    </details>
    <div className="editor-flags">{[['featured','Featured'],['bestseller','Bestseller'],['newArrival','New arrival']].map(([key,label]) => <label key={key}><input type="checkbox" checked={form[key]} onChange={e => update(key,e.target.checked)}/>{label}</label>)}</div>
  </div>;
}
