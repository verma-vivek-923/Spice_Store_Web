import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, ChevronLeft, ChevronRight, FlaskConical, Leaf, Mail, MessageCircle, PackageCheck, Pause, Phone, Play, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { request } from './api.js';
import { contactKeys, displayLimits, homepageVisibility, orderedKeys, productRequest, publicLink, qualityKeys, selectedItems } from './homepage.js';
import { sampleCatalogue, sampleContact, sampleDocuments, sampleReviews } from './homepage-previews.js';
import { resolveSiteContent } from './siteContent.js';

const preview = false;
const wholeSpiceImage = 'https://images.unsplash.com/photo-1599909533730-0e0266c3d7b6?auto=format&fit=crop&w=960&q=80';
const card = 'min-w-0 rounded-xl border border-[color:var(--store-line)] bg-white/65 p-5';

function SectionHeading({ label, title, children }) {
  return <div className="section-head">
    <div className="min-w-0"><p className="eyebrow">{label}</p><h2>{title}</h2>{children}</div>
  </div>;
}

function PreviewBadge() {
  return <span className="inline-block rounded-full bg-[color:var(--parchment)] px-3 py-1 text-xs font-bold text-[color:var(--ink)]">Sample · Development only</span>;
}

function HeroImage({ slide, priority }) {
  const [loaded, setLoaded] = useState(null);
  const [backdrop, setBackdrop] = useState(null);
  // Keep the last photo visible until the next one has loaded and faded in.
  return <div className="hero-image">
    {backdrop && backdrop !== slide.image && <img key={backdrop} src={backdrop} alt="" />}
    <img key={slide.image} src={slide.image} alt={slide.alt} fetchpriority={priority ? 'high' : 'auto'}
      className={backdrop === slide.image ? undefined : loaded === slide.image ? 'hero-image-ready' : 'hero-image-loading'}
      onLoad={() => setLoaded(slide.image)}
      onError={() => setBackdrop(slide.image)}
      onAnimationEnd={() => setBackdrop(slide.image)} />
  </div>;
}

function Hero({ content }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const entries = content.hero.slides;
  const selected = Math.min(index, entries.length - 1);
  const slide = entries[selected];
  useEffect(() => {
    if (entries.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setIndex(position => (position + 1) % entries.length), 4500);
    return () => window.clearInterval(timer);
  }, [entries.length, paused]);
  if (!slide) return null;
  return <section className="hero" aria-label="Featured pantry picks">
    <div className="hero-content">
      <p className="eyebrow" aria-live="polite"><span key={selected}>{slide.label} · {selected + 1}/{entries.length}</span></p>
      <h1 key={`title-${selected}`}>{slide.title}</h1>
      <p key={`copy-${selected}`} className="hero-copy">{slide.copy}</p>
      <div className="flex flex-wrap items-center gap-2">
        {slide.target?.startsWith('/') ? <Link className="button button-glass hero-action-primary" to={slide.target}>{slide.action}</Link> : <a className="button button-glass hero-action-primary" href={slide.target || '#collections'}>{slide.action}</a>}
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
          key={`${position}-${entry.label}`}
          type="button"
          className="hero-dot grid size-11 place-items-center rounded-full"
          aria-label={`Show featured slide ${position + 1}: ${entry.label}`}
          aria-pressed={selected === position}
          onClick={() => setIndex(position)}
        ><span className={selected === position ? 'size-3 rounded-full' : 'size-2.5 rounded-full border'} /></button>)}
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
    <HeroImage slide={slide} priority={selected === 0} />
  </section>;
}

function ProcessVideos({ processVideo, content }) {
  const videos = content.process.videos ?? (processVideo ? [{ src: processVideo, title: content.process.videoTitle, description: content.process.videoDescription }] : []);
  const clips = videos.filter(item => item.src).map((item, index) => ({ ...item, key: `${item.src}-${index}`, ariaLabel: item.title || 'Process video' }));
  if (!clips.length) return null;
  return <section id="process" className="section process-section scroll-mt-24" aria-labelledby="process-title">
    <div className="section-head">
      <h2 id="process-title">{content.process.title}</h2>
    </div>
    <div className="process-rail process-rail--published" role="region" aria-label="Spice preparation videos" tabIndex={0}>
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

function Catalogue({ categories, products, ProductCard, add, content }) {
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
    <SectionHeading label={content.catalogue.label} title={content.catalogue.title}>
      <p className="max-w-2xl text-[color:var(--store-muted)]">{content.catalogue.copy}</p>
    </SectionHeading>
    {categories.length > 0 && <div className="collection-filters mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter by collection">
      {[{ _id: '', name: 'All spices' }, ...categories].map(item => <button
        key={item._id}
        type="button"
        aria-pressed={category === item._id}
        onClick={() => setCategory(item._id)}
        className="min-h-11 rounded-full border border-[color:var(--chili)] px-4 text-sm font-semibold text-[color:var(--chili-strong)] transition-colors hover:bg-[color:var(--chili-wash)] aria-pressed:bg-[color:var(--chili)] aria-pressed:text-white hover:aria-pressed:bg-[color:var(--chili-strong)]"
      >{item.name}</button>)}
    </div>}
    {visible.length > 0 ? <>
      {sliderControls}
      <div className="products product-rail" ref={rail}>
      {visible.slice(0, displayLimits.productIds).map(item => {
        const variant = item.variants?.find(variant => variant.active && variant.onHand - variant.reserved - variant.allocated > 0);
        return <div key={item._id} className={`${card} home-product-tile flex flex-col gap-3`}>
          <ProductCard item={item} homepage />
          {variant && <button type="button" className="button button-outline mt-auto" aria-label={`Add ${item.name}, ${variant.label}, to bag`} onClick={() => add(item._id, variant._id)}>
            <ShoppingBag size={16} aria-hidden="true" /> Add {variant.label}
          </button>}
        </div>;
      })}
      </div>
    </> : preview && !category ? <>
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
    <Link className="button button-outline mt-6" to={category ? `/shop?category=${encodeURIComponent(category)}` : '/shop'}><span className="catalogue-mobile-action">Show all</span><span className="catalogue-desktop-action">{content.catalogue.action}</span></Link>
  </section>;
}

function QualityPanel({ title, label, type, Icon, documents }) {
  return <div className={card}>
    <Icon className="mb-3 text-[color:var(--leaf)]" size={28} aria-hidden="true" />
    <h3 className="font-[family-name:var(--display-font)] text-2xl">{title}</h3>
    {documents.length > 0 ? <>
      <ul className="my-4 grid gap-2">
        {documents.map(document => <li key={document._id} className="break-words border-b border-[color:var(--store-line)] pb-2">
          <strong>{document.title}</strong>
          {(document.laboratoryName || document.issuingAuthority) && <p className="text-sm text-[color:var(--store-muted)]">{document.laboratoryName || document.issuingAuthority}</p>}
        </li>)}
      </ul>
      <Link className="button button-outline" to={`/quality?tab=${type}`}>{label}</Link>
    </> : preview && <>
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

function Contact({ content, section }) {
  const { supportPhone, supportWhatsApp, supportEmail } = content ?? {};
  const methods = {
    supportPhone: { label: 'Mobile', Icon: Phone, text: supportPhone, href: supportPhone && `tel:${supportPhone}` },
    supportWhatsApp: { label: 'WhatsApp', Icon: MessageCircle, text: 'Chat on WhatsApp', href: supportWhatsApp && `https://wa.me/${supportWhatsApp.slice(1)}`, external: true },
    supportEmail: { label: 'Email', Icon: Mail, text: supportEmail, href: supportEmail && `mailto:${encodeURIComponent(supportEmail).replace('%40', '@')}` },
  };
  const channels = orderedKeys(contactKeys, section.contact.order).map(key => methods[key]).filter(channel => preview || channel.href);
  const contactLink = channels.find(channel => channel.label === 'Email' && channel.href)
    ?? channels.find(channel => channel.label === 'Mobile' && channel.href)
    ?? channels.find(channel => channel.label === 'WhatsApp' && channel.href);
  const whatsappLink = channels.find(channel => channel.label === 'WhatsApp' && channel.href);

  return <section id="contact" className="section scroll-mt-24" aria-labelledby="contact-title">
    <div className="contact-panel">
      <div className="contact-heading">
        <p className="eyebrow">{section.contact.label}</p>
        <h2 id="contact-title">{section.contact.title}</h2>
        <p>{section.contact.copy}</p>
        {(contactLink || whatsappLink) && <div className="contact-actions">
          {contactLink && <a
            className="contact-action"
            href={contactLink.href}
            target={contactLink.external ? '_blank' : undefined}
            rel={contactLink.external ? 'noopener noreferrer' : undefined}
          >{section.contact.action}</a>}
          {whatsappLink && whatsappLink !== contactLink && <a
            className="contact-action contact-action-soft"
            href={whatsappLink.href}
            target="_blank"
            rel="noopener noreferrer"
          ><MessageCircle size={17} aria-hidden="true" />{section.contact.whatsappAction}</a>}
        </div>}
      </div>
      {channels.length ? <dl className="contact-cards">
        {channels.map(({ label, Icon, text, href, external }) => <div key={label} className={`contact-card contact-card-${label.toLowerCase()}`}>
          <dt><span className="contact-icon"><Icon size={19} className="shrink-0" aria-hidden="true" /></span><span>{label}</span></dt>
          <dd>{href ? <a
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
          >{text}</a> : preview && <div>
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
  const sections = homepageVisibility(data, preview);
  const content = resolveSiteContent(data?.homeContent?.siteContent);
  const ids = content.catalogue.productIds;
  const path = productRequest(ids);
  const { data: catalog, isError: catalogError, refetch: retryCatalogue } = useQuery({
    queryKey: ['home-catalogue', path], queryFn: () => request(path), enabled: Boolean(data && path),
  });
  const products = Array.isArray(ids)
    ? selectedItems(catalog?.items ?? [], ids, displayLimits.productIds)
    : catalog?.items ?? data?.featured ?? [];
  const categories = (data?.categories ?? []).filter(item => !Array.isArray(ids)
    || products.some(product => (product.category?._id ?? product.category) === item._id));
  const processVideo = content.process.video !== undefined ? content.process.video : publicLink(data?.homeContent?.processVideoUrl);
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
    <Hero content={content} />
    <div className="home-benefits border-y border-[color:var(--store-line)] bg-[color:var(--parchment)] px-[5%] py-4">
      <ul className="mx-auto grid max-w-[1120px] grid-cols-1 gap-3 text-sm font-semibold sm:grid-cols-3">
        {content.benefits.map((item, index) => { const Icon = [Leaf, PackageCheck, Truck][index % 3]; return <li key={index} className="flex items-center gap-2"><Icon size={19} aria-hidden="true" /> {item}</li>; })}
      </ul>
    </div>
    {Array.isArray(ids) && path && !catalog
      ? <section id="collections" className="section">{catalogError ? <button onClick={() => retryCatalogue()}>Retry loading products</button> : <p role="status">Loading products…</p>}</section>
      : <Catalogue key={path} categories={categories} products={products} ProductCard={ProductCard} add={add} content={content} />}
    <ProcessVideos processVideo={processVideo} content={content} />
    <section id="story" className="section feature scroll-mt-24">
      <div className="feature-art overflow-hidden rounded-[1.5rem]"><img src={content.story.image || wholeSpiceImage} alt={content.story.alt} loading="lazy" /></div>
      <div className="feature-copy">
        <p className="eyebrow">{content.story.label}</p>
        <h2>{content.story.title}</h2>
        <p>{content.story.copy}</p>
        <Link to="/shop" className="button feature-action mt-5">{content.story.action}</Link>
      </div>
    </section>
    {(sections.showReports || sections.showCertificates) && <section id="quality" className="section scroll-mt-24">
      <SectionHeading label={content.quality.label} title={content.quality.title} />
      <div className="grid gap-4 md:grid-cols-2">
        {orderedKeys(qualityKeys, content.quality.order).map(type => type === 'reports'
          ? sections.showReports && <QualityPanel key={type} title="Laboratory reports" label="View laboratory reports" type={type} Icon={FlaskConical} documents={sections.reports} />
          : sections.showCertificates && <QualityPanel key={type} title="Certificates" label="View certificates" type={type} Icon={BadgeCheck} documents={sections.certificates} />)}
      </div>
    </section>}
    <Contact content={data?.homeContent} section={content} />
    {sections.showReviews && <section id="reviews" className="section testimonial-section scroll-mt-24">
      <SectionHeading label={content.reviews.label} title={content.reviews.title} />
      {sections.testimonials.length > 0 && <div className="grid gap-4 md:grid-cols-3">
        {sections.testimonials.map(review => <figure className={`review-card ${card}`} key={review._id}>
          <blockquote className="break-words leading-relaxed">{review.content}</blockquote>
          <figcaption className="mt-3 font-semibold">{review.reviewerName}{Number.isFinite(review.rating) ? ` · ${review.rating}/5` : ''}</figcaption>
          <a className="text-link mt-2" href={publicLink(review.sourceUrl)} target="_blank" rel="noreferrer">View original review</a>
        </figure>)}
      </div>}
      {!sections.testimonials.length && (sections.reviewLinks.read || sections.reviewLinks.write) && <p>Read customer feedback or share your experience on our business profile.</p>}
      {preview && !sections.testimonials.length && <div className="mt-4 grid gap-4 md:grid-cols-3" aria-label="Sample review cards">
        {sampleReviews.map(item => <article className={`review-card ${card}`} key={item.title}>
          <PreviewBadge />
          <h3 className="mb-2 mt-3 font-semibold">{item.title}</h3>
          <p className="text-[color:var(--store-muted)]">{item.description}</p>
        </article>)}
      </div>}
      <div className="mt-4 flex flex-wrap gap-2">
        {sections.reviewLinks.read && <a className="button button-outline" href={sections.reviewLinks.read} target="_blank" rel="noreferrer">{content.reviews.readAction}</a>}
        {sections.reviewLinks.write && <a className="button saffron" href={sections.reviewLinks.write} target="_blank" rel="noreferrer">{content.reviews.writeAction}</a>}
      </div>
    </section>}
    <div className="bg-[color:var(--parchment)] px-[5%] py-5">
      <ul className="mx-auto grid max-w-[1120px] grid-cols-1 gap-3 text-sm font-semibold sm:grid-cols-3">
        {content.footerBenefits.map((item, index) => { const Icon = [ShoppingBag, ShieldCheck, Truck][index % 3]; return <li key={index} className="flex items-center gap-2"><Icon size={19} aria-hidden="true" /> {item}</li>; })}
      </ul>
    </div>
    <section id="faq" className="section scroll-mt-24">
      <SectionHeading label={content.faq.label} title={content.faq.title} />
      <div className="grid gap-3">
        {content.faq.items.map(({ question, answer }) => <details key={question} className={card}>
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
