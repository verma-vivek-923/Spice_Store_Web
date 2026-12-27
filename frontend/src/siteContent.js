export const defaultSiteContent = {
  branding: { name: 'Spice', accent: '& Stem', logoUrl: '' },
  announcement: { text: 'Small-batch spice essentials for everyday cooking', actionLabel: 'Explore the pantry', actionUrl: '/shop' },
  hero: {
    slides: [
      { label: 'The Spice & Stem pantry', title: 'Big flavour starts with the spice.', copy: 'Find aromatic whole spices, everyday ground essentials, and masala blends for the meals you love to cook.', image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1280&q=85', alt: 'Bowls of colourful spices', action: 'Shop all spices', target: '/shop' },
      { label: 'A closer look', title: 'From whole spice to dinner.', copy: 'Watch how spices are selected, ground, and packed.', image: 'https://images.unsplash.com/photo-1599909533730-0e0266c3d7b6?auto=format&fit=crop&w=960&q=80', alt: 'An assortment of whole spices', action: 'Watch the process', target: '#process' },
    ],
  },
  benefits: ['A catalogue dedicated to spices', 'Choose your pack size', 'View your order status'],
  catalogue: { label: 'Explore the pantry', title: 'Find your next favourite.', copy: 'Browse whole spices, ground spices, blends, and combinations from our catalogue.', action: 'View full collection' },
  process: { title: 'Watch the process.', videoTitle: 'A closer look at our process', videoDescription: 'See how we prepare spices for everyday cooking.', sampleLabel: 'AI samples · Development only' },
  story: { label: 'Our story', title: 'A pantry built around everyday cooking.', copy: 'Spice & Stem is a store for the spices you reach for again and again. We bring whole spices, ground ingredients, and masala blends together so it’s easy to find the right flavour for tonight’s dinner.', image: 'https://images.unsplash.com/photo-1599909533730-0e0266c3d7b6?auto=format&fit=crop&w=960&q=80', alt: 'Whole spices arranged for cooking', action: 'Explore the pantry' },
  quality: { label: 'Quality documents', title: 'See what’s been published.' },
  contact: { label: 'Here when you need us', title: 'Have a question about your spices?', copy: 'Questions about an order or choosing the right spice? Our team is happy to help.', action: 'Contact Us', whatsappAction: 'Chat on WhatsApp' },
  reviews: { label: 'From your kitchens', title: 'Customer reviews.', readAction: 'Read Google reviews', writeAction: 'Write a review' },
  footerBenefits: ['View pricing by pack size', 'Review your total before ordering', 'Check delivery charges at checkout'],
  faq: {
    label: 'Before you order', title: 'A few common questions.', items: [
      { question: 'Where should I start?', answer: 'Start with the spices you use most. Browse the catalogue for ingredients, available pack sizes, and current prices.' },
      { question: 'What is the difference between a ground spice and a masala?', answer: 'A ground spice is a single ingredient. A masala is a blend. Check the ingredient list on each product page before choosing.' },
      { question: 'How should I store my spices?', answer: 'Store them in a cool, dry place away from direct sunlight and steam. Keep each pack sealed between uses.' },
      { question: 'Where can I check delivery charges?', answer: 'Your delivery charge is calculated at checkout. You can check the status of an order from your account.' },
    ],
  },
};

export function resolveSiteContent(value) {
  const saved = value && typeof value === 'object' ? value : {};
  const merge = key => ({ ...defaultSiteContent[key], ...(saved[key] || {}) });
  const resolved = {
    ...defaultSiteContent,
    ...saved,
    branding: merge('branding'), announcement: merge('announcement'), hero: merge('hero'), catalogue: merge('catalogue'),
    process: merge('process'), story: merge('story'), quality: merge('quality'), contact: merge('contact'), reviews: merge('reviews'), faq: merge('faq'),
    benefits: Array.isArray(saved.benefits) ? saved.benefits : defaultSiteContent.benefits,
    footerBenefits: Array.isArray(saved.footerBenefits) ? saved.footerBenefits : defaultSiteContent.footerBenefits,
  };
  return {
    ...resolved,
    hero: { ...merge('hero'), slides: Array.isArray(saved.hero?.slides) ? saved.hero.slides : defaultSiteContent.hero.slides },
    faq: { ...merge('faq'), items: Array.isArray(saved.faq?.items) ? saved.faq.items : defaultSiteContent.faq.items },
  };
}
