import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, ChevronLeft, ChevronRight, FlaskConical, Leaf, Mail, MessageCircle, PackageCheck, Pause, Phone, Play, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { request } from './api.js';
import { homepageVisibility, publicLink } from './homepage.js';
import { sampleCatalogue, sampleContact, sampleDocuments, sampleReviews } from './homepage-previews.js';

const preview = import.meta.env.DEV;
const spiceImage = 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1280&q=85';
const wholeSpiceImage = 'https://images.unsplash.com/photo-1599909533730-0e0266c3d7b6?auto=format&fit=crop&w=960&q=80';
const card = 'min-w-0 rounded-xl border border-[color:var(--store-line)] bg-white/65 p-5';
const slides = [
  { label: 'The Spice & Stem pantry', title: 'Big flavour starts with the spice.', copy: 'Find aromatic whole spices, everyday ground essentials, and masala blends for the meals you love to cook.', image: spiceImage, alt: 'Bowls of colourful spices', action: 'Shop all spices', to: '/shop' },
  { label: 'A closer look', title: 'From whole spice to dinner.', copy: 'Watch how spices are selected, ground, and packed.', image: wholeSpiceImage, alt: 'An assortment of whole spices', action: 'Watch the process', anchor: '#process' },
];

const sampleClips = import.meta.env.DEV ? [
  { file: 'sorting', eyebrow: 'WHOLE SPICES', label: 'Selecting whole spices', description: 'A closer look at choosing whole spices for the pantry.' },
  { file: 'grinding', eyebrow: 'FRESHLY GROUND', label: 'Grinding spices in a mortar', description: 'See spices being ground for everyday cooking.' },
  { file: 'packing', eyebrow: 'PACKED WITH CARE', label: 'Packing ground turmeric', description: 'Watch turmeric being prepared for packing.' },
] : [];

const faqs = [
  ['Where should I start?', 'Start with the spices you use most. Browse the catalogue for ingredients, available pack sizes, and current prices.'],
  ['What is the difference between a ground spice and a masala?', 'A ground spice is a single ingredient. A masala is a blend. Check the ingredient list on each product page before choosing.'],
  ['How should I store my spices?', 'Store them in a cool, dry place away from direct sunlight and steam. Keep each pack sealed between uses.'],
  ['Where can I check delivery charges?', 'Your delivery charge is calculated at checkout. You can check the status of an order from your account.'],
];

function SectionHeading({ label, title, children }) {
  return <div className="section-head">
    <div className="min-w-0"><p className="eyebrow">{label}</p><h2>{title}</h2>{children}</div>
  </div>;
}

function PreviewBadge() {
  return <span className="inline-block rounded-full bg-[color:var(--parchment)] px-3 py-1 text-xs font-bold text-[color:var(--ink)]">Sample · Development only</span>;
}

function Hero({ featured, showQuality, showProcess }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = featured?.slug ? {
    label: featured.newArrival ? 'New to the pantry' : 'From the pantry',
    title: featured.name, copy: featured.shortDescription,
    image: featured.images?.[0]?.url || spiceImage,
    alt: featured.images?.[0]?.alt || 'An assortment of spices',
    action: 'View this spice', to: `/shop/${featured.slug}`,
  } : null;
  const entries = [
    ...(showProcess ? slides : slides.slice(0, 1)),
    ...(showQuality ? [{ label: 'Quality documents', title: 'Take a closer look.', copy: 'Find our laboratory reports and certificates when they’re available.', image: spiceImage, alt: 'A selection of ground spices', action: 'Explore quality documents', anchor: '#quality' }] : []),
    ...(last ? [last] : []),
  ];
  const selected = Math.min(index, entries.length - 1);
  const slide = entries[selected];
  useEffect(() => {
    if (entries.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setIndex(position => (position + 1) % entries.length), 4500);
    return () => window.clearInterval(timer);
  }, [entries.length, paused]);
  return <section className="hero" aria-label="Featured pantry picks">
    <div key={selected} className="hero-content">
      <p className="eyebrow" aria-live="polite">{slide.label} · {selected + 1}/{entries.length}</p>
      <h1>{slide.title}</h1>
      <p className="hero-copy">{slide.copy}</p>
      <div className="flex flex-wrap items-center gap-2">
        {slide.to ? <Link className="button button-glass hero-action-primary" to={slide.to}>{slide.action}</Link> : <a className="button button-glass hero-action-primary" href={slide.anchor}>{slide.action}</a>}
        <a className="button button-outline button-glass hero-action-secondary" href="#collections">Browse collections</a>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Featured slide controls">
        {entries.length > 1 && <button
          type="button"
          className="hero-play grid size-11 place-items-center rounded-full"
          aria-label="Show previous featured slide"
          onClick={() => setIndex(position => (position - 1 + entries.length) % entries.length)}
        ><ChevronLeft size={18} aria-hidden="true" /></button>}
        {entries.map((entry, position) => <button
          key={entry.label}
          type="button"
          className="hero-dot grid size-11 place-items-center rounded-full"
          aria-label={`Show featured slide ${position + 1}: ${entry.label}`}
          aria-pressed={selected === position}
          onClick={() => setIndex(position)}
        ><span className={selected === position ? 'size-3 rounded-full bg-[color:var(--chili)]' : 'size-2.5 rounded-full border border-[color:var(--leaf)]'} /></button>)}
        {entries.length > 1 && <button
          type="button"
          className="hero-play grid size-11 place-items-center rounded-full"
          aria-label="Show next featured slide"
          onClick={() => setIndex(position => (position + 1) % entries.length)}
        ><ChevronRight size={18} aria-hidden="true" /></button>}
        {entries.length > 1 && <button
          type="button"
          className="hero-play grid size-9 place-items-center rounded-full"
          aria-label={paused ? 'Resume automatic featured slides' : 'Pause automatic featured slides'}
          aria-pressed={paused}
          onClick={() => setPaused(value => !value)}
        >{paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}</button>}
      </div>
    </div>
    <div className="hero-image"><img key={slide.image} src={slide.image} alt={slide.alt} fetchpriority={selected === 0 ? 'high' : 'auto'} /></div>
  </section>;
}

function ProcessVideos({ processVideo }) {
  const clips = processVideo ? [
    { key: 'published-process', src: processVideo, eyebrow: 'BEHIND THE FLAVOUR', title: 'A closer look at our process', description: 'See how we prepare spices for everyday cooking.', ariaLabel: 'Spice & Stem process video' },
  ] : import.meta.env.DEV ? sampleClips.map(({ file, eyebrow, label, description }) => ({
    key: file,
    src: `${import.meta.env.BASE_URL}src/assets/process-samples/${file}.mp4`,
    poster: `${import.meta.env.BASE_URL}src/assets/process-samples/${file}.jpg`,
    eyebrow,
    title: label,
    description,
    ariaLabel: `Silent AI sample: ${label}`,
  })) : [];
  if (!clips.length) return null;
  return <section id="process" className="section process-section scroll-mt-24" aria-labelledby="process-title">
    <div className="section-head">
      <h2 id="process-title">Watch the process.</h2>
      {!processVideo && <span className="process-sample rounded-full px-3 py-1 text-xs font-semibold">AI samples · Development only</span>}
    </div>
    <div className={processVideo ? 'process-rail process-rail--published' : 'process-rail'} role="region" aria-label="Spice preparation videos" tabIndex={0}>
      {clips.map(({ key, src, poster, ariaLabel, eyebrow, title, description }) => <div className="process-card" key={key}>
        <video
          className="process-clip"
          aria-label={ariaLabel}
          controls
          playsInline
          preload="none"
          poster={poster}
          src={src}
        />
        <div className="process-caption">
          <p className="process-caption-eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
          <p className="process-caption-copy">{description}</p>
        </div>
      </div>)}
    </div>
  </section>;
}

function Catalogue({ categories, products, ProductCard, add }) {
  const [category, setCategory] = useState('');
  const rail = useRef(null);
  const visible = category ? products.filter(product => (product.category?._id ?? product.category) === category) : products;
  const scrollProducts = direction => {
    if (!rail.current) return;
    rail.current.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const sliderControls = <div className="product-slider-controls" aria-label="Product slider controls">
    <span>Swipe to explore</span>
    <div>
      <button type="button" aria-label="Show previous products" onClick={() => scrollProducts(-1)}><ChevronLeft size={19} aria-hidden="true" /></button>
      <button type="button" aria-label="Show more products" onClick={() => scrollProducts(1)}><ChevronRight size={19} aria-hidden="true" /></button>
    </div>
  </div>;
  return <section id="collections" className="section scroll-mt-24">
    <SectionHeading label="Explore the pantry" title="Find your next favourite.">
      <p className="max-w-2xl text-[color:var(--store-muted)]">Browse whole spices, ground spices, blends, and combinations from our catalogue.</p>
    </SectionHeading>
    {categories.length > 0 && <div className="mb-5 flex flex-wrap gap-2" aria-label="Filter by collection">
      {[{ _id: '', name: 'All spices' }, ...categories].map(item => <button
        key={item._id}
        type="button"
        aria-pressed={category === item._id}
        onClick={() => setCategory(item._id)}
        className="min-h-11 rounded-full border border-[color:var(--leaf)] px-4 text-sm font-semibold text-[color:var(--leaf)] aria-pressed:bg-[color:var(--leaf)] aria-pressed:text-white"
      >{item.name}</button>)}
    </div>}
    {visible.length > 0 ? <>
      {sliderControls}
      <div className="products product-rail" ref={rail}>
      {visible.slice(0, 8).map(item => {
        const variant = item.variants?.find(variant => variant.active && variant.onHand - variant.reserved - variant.allocated > 0);
        return <div key={item._id} className={`${card} home-product-tile flex flex-col gap-3`}>
          <ProductCard item={item} />
          {variant && <button type="button" className="button button-outline mt-auto" aria-label={`Add ${item.name}, ${variant.label}, to bag`} onClick={() => add(item._id, variant._id)}>
            <ShoppingBag size={16} aria-hidden="true" /> Add {variant.label}
          </button>}
        </div>;
      })}
      </div>
    </> : import.meta.env.DEV && !category ? <>
      {sliderControls}
      <div className="product-rail sample-product-rail" ref={rail} aria-label="Sample catalogue">
        {sampleCatalogue.map(item => <article key={item.name} className={card}>
          <div className="sample-product-art mb-4 grid aspect-[4/3] place-items-center rounded-lg text-[color:var(--leaf)]"><Leaf size={38} aria-hidden="true" /></div>
          <PreviewBadge />
          <h3 className="mt-3 font-semibold">{item.name}</h3>
          <p className="text-sm text-[color:var(--store-muted)]">{item.description}</p>
          <p className="mt-2 font-bold">{item.price}</p>
        </article>)}
      </div>
    </> : <p className={card}>There are no products to show in this collection.</p>}
    <Link className="button button-outline mt-6" to={category ? `/shop?category=${encodeURIComponent(category)}` : '/shop'}>View full collection</Link>
  </section>;
}

function QualityPanel({ title, label, type, Icon, documents }) {
  return <div className={card}>
    <Icon className="mb-3 text-[color:var(--leaf)]" size={28} aria-hidden="true" />
    <h3 className="font-[family-name:var(--display-font)] text-2xl">{title}</h3>
    {documents.length > 0 ? <>
      <ul className="my-4 grid gap-2">
        {documents.slice(0, 3).map(document => <li key={document._id} className="break-words border-b border-[color:var(--store-line)] pb-2">
          <strong>{document.title}</strong>
          {(document.laboratoryName || document.issuingAuthority) && <p className="text-sm text-[color:var(--store-muted)]">{document.laboratoryName || document.issuingAuthority}</p>}
        </li>)}
      </ul>
      <Link className="button button-outline" to={`/quality?tab=${type}`}>{label}</Link>
    </> : import.meta.env.DEV && <>
      <div className="mt-3"><PreviewBadge /></div>
      <ul className="mt-4 grid gap-3">
        {sampleDocuments[type].map(item => <li key={item.title} className="border-b border-[color:var(--store-line)] pb-2 last:border-0">
          <strong>{item.title}</strong>
          <p className="text-sm text-[color:var(--store-muted)]">{item.description}</p>
        </li>)}
      </ul>
    </>}
  </div>;
}

function Contact({ content }) {
  const { supportPhone, supportWhatsApp, supportEmail } = content ?? {};
  const channels = [
    { label: 'Mobile', Icon: Phone, text: supportPhone, href: supportPhone && `tel:${supportPhone}` },
    { label: 'WhatsApp', Icon: MessageCircle, text: 'Chat on WhatsApp', href: supportWhatsApp && `https://wa.me/${supportWhatsApp.slice(1)}`, external: true },
    { label: 'Email', Icon: Mail, text: supportEmail, href: supportEmail && `mailto:${encodeURIComponent(supportEmail).replace('%40', '@')}` },
  ].filter(channel => preview || channel.href);
  const contactLink = channels.find(channel => channel.label === 'Email' && channel.href)
    ?? channels.find(channel => channel.label === 'Mobile' && channel.href)
    ?? channels.find(channel => channel.label === 'WhatsApp' && channel.href);
  const whatsappLink = channels.find(channel => channel.label === 'WhatsApp' && channel.href);

  return <section id="contact" className="section scroll-mt-24" aria-labelledby="contact-title">
    <div className="contact-panel">
      <div className="contact-heading">
        <p className="eyebrow">Here when you need us</p>
        <h2 id="contact-title">Have a question about your <em>spices?</em></h2>
        <p>Questions about an order or choosing the right spice? Our team is happy to help.</p>
        {(contactLink || whatsappLink) && <div className="contact-actions">
          {contactLink && <a
            className="contact-action"
            href={contactLink.href}
            target={contactLink.external ? '_blank' : undefined}
            rel={contactLink.external ? 'noopener noreferrer' : undefined}
          >Contact Us</a>}
          {whatsappLink && whatsappLink !== contactLink && <a
            className="contact-action contact-action-soft"
            href={whatsappLink.href}
            target="_blank"
            rel="noopener noreferrer"
          ><MessageCircle size={17} aria-hidden="true" />Chat on WhatsApp</a>}
        </div>}
      </div>
      {channels.length ? <dl className="contact-cards">
        {channels.map(({ label, Icon, text, href, external }) => <div key={label} className="contact-card">
          <dt><span className="contact-icon"><Icon size={19} className="shrink-0" aria-hidden="true" /></span><span>{label}</span></dt>
          <dd>{href ? <a
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
          >{text}</a> : import.meta.env.DEV && <div>
            <p className="mb-2 font-semibold">{sampleContact[label]}</p>
            <PreviewBadge />
          </div>}</dd>
        </div>)}
      </dl> : <p className="contact-empty">Contact details haven’t been published yet.</p>}
    </div>
  </section>;
}

export default function Home({ ProductCard, add }) {
  const { hash } = useLocation();
  const { data, isPending, refetch } = useQuery({ queryKey: ['home'], queryFn: () => request('/home') });
  const { data: catalog } = useQuery({ queryKey: ['home-catalogue'], queryFn: () => request('/products?limit=100') });
  const sections = homepageVisibility(data, preview);
  const featured = data?.featured ?? [];
  const products = catalog?.items ?? featured;
  const featuredProduct = products.find(product => product.newArrival) ?? featured[0] ?? products[0];
  const processVideo = publicLink(data?.homeContent?.processVideoUrl);
  useEffect(() => {
    if (hash && !isPending) window.document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, isPending]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const sections = Array.from(window.document.querySelectorAll('.home-page > .section'));
    if (!sections.length) return;
    const observer = new window.IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .1, rootMargin: '0px 0px -32px 0px' });
    sections.forEach(section => {
      section.classList.add('scroll-reveal');
      observer.observe(section);
    });
    return () => observer.disconnect();
  }, [data]);

  if (!data && !preview) return <main className="loading">{isPending ? 'Loading the pantry…' : <button onClick={() => refetch()}>Retry loading storefront</button>}</main>;
  return <main className="home-page">
    <Hero featured={featuredProduct} showQuality={sections.showReports || sections.showCertificates} showProcess={Boolean(processVideo || sampleClips.length)} />
    <div className="home-benefits border-y border-[color:var(--store-line)] bg-[color:var(--parchment)] px-[5%] py-4">
      <ul className="mx-auto grid max-w-[1120px] grid-cols-1 gap-3 text-sm font-semibold sm:grid-cols-3">
        <li className="flex items-center gap-2"><Leaf size={19} aria-hidden="true" /> A catalogue dedicated to spices</li>
        <li className="flex items-center gap-2"><PackageCheck size={19} aria-hidden="true" /> Choose your pack size</li>
        <li className="flex items-center gap-2"><Truck size={19} aria-hidden="true" /> <Link to="/orders">View your order status</Link></li>
      </ul>
    </div>
    <Catalogue categories={data?.categories ?? []} products={products} ProductCard={ProductCard} add={add} />
    <ProcessVideos processVideo={processVideo} />
    <section id="story" className="section feature scroll-mt-24">
      <div className="feature-art overflow-hidden rounded-2xl"><img src={wholeSpiceImage} alt="Whole spices arranged for cooking" loading="lazy" /></div>
      <div>
        <p className="eyebrow">Our story</p>
        <h2>A pantry built around everyday cooking.</h2>
        <p>Spice &amp; Stem is a store for the spices you reach for again and again. We bring whole spices, ground ingredients, and masala blends together so it’s easy to find the right flavour for tonight’s dinner.</p>
        <Link to="/shop" className="button button-outline mt-5">Explore the pantry</Link>
      </div>
    </section>
    {(sections.showReports || sections.showCertificates) && <section id="quality" className="section scroll-mt-24">
      <SectionHeading label="Quality documents" title="See what’s been published." />
      <div className="grid gap-4 md:grid-cols-2">
        {sections.showReports && <QualityPanel title="Laboratory reports" label="View laboratory reports" type="reports" Icon={FlaskConical} documents={sections.reports} />}
        {sections.showCertificates && <QualityPanel title="Certificates" label="View certificates" type="certificates" Icon={BadgeCheck} documents={sections.certificates} />}
      </div>
    </section>}
    <Contact content={data?.homeContent} />
    {sections.showReviews && <section id="reviews" className="section testimonial-section scroll-mt-24">
      <SectionHeading label="From your kitchens" title="Customer reviews." />
      {sections.testimonials.length > 0 && <div className="grid gap-4 md:grid-cols-3">
        {sections.testimonials.slice(0, 6).map(review => <figure className={`review-card ${card}`} key={review._id}>
          <blockquote className="break-words leading-relaxed">{review.content}</blockquote>
          <figcaption className="mt-3 font-semibold">{review.reviewerName}{Number.isFinite(review.rating) ? ` · ${review.rating}/5` : ''}</figcaption>
          <a className="text-link mt-2" href={publicLink(review.sourceUrl)} target="_blank" rel="noreferrer">View original review</a>
        </figure>)}
      </div>}
      {!sections.testimonials.length && (sections.reviewLinks.read || sections.reviewLinks.write) && <p>Read customer feedback or share your experience on our business profile.</p>}
      {import.meta.env.DEV && !sections.testimonials.length && <div className="mt-4 grid gap-4 md:grid-cols-3" aria-label="Sample review cards">
        {sampleReviews.map(item => <article className={`review-card ${card}`} key={item.title}>
          <PreviewBadge />
          <h3 className="mb-2 mt-3 font-semibold">{item.title}</h3>
          <p className="text-[color:var(--store-muted)]">{item.description}</p>
        </article>)}
      </div>}
      <div className="mt-4 flex flex-wrap gap-2">
        {sections.reviewLinks.read && <a className="button button-outline" href={sections.reviewLinks.read} target="_blank" rel="noreferrer">Read Google reviews</a>}
        {sections.reviewLinks.write && <a className="button saffron" href={sections.reviewLinks.write} target="_blank" rel="noreferrer">Write a review</a>}
      </div>
    </section>}
    <div className="bg-[color:var(--parchment)] px-[5%] py-5">
      <ul className="mx-auto grid max-w-[1120px] grid-cols-1 gap-3 text-sm font-semibold sm:grid-cols-3">
        <li className="flex items-center gap-2"><ShoppingBag size={19} aria-hidden="true" /> View pricing by pack size</li>
        <li className="flex items-center gap-2"><ShieldCheck size={19} aria-hidden="true" /> Review your total before ordering</li>
        <li className="flex items-center gap-2"><Truck size={19} aria-hidden="true" /> Check delivery charges at checkout</li>
      </ul>
    </div>
    <section id="faq" className="section scroll-mt-24">
      <SectionHeading label="Before you order" title="A few common questions." />
      <div className="grid gap-3">
        {faqs.map(([question, answer]) => <details key={question} className={card}>
          <summary className="cursor-pointer font-semibold">{question}</summary><p className="mt-3 text-[color:var(--store-muted)]">{answer}</p>
        </details>)}
        {sections.reports.length > 0 && <details className={card}>
          <summary className="cursor-pointer font-semibold">Where can I see the laboratory reports?</summary>
          <p className="mt-3"><Link className="text-link" to="/quality?tab=reports">Browse published laboratory reports</Link></p>
        </details>}
      </div>
    </section>
  </main>;
}
