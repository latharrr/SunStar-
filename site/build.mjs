// node build.mjs  ->  renders src/data.mjs into dist/ (static, clean URLs, no framework)
import { mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { site, categories, products, faqs, gallery, ranges } from './src/data.mjs';
const REAL = JSON.parse(readFileSync(new URL('./src/realphotos.json', import.meta.url)));
const WMAP = JSON.parse(readFileSync(new URL('./src/worldmap.json', import.meta.url)));

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
cpSync(join(ROOT, 'assets'), join(DIST, 'assets'), { recursive: true });
cpSync(join(ROOT, 'src/styles.css'), join(DIST, 'styles.css'));
cpSync(join(ROOT, 'src/main.js'), join(DIST, 'main.js'));
// Project 1 (3D / scroll-motion site), copied byte-for-byte, unchanged, to /experience/
cpSync(join(ROOT, '../1'), join(DIST, 'experience'), { recursive: true });

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const catBy = Object.fromEntries(categories.map((c) => [c.slug, c]));
const prodBy = Object.fromEntries(products.map((p) => [p.slug, p]));
const a = site.address;
const addressLine = `${a.street}, ${a.city}, ${a.region} ${a.postal}`;
const year = new Date().getFullYear();
const wa = (text) => `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(text)}`;
const waProduct = (name) => wa(`Hi Sunstar, please share today's price for: ${name}`);
const waGeneral = wa('Hi Sunstar, I need a price for a weighing scale');
const tel = `tel:${site.phoneE164}`;
const urlOf = (path) => site.domain + '/' + path;
const clip = (s, n = 158) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,.;:]$/, '') + '…');
const spec = (p, k) => (p.specs.find(([x]) => x === k) || [])[1] || '';
const capOf = (p) => spec(p, 'Capacity');

// ---------- 7-segment readout (the scale's own display, drawn as SVG) ----------
const SEG = {
  a: '1,0 9,0 7.6,1.8 2.4,1.8', d: '2.4,16.2 7.6,16.2 9,18 1,18', g: '1,9 2.4,8.1 7.6,8.1 9,9 7.6,9.9 2.4,9.9',
  f: '0,1 1.8,2.4 1.8,7.6 0,8.6', b: '10,1 10,8.6 8.2,7.6 8.2,2.4', e: '0,9.4 1.8,10.4 1.8,15.6 0,17', c: '10,9.4 10,17 8.2,15.6 8.2,10.4',
};
const DIGIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
function readout(str, { label } = {}) {
  const cells = [];
  for (const ch of String(str)) { if (ch === '.' && cells.length) cells[cells.length - 1].dp = true; else cells.push({ ch, dp: false }); }
  const W = 13.5, w = cells.length * W;
  const body = cells.map(({ ch, dp }, i) => {
    const on = DIGIT[ch] ?? '';
    const segs = Object.entries(SEG).map(([k, pts]) => `<polygon points="${pts}" class="${on.includes(k) ? 'on' : 'off'}"/>`).join('');
    return `<g transform="translate(${i * W + 1.5} 0) skewX(-7)">${segs}<rect x="10.6" y="15.4" width="2.6" height="2.6" class="${dp ? 'on' : 'off'}"/></g>`;
  }).join('');
  return `<svg class="seg" viewBox="0 0 ${w + 2} 18" role="img" aria-label="${esc(label || str)}">${body}</svg>`;
}
// "30 kg" -> display text "30.000" style readouts keep the scale's 3 decimals for kg
const capReadout = (cap) => {
  const m = /^([\d.]+)\s*(kg|g|t)$/.exec(cap || '');
  if (!m) return '';
  const v = m[2] === 'kg' ? Number(m[1]).toFixed(3) : m[1];
  return `<span class="disp disp--sm">${readout(v, { label: cap })}<span class="disp__unit">${m[2]}</span></span>`;
};

// ---------- components (all take `r` = relative prefix to site root) ----------
const shot = (r, p, { sizes = '(max-width: 760px) 90vw, 50vw', lazy = true, h } = {}) => {
  if (!p.img) return `<span class="noimg" role="img" aria-label="${esc(p.name)}, photo coming soon"><img src="${r}assets/sunstar-seal.webp" alt="" width="64" height="64" loading="lazy"><strong>${esc(p.model || p.name)}</strong><span>Photo coming soon. Ask us on WhatsApp for pictures.</span></span>`;
  const ar = (p.img.w / p.img.h).toFixed(3);
  return `<span class="shot" style="--ar:${ar}${h ? `;--h:${h}` : ''}"><img src="${r}assets/products/${p.img.file}.webp" srcset="${r}assets/products/${p.img.file}-640.webp 640w, ${r}assets/products/${p.img.file}.webp ${p.img.w}w" sizes="${sizes}" width="${p.img.w}" height="${p.img.h}" alt="${esc(p.name)}, ${esc(site.brand)} weighing machine, Bahadurgarh"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"></span>`;
};

// The spec plate printed on every Sunstar scale: Max / Min / e
const plateRow = (p) => {
  const max = capOf(p), min = spec(p, 'Minimum'), e = spec(p, 'Readability (e)');
  if (!max) return '';
  return `<dl class="specplate"><div><dt>Max</dt><dd>${esc(max)}</dd></div>${min ? `<div><dt>Min</dt><dd>${esc(min)}</dd></div>` : ''}${e ? `<div><dt>e</dt><dd>${esc(e)}</dd></div>` : ''}</dl>`;
};
const specTable = (p, { withAsk = true } = {}) => {
  const rows = p.specs.filter(([k]) => !['Capacity', 'Minimum', 'Readability (e)'].includes(k));
  return `<table class="specs">
${rows.map(([k, v]) => `        <tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('\n')}
${withAsk ? p.ask.map((k) => `        <tr><th scope="row">${esc(k)}</th><td class="ask">Ask us</td></tr>`).join('\n') : ''}
      </table>`;
};

const tile = (r, p) => `<li class="tile pcard" data-cat="${p.cat}">
        <a class="pcard__img" href="${r}products/${p.slug}/" tabindex="-1" aria-hidden="true">${shot(r, p, { sizes: '(max-width: 760px) 80vw, (max-width: 1100px) 40vw, 26vw' })}</a>
        <div class="pcard__body">
          <h3><a href="${r}products/${p.slug}/">${esc(p.model || p.name)}</a></h3>
          <p class="pcard__sub">${esc(p.model ? p.name.replace(p.model + ' ', '') : catBy[p.cat].name)}</p>
          ${capOf(p) ? `<p class="pcard__cap">${capOf(p).includes('/') ? esc(capOf(p)) : `Up to ${esc(capOf(p))}`}</p>` : ''}
          <div class="pcard__cta"><a class="btn btn--sm" href="${waProduct(p.name)}">Get price</a><a class="textlink textlink--chev" href="${r}products/${p.slug}/">Learn more</a></div>
        </div>
      </li>`;

const typeList = (c) => `<ul class="types">
${c.types.map((t) => `        <li><span>${esc(t)}</span><a href="${waProduct(t)}">Ask for price</a></li>`).join('\n')}
      </ul>`;

const reachBlock = (r) => {
  const P = WMAP.pts, [bx, by] = P.bahadurgarh;
  const IN = ['jammu', 'jaipur', 'ahmedabad', 'mumbai', 'bengaluru', 'chennai', 'kolkata', 'guwahati'];
  const INTL = ['dubai', 'riyadh', 'kathmandu', 'dhaka', 'colombo', 'singapore', 'nairobi', 'kampala', 'johannesburg'];
  const NAMES = { jammu: 'Jammu', jaipur: 'Jaipur', ahmedabad: 'Ahmedabad', mumbai: 'Mumbai', bengaluru: 'Bengaluru', chennai: 'Chennai', kolkata: 'Kolkata', guwahati: 'Guwahati', lucknow: 'Lucknow', dubai: 'Dubai', riyadh: 'Riyadh', kathmandu: 'Kathmandu', dhaka: 'Dhaka', colombo: 'Colombo', singapore: 'Singapore', nairobi: 'Nairobi', kampala: 'Uganda', johannesburg: 'South Africa' };
  const arc = (k) => { const [x, y] = P[k]; const dx = x - bx, dy = y - by, d = Math.hypot(dx, dy); const lift = Math.min(160, d * 0.35); const mx = (bx + x) / 2 + (dy / d) * lift * 0.25, my = (by + y) / 2 - lift; return `M${bx} ${by} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x} ${y}`; };
  const POS = { jammu: 'l', jaipur: 'l', ahmedabad: 'l', mumbai: 'l', bengaluru: 'l', chennai: 'r', kolkata: 'b', guwahati: 'r', dubai: 'b', riyadh: 'b', kathmandu: 'b', dhaka: 'r', colombo: 'r', singapore: 'r', nairobi: 'r', kampala: 'l', johannesburg: 'r' };
  const lab = (k, cls) => { const [x, y] = P[k]; const p = POS[k] || 'r'; const [tx, ty, an] = p === 'l' ? [x - 10, y + 5, 'end'] : p === 'r' ? [x + 10, y + 5, 'start'] : p === 't' ? [x, y - 12, 'middle'] : [x, y + 22, 'middle']; return `<text class="reach__lab ${cls}" x="${tx}" y="${ty}" text-anchor="${an}">${NAMES[k]}</text>`; };
  const g = (list, cls, base) => list.map((k, i) => `<g class="reach__g ${cls}" style="--d:${(base + i * 0.14).toFixed(2)}s"><path class="reach__arc" pathLength="1" d="${arc(k)}"/><circle class="reach__pt" cx="${P[k][0]}" cy="${P[k][1]}" r="4"/>${lab(k, cls)}<circle class="reach__run" r="2.6"><animateMotion dur="${(2.6 + i * 0.23).toFixed(2)}s" begin="${(base + i * 0.14 + 1.2).toFixed(2)}s" repeatCount="indefinite" path="${arc(k)}"/></circle></g>`).join('');
  return `<section class="sec reach" aria-labelledby="reach-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('pin', 'ic ic--xs')}Our reach</p><h2 id="reach-title">From Bahadurgarh to the world</h2><p>Every Sunstar scale starts in our Bahadurgarh workshop. We supply businesses across India, with dealers in Jammu and Rajasthan, and have delivered orders abroad, including Uganda and South Africa.</p></header>
  <div class="reach__map" data-reach><div class="reach__canvas">
    <img src="${r}assets/worldmap.svg" alt="" width="${WMAP.W}" height="${WMAP.H}" loading="lazy" decoding="async">
    <svg viewBox="0 0 ${WMAP.W} ${WMAP.H}" role="img" aria-label="Map showing Sunstar supply from Bahadurgarh to cities across India and international markets">
      ${g(INTL, 'reach__g--intl', 1.1)}
      ${g(IN, 'reach__g--in', 0.2)}
      <g class="reach__home"><circle class="reach__ring" cx="${bx}" cy="${by}" r="10"/><circle class="reach__ring reach__ring--2" cx="${bx}" cy="${by}" r="10"/><circle class="reach__hq" cx="${bx}" cy="${by}" r="7"/><text class="reach__hql" x="${bx - 14}" y="${by - 12}" text-anchor="end">Bahadurgarh</text></g>
    </svg></div>
  </div>
    <ul class="reach__intl" aria-label="International markets">${INTL.map((k) => `<li>${NAMES[k]}</li>`).join('')}</ul>
    <ul class="reach__legend"><li><i class="reach__k reach__k--hq"></i>Head office &amp; factory</li><li><i class="reach__k reach__k--in"></i>Supplied across India</li><li><i class="reach__k reach__k--intl"></i>International markets</li></ul>
</div></section>`;
};

const faqBlock = (items) => `<section class="sec faq-x" aria-labelledby="faq-title">
  <div class="wrap faq-x__in">
    <div class="faq-x__side" data-reveal>
      <p class="pill pill--light">Questions</p>
      <h2 id="faq-title">Common questions</h2>
      <p>Straight answers about price, delivery and service. Anything else, ask us on WhatsApp.</p>
      <div class="faq-x__card"><span class="chip-ic chip-ic--dark">${ic('wa')}</span><div><strong>Still have a question?</strong><span>We reply the same day.</span></div><a class="btn btn--red btn--sm" href="${waGeneral}">Ask on WhatsApp</a></div>
    </div>
    <div class="faq-x__list" data-stagger>${items.map(([q, ans], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}<span class="faq-x__pm" aria-hidden="true"></span></summary><p>${esc(ans)}</p></details>`).join('\n    ')}</div>
  </div>
</section>`;

const closing = () => `<section class="closing" aria-labelledby="closing-title">
  <div class="wrap closing__in">
    <div>
      <h2 id="closing-title">Ask for today’s price</h2>
      <p>Send the model or the weight you need on WhatsApp. We reply the same day.</p>
    </div>
    <div class="closing__cta">
      <a class="btn btn--ink" href="${waGeneral}">WhatsApp us</a>
      <a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>
    </div>
    <address>${esc(site.name)}, ${esc(addressLine)}</address>
  </div>
</section>`;

const crumbsHtml = (r, crumbs) => `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>
  <li><a href="${r}">Home</a></li>
  ${crumbs.map((c, i) => (i === crumbs.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${r}${c.path}">${esc(c.name)}</a></li>`)).join('\n  ')}
</ol></nav>`;


const rangeBlock = (rg) => `<section class="band band--tight range"><div class="wrap">
    <h2 class="h3">${esc(rg.title)}</h2>
    <div class="range__scroll"><table class="specs range__table"><thead><tr>${rg.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>
      ${rg.rows.map((row) => `<tr>${row.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`)).join('')}</tr>`).join('\n      ')}
    </tbody></table></div>
    ${rg.notes.length ? `<ul class="range__notes">${rg.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  </div></section>`;
const rangesFor = (kind, slug) => Object.values(ranges).filter((rg) => rg[kind].includes(slug)).map(rangeBlock).join('\n');
const pageHead = ({ h1, lede, cta }) => `<section class="page-head">
  <div class="wrap">
    <h1>${h1}</h1>
    ${lede ? `<p class="lede">${lede}</p>` : ''}
    ${cta ? `<div class="actions">${cta}</div>` : ''}
  </div>
</section>`;

// ---------- schema ----------
const business = {
  '@type': ['LocalBusiness', 'Store'],
  '@id': site.domain + '/#business',
  name: site.name,
  alternateName: site.alternateNames,
  url: site.domain + '/',
  image: site.domain + '/assets/og.jpg',
  logo: site.domain + '/assets/sunstar-seal.png',
  telephone: site.phoneE164,
  foundingDate: String(site.founded),
  founder: { '@type': 'Person', name: site.founder },
  description: 'Weighing machine manufacturer in Bahadurgarh, Haryana since 1996: electronic tabletop, price computing, platform and crane scales, load cells, repair and calibration.',
  slogan: 'A quality product',
  priceRange: '₹₹',
  currenciesAccepted: 'INR',
  paymentAccepted: 'Cash, Cheque, Bank transfer, Visa, Mastercard, RuPay',
  address: { '@type': 'PostalAddress', streetAddress: a.street, addressLocality: a.city, addressRegion: a.region, postalCode: a.postal, addressCountry: a.country },
  ...(site.geo ? { geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng } } : {}),
  hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.name + ', ' + addressLine)}`,
  areaServed: [...site.localAreas.map((n) => ({ '@type': 'Place', name: n })), { '@type': 'Country', name: 'India' }],
  contactPoint: { '@type': 'ContactPoint', telephone: site.phoneE164, contactType: 'sales', areaServed: 'IN', availableLanguage: ['en', 'hi'] },
  knowsAbout: ['Weighing machines', 'Electronic weighing scales', 'Digital weighing scales', 'Platform scales', 'Crane scales', 'Load cells', 'Weighing scale repair', 'Weighing scale calibration'],
  hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Weighing machines', itemListElement: categories.map((c) => ({ '@type': 'OfferCatalog', name: c.name, url: urlOf(`${c.slug}/`) })) },
  makesOffer: ['Weighing machine repair', 'Weighing scale calibration', 'Weighing scale installation'].map((n) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: n, areaServed: 'Bahadurgarh, Haryana' } })),
  sameAs: site.profiles,
  ...(site.gstin ? { taxID: site.gstin } : {}),
};
const website = { '@type': 'WebSite', '@id': site.domain + '/#website', url: site.domain + '/', name: site.name, alternateName: site.alternateNames, inLanguage: 'en-IN', publisher: { '@id': business['@id'] } };
const productLd = (p) => ({ '@type': 'Product', '@id': urlOf(`products/${p.slug}/`) + '#product', name: p.name, ...(p.model ? { sku: p.model, mpn: p.model } : {}), category: catBy[p.cat].name, description: p.desc, ...(p.img ? { image: urlOf(`assets/products/${p.img.file}.webp`) } : {}), brand: { '@type': 'Brand', name: site.brand }, manufacturer: { '@id': business['@id'] }, additionalProperty: p.specs.map(([k, v]) => ({ '@type': 'PropertyValue', name: k, value: v })) });
const breadcrumbLd = (crumbs) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: urlOf(c.path) })),
});
const faqLd = (items) => ({ '@type': 'FAQPage', mainEntity: items.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) });
const itemListLd = (list) => ({ '@type': 'ItemList', itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(`products/${p.slug}/`), name: p.name })) });

// ---------- layout ----------
const NAV = [
  ['products/', 'Products'],
  ['clients/', 'Clients'],
  ['about/', 'About'],
  ['contact/', 'Contact'],
];


// Line icons (24px, stroke = currentColor)
const IC = {
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 4.5 9-4.5" opacity=".6"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M4.2 6.5l2.2 1.6M17.6 15.9l2.2 1.6M2.5 12h3M18.5 12h3M4.2 17.5l2.2-1.6M17.6 8.1l2.2-1.6"/><circle cx="12" cy="12" r="7"/>',
  tools: '<path d="M14.5 6.5a4 4 0 0 0 5 5L21 13l-8 8-4.5-4.5 8-8 1.5-1.5Z" opacity=".0"/><path d="M15 4a4.5 4.5 0 0 0 5 6.5l-9.5 9.5a2.1 2.1 0 0 1-3-3L17 7.5A4.5 4.5 0 0 0 15 4Z"/><path d="m4 4 6 6M3 7l4-4"/>',
  cart: '<path d="M3 4h2.5l2.2 10.5h10.6L20.5 7H7"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  sweets: '<circle cx="8" cy="15" r="4"/><circle cx="16" cy="15" r="4"/><circle cx="12" cy="8" r="4"/>',
  factory: '<path d="M3 21V10l5 3V10l5 3V10l5 3V4h3v17H3Z"/><path d="M7 17h2M12 17h2M17 17h1"/>',
  truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9l3-5Z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/><circle cx="12" cy="12" r="2.2"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  check: '<path d="M12 2.5 14.6 5l3.5-.3.6 3.5 2.8 2.1-1.6 3.1 1.1 3.4-3.4 1.1-1.5 3.2-3.2-1.3L9.6 21l-1.5-3.2-3.4-1.1 1.1-3.4-1.6-3.1 2.8-2.1.6-3.5 3.5.3Z"/><path d="m8.5 12 2.3 2.3 4.7-4.6"/>',
  box: '<path d="m12 2.5 8.5 4.5v10L12 21.5 3.5 17V7Z"/><path d="m3.5 7 8.5 4.5L20.5 7M12 11.5v10"/>',
  hand: '<path d="M2 12l4-4 4 2 3-2 5 4-2 2"/><path d="M6 8v6l5 5 2-1 2 1 3-3"/><path d="M10 15l2 2M12 13l2 2"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
  pin: '<path d="M12 21s7-6.3 7-11.5A7 7 0 0 0 5 9.5C5 14.7 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7Z"/><path d="M9 8.5c0 3 2.5 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1-.4-2.4-1.8-2.8-2.8l.9-1-1-2Z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
};
const ic = (n, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;
const INDUSTRIES = [
  ['tabletop-scales', 'cart', 'Retail & Grocery', 'Accurate, easy weighing for kirana, supermarket and online grocery counters.', 'compact-tabletop'],
  ['price-computing-scales', 'sweets', 'Food & Sweets', 'Price computing scales for mithai, bakery and food processing and packing.', 'sst-30'],
  ['platform-scales', 'factory', 'Manufacturing & Warehousing', 'Durable platform scales for production, packing and inventory.', 'kissan-platform'],
  ['special-scales', 'truck', 'Logistics & Heavy Weighing', 'Crane and platform scales for bulk and industrial loads.', 'ss-cs1000'],
  ['jewellery-scales', 'gem', 'Jewellery & Labs', 'Precision balances for gold, silver, gems and samples.', 'ss-eb200'],
];

const LOGO = readFileSync(join(ROOT, 'assets/sunstar-logo.svg'), 'utf8').replace('<svg ', '<svg class="logo-svg" aria-hidden="true" ');
const sitemap = [];
function page({ path, title, desc, body, schema = [], crumbs, home = false, ogImage = 'assets/og.jpg', preload = '', product = null, showCrumbs = true }) {
  const depth = path ? path.split('/').filter(Boolean).length : 0;
  const r = '../'.repeat(depth);
  const graph = { '@context': 'https://schema.org', '@graph': [business, website, ...(crumbs ? [breadcrumbLd(crumbs)] : []), ...schema] };
  const html = `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${urlOf(path)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="geo.region" content="IN-HR">
<meta name="geo.placename" content="Bahadurgarh, Haryana">
<meta name="theme-color" content="#0F1A3D">
<link rel="icon" href="${r}assets/favicon.png" type="image/png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="${urlOf(path)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${urlOf(ogImage)}">
<meta property="og:image:alt" content="${esc(site.name)}, weighing machine manufacturer in Bahadurgarh">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap">
${preload}<link rel="stylesheet" href="${r}styles.css">
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
</head>
<body${home ? ' class="home"' : ''}>
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="wrap topbar__in">
  <p><span>${ic('cal', 'ic ic--xs')}Since ${site.founded}</span><span>${ic('pin', 'ic ic--xs')}Bahadurgarh, Haryana</span><span>${ic('phone', 'ic ic--xs')}<a href="${tel}">Call ${esc(site.phoneDisplay)}</a></span></p>
  <div class="topbar__r"><label class="lang notranslate" translate="no"><svg class="ic ic--xs" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg><span class="sr-only">Language</span><select data-lang aria-label="Choose language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="pa">ਪੰਜਾਬੀ</option><option value="gu">ગુજરાતી</option><option value="mr">मराठी</option><option value="bn">বাংলা</option><option value="ta">தமிழ்</option><option value="te">తెలుగు</option><option value="kn">ಕನ್ನಡ</option><option value="ur">اردو</option><option value="ar">العربية</option><option value="ne">नेपाली</option></select></label>
  <a class="topbar__wa" href="${waGeneral}">${ic('wa', 'ic ic--xs')}WhatsApp us</a></div>
</div></div>
<header class="site-header">
  <div class="wrap">
    <a class="wordmark" href="${r}" aria-label="${esc(site.name)}, home"><img class="seal" src="${r}assets/sunstar-seal.webp" alt="" width="40" height="40"><span class="wordmark__text"><img class="wordmark__logo" src="${r}assets/sunstar-wordmark-white.webp" alt="Sunstar Systems" width="600" height="142"><span class="wordmark__tag">Systems · Weighing Scale Manufacturer</span></span></a>
    <button class="search-btn" type="button" aria-expanded="false" aria-controls="site-search" aria-label="Search products">${ic('spark').replace(IC.spark, '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}</button>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav class="nav" id="nav" aria-label="Primary">
      <ul>
        <li class="has-sub"><a href="${r}products/"${path.startsWith('products') || categories.some((c) => path.startsWith(c.slug)) ? ' aria-current="page"' : ''}>Products${ic('chev', 'ic ic--chev')}</a>
          <ul class="sub">${categories.map((c) => `<li><a href="${r}${c.slug}/">${esc(c.name)}</a></li>`).join('')}<li><a href="${r}products/">All products</a></li></ul></li>
        <li class="has-sub"><a href="${r}clients/"${path.startsWith('clients') ? ' aria-current="page"' : ''}>Industries${ic('chev', 'ic ic--chev')}</a>
          <ul class="sub">${INDUSTRIES.map(([sl, i, n]) => `<li><a href="${r}${sl}/">${ic(i, 'ic ic--xs')}${n}</a></li>`).join('')}<li><a href="${r}clients/">Clients &amp; industries</a></li></ul></li>
        <li><a href="${r}manufacturing/"${path.startsWith('manufacturing') ? ' aria-current="page"' : ''}>Manufacturing</a></li>
        <li><a href="${r}about/"${path.startsWith('about') ? ' aria-current="page"' : ''}>About</a></li>
        <li><a href="${r}become-a-distributor/"${path.startsWith('become') ? ' aria-current="page"' : ''}>Become a Distributor</a></li>
        <li><a href="${r}contact/"${path.startsWith('contact') ? ' aria-current="page"' : ''}>Contact</a></li>
      </ul>
      <a class="btn btn--red btn--sm" href="${waGeneral}" data-open-bot>Get a Quote${ic('arrow', 'ic ic--xs')}</a>
    </nav>
  </div>
  <div class="search-panel" id="site-search" hidden>
    <div class="wrap">
      <form class="search-form" role="search" action="${r}products/">
        <label class="sr-only" for="q">Search scales</label>
        <input id="q" name="q" type="search" placeholder="Search scales: tabletop, 30 kg, crane, SS-PF100" autocomplete="off">
        <button class="btn btn--sm" type="submit">Search</button>
      </form>
      <ul class="search-results" aria-live="polite"></ul>
      <script type="application/json" id="search-data">${JSON.stringify([
        ...products.map((p) => ({ t: p.name, s: categories.find((c) => c.slug === p.cat).name, u: `${r}products/${p.slug}/`, k: [p.model, p.line, ...p.specs.map((x) => x[1])].filter(Boolean).join(' ') })),
        ...categories.map((c) => ({ t: c.name, s: 'Category', u: `${r}${c.slug}/`, k: c.intro || '' })),
      ]).replace(/</g, '\\u003c')}</script>
    </div>
  </div>
</header>
${crumbs && showCrumbs ? crumbsHtml(r, crumbs) : ''}
<main id="main">
${body(r)}
</main>
<section class="cta-band"><div class="wrap cta-band__in">
  <div class="cta-band__copy" data-reveal><p class="pill pill--dark">${ic('hand', 'ic ic--xs')}Grow with Sunstar</p><h2>Partner with an established weighing brand.</h2><p>Dealers already in Jammu and Rajasthan. We are adding partners in South India, the North East and every other state.</p>
  <div class="cta-band__btns"><a class="btn btn--red btn--lg" href="${r}become-a-distributor/">Apply for Dealership${ic('arrow', 'ic ic--xs')}</a><a class="btn btn--glass btn--lg" href="${waGeneral}">${ic('wa', 'ic ic--xs')}WhatsApp us</a></div></div>
  <ul class="cta-band__perks" data-stagger>
    <li><span class="chip-ic chip-ic--glass">${ic('layers')}</span><span><strong>Full range</strong>Tabletop to crane scale, one maker</span></li>
    <li><span class="chip-ic chip-ic--glass">${ic('factory')}</span><span><strong>Direct from the manufacturer</strong>Made in Bahadurgarh since ${site.founded}</span></li>
    <li><span class="chip-ic chip-ic--glass">${ic('tools')}</span><span><strong>Spares &amp; service backup</strong>Load cells, PCBs and displays in stock</span></li>
  </ul>
</div></section>
<footer class="site-footer">
  <div class="wrap footer__grid">
    <div class="footer__brand">
      <p class="wordmark"><img class="seal" src="${r}assets/sunstar-seal.webp" alt="" width="44" height="44"><span class="wordmark__text"><img class="wordmark__logo" src="${r}assets/sunstar-wordmark-white.webp" alt="Sunstar Systems" width="600" height="142"><span class="wordmark__tag">Systems · Weighing Scale Manufacturer</span></span></p>
      <p class="footer__note">Weighing machine manufacturer in Bahadurgarh, Haryana, since ${site.founded}. Weighing scales and load cells, dispatched across India.</p>
    </div>
    <div><h2>Quick links</h2><ul><li><a href="${r}products/">Products</a></li><li><a href="${r}clients/">Industries &amp; clients</a></li><li><a href="${r}manufacturing/">Manufacturing</a></li><li><a href="${r}about/">About</a></li><li><a href="${r}become-a-distributor/">Become a distributor</a></li><li><a href="${r}contact/">Contact</a></li><li><a href="${r}experience/">3D walkthrough</a></li></ul></div>
    <div><h2>Products</h2><ul>${categories.map((c) => `<li><a href="${r}${c.slug}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
    <div><h2>Services</h2><ul><li><a href="${r}weighing-machine-bahadurgarh/">Weighing machine in Bahadurgarh</a></li><li><a href="${r}weighing-machine-manufacturer/">Weighing machine manufacturer</a></li><li><a href="${r}weighing-machine-repair-bahadurgarh/">Repair &amp; calibration</a></li><li><a href="${r}pan-india-supply/">Supply across India</a></li></ul></div>
  </div>
  <div class="wrap footer__contact">
    <a href="${tel}"><span class="chip-ic">${ic('phone')}</span><span><strong>${esc(site.phoneDisplay)}</strong>Call, ${esc(site.hours)}</span></a>
    <a href="${waGeneral}"><span class="chip-ic">${ic('wa')}</span><span><strong>WhatsApp</strong>Today’s price, same day</span></a>
    <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(site.name + ', ' + addressLine)}"><span class="chip-ic">${ic('pin')}</span><span><strong>${esc(a.street)}</strong>${esc(a.city)}, ${esc(a.region)} ${esc(a.postal)}</span></a>
  </div>
  <div class="wrap footer__base"><span>© ${site.founded}–${year} ${esc(site.name)}. All rights reserved.</span><span>GSTIN ${esc(site.gstin)}</span></div>
</footer>
<div class="bot" data-bot data-wa="${site.whatsappNumber}" data-tel="${tel}"${product ? ` data-product="${esc(product.name)}" data-product-cat="${product.cat}"` : ''}>
  <div class="bot__nudge" hidden><button class="bot__nudge-open" type="button"><img src="${r}assets/sunstar-seal.webp" alt="" width="32" height="32"><span><strong>How may I help you?</strong>Get today’s price in a few taps.</span></button><button class="bot__nudge-x" type="button" aria-label="Dismiss">×</button></div>
  <button class="bot__launch" type="button" aria-expanded="false" aria-controls="bot-panel"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h.01M12 10h.01M16 10h.01" stroke-linecap="round" stroke-width="2.6"/></svg><span>Ask Sunstar</span></button>
  <section class="bot__panel" id="bot-panel" role="dialog" aria-label="Sunstar assistant" hidden>
    <header class="bot__head"><img src="${r}assets/sunstar-seal.webp" alt="" width="36" height="36"><div><strong>Sunstar assistant</strong><span>Replies on WhatsApp, usually the same day</span></div><button class="bot__close" type="button" aria-label="Close chat">×</button></header>
    <div class="bot__direct"><a href="${waGeneral}" target="_blank" rel="noopener">${ic('wa', 'ic ic--xs')}Message us directly on WhatsApp</a><a href="${tel}">${ic('phone', 'ic ic--xs')}Call</a></div>
    <ol class="bot__log" aria-live="polite"></ol>
    <div class="bot__chips"></div>
    <form class="bot__form"><label class="sr-only" for="bot-in">Your answer</label><input id="bot-in" type="text" autocomplete="off" placeholder="Type your answer"><button type="submit" aria-label="Send">➤</button></form>
  </section>
  <script type="application/json" id="bot-data">${JSON.stringify({
    cats: categories.map((c) => ({ slug: c.slug, short: c.short, name: c.name, items: products.filter((p) => p.cat === c.slug).map((p) => p.name) })),
  }).replace(/</g, '\\u003c')}</script>
</div>
<script src="${r}main.js" defer></script>
</body>
</html>
`;
  const out = join(DIST, path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  sitemap.push(path);
}

// ---------- pages ----------
const CAT_TITLE = {
  'tabletop-scales': 'Tabletop Weighing Machine in Bahadurgarh | Sunstar',
  'price-computing-scales': 'Price Computing Scale in Bahadurgarh | Sunstar',
  'platform-scales': 'Industrial Platform Scales in Bahadurgarh | Sunstar',
  'jewellery-scales': 'Jewellery Weighing Scale in Bahadurgarh | Sunstar',
  'load-cells': 'Load Cells & Weighing Indicators, Bahadurgarh | Sunstar',
  'special-scales': 'Crane & Hanging Scales in Bahadurgarh | Sunstar',
  'automation-instrumentation': 'Weighing Automation & Instrumentation | Sunstar',
};
const hero = prodBy['ss-30'];
const featured = ['ss-30', 'stainless-tabletop', 'sst-30', 'ss-pf100'].map((s) => prodBy[s]);
const PLATE_TONE = { 'bg-cream': 'tone-plain', 'bg-soft': 'tone-plain', 'bg-charcoal': 'tone-plain', 'bg-orange': 'tone-plain' };

// HOME: logo + company details first (no product), then products, then photos
const STRIP = [
  ['tabletop-scales', 'Tabletop', 'ss-30'], ['price-computing-scales', 'Price computing', 'sst-30'], ['platform-scales', 'Platform', 'ss-pf100'],
  ['special-scales', 'Crane', 'ss-cs1000'], ['jewellery-scales', 'Precision', null],
  ['special-scales', 'Livestock', null],
];
page({
  path: '',
  home: true,
  title: 'Weighing Machine Manufacturer in Bahadurgarh | Sunstar Systems',
  desc: 'Weighing machine manufacturer in Bahadurgarh since 1996: tabletop, platform and crane scales, repair and calibration. Price on WhatsApp.',
  schema: [faqLd(faqs.common)],
  body: (r) => `
<section class="hero-x" aria-roledescription="carousel" aria-labelledby="hero-title">
  <div class="hero-x__track" data-carousel tabindex="0" aria-label="Featured">
    ${[
      { bg: 'kissan', k: 'Since ' + site.founded + ' • Made in Bahadurgarh • Repair & calibration', h: 'Weighing solutions<br><em>built for business.</em>', p: 'Digital, platform and industrial weighing scales for retail, manufacturing and logistics.', imgs: ['kissan-platform'], read: [248.5, 1, 'kg'], cta: [`${r}products/`, 'Explore Products'], h1: true },
      { bg: 'ssp50', k: 'SSP-50 to SSP-5000 • 400 mm to 1500 mm platforms', h: 'Industrial platform scales,<br><em>50 kg to 5 tonnes.</em>', p: 'Diamond-plate and stainless platforms, made to your size, calibrated before dispatch.', imgs: ['ssp-50'], read: [46.25, 2, 'kg'], cta: [`${r}platform-scales/`, 'View Platform Scales'] },
      { bg: 'sst30', k: 'Price computing • Tabletop • Jewellery', h: 'Counter scales<br><em>shops trust.</em>', p: 'Price computing scales with pole display, tabletop scales up to 30 kg and precision balances.', imgs: ['sst-30'], read: [12.345, 3, 'kg'], cta: [`${r}price-computing-scales/`, 'View Counter Scales'] },
      { bg: 'crane', k: 'Crane scales • Hanging scales • Load cells', h: 'Heavy weighing,<br><em>up to 5 tonnes.</em>', p: 'Hook-mounted crane scales with bright LED display, built for factories and godowns.', imgs: ['ss-cs1000'], read: [1850, 0, 'kg'], cta: [`${r}special-scales/`, 'View Crane Scales'], hang: true },
    ].map((sl, i) => `<article class="hx" aria-roledescription="slide" aria-label="${i + 1} of 4">
      <img class="hx__bg" src="${r}assets/hero/${sl.bg}.webp" alt="" width="1600" height="900"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">
      <div class="wrap hx__in">
        <div class="hx__copy">
          <p class="pill">${esc(sl.k)}</p>
          <${sl.h1 ? 'h1 id="hero-title"' : 'h2'} class="hx__h">${sl.h}</${sl.h1 ? 'h1' : 'h2'}>
          <p class="hx__p">${esc(sl.p)}</p>
          <div class="hx__btns"><a class="btn btn--red btn--lg" href="${sl.cta[0]}">${sl.cta[1]}${ic('arrow', 'ic ic--xs')}</a><a class="btn btn--glass btn--lg" href="${r}become-a-distributor/">${ic('users', 'ic ic--xs')}Become a Distributor</a></div>
        </div>
        <div class="hx__media${sl.hang ? ' hx__media--hang' : ''}">${sl.imgs.map((sl2) => { const p = prodBy[sl2]; return `<img src="${r}assets/products/${p.img.file}.webp" alt="" width="${p.img.w}" height="${p.img.h}" decoding="async"${i ? ' loading="lazy"' : ''}>`; }).join('')}<div class="readout" aria-hidden="true" translate="no"><span class="readout__dot"></span><span class="readout__val" data-read="${sl.read[0]}" data-dec="${sl.read[1]}">${(0).toFixed(sl.read[1])}</span><span class="readout__u">${sl.read[2]}</span><span class="readout__flag">STABLE</span></div></div>
      </div>
    </article>`).join('\n    ')}
  </div>
  <button class="hx-btn hx-btn--prev" type="button" aria-label="Previous slide" data-prev>${ic('chev', 'ic')}</button>
  <button class="hx-btn hx-btn--next" type="button" aria-label="Next slide" data-next>${ic('chev', 'ic')}</button>
  <div class="hx-dots" role="tablist" aria-label="Choose slide">${[0, 1, 2, 3].map((i) => `<button type="button" role="tab" aria-selected="${!i}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
</section>

<section class="feats" aria-label="Why Sunstar"><div class="wrap"><ul class="feats__row" data-stagger>
  <li><span class="chip-ic">${ic('cal')}</span><p><strong>${year - site.founded}+ Years</strong>Experience</p></li>
  <li><span class="chip-ic">${ic('layers')}</span><p><strong>Multiple</strong>Weighing categories</p></li>
  <li><span class="chip-ic">${ic('gear')}</span><p><strong>Custom</strong>Configurations</p></li>
  <li><span class="chip-ic">${ic('tools')}</span><p><strong>Service &amp;</strong>Spare parts support</p></li>
</ul></div></section>

<section class="sec" aria-labelledby="range-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('layers', 'ic ic--xs')}Our products</p><h2 id="range-title">Explore our product range</h2><p>Made and calibrated in Bahadurgarh. Tap a range for models, specifications and today’s price.</p></header>
  <ul class="range-cards" data-stagger>
    ${[
      ['tabletop-scales', 'stainless-tabletop', 'Tabletop Scale', 'Up to 30 kg'],
      ['price-computing-scales', 'sst-30', 'Price Computing Scale', 'Up to 30 kg'],
      ['platform-scales', 'ssp-50', 'Platform Scale', '50 – 500 kg'],
      ['products/kissan-platform', 'kissan-platform', 'Kisan Platform Scale', '100 – 500 kg'],
      ['products/ss-cs1000', 'ss-cs1000', 'Crane Scale', '500 kg – 5 tonnes'],
    ].map(([u, sl, n, cap]) => { const p = prodBy[sl]; return `<li><a href="${r}${u}/"><span class="range-cards__img">${p.img ? `<img src="${r}assets/products/${p.img.file}-640.webp" alt="" width="${p.img.w}" height="${p.img.h}" loading="lazy" decoding="async">` : `<span class="range-cards__ph"><img src="${r}assets/sunstar-seal.webp" alt="" width="64" height="64" loading="lazy">Photo coming soon</span>`}</span><strong>${n}</strong><span class="range-cards__cap">${cap}</span><span class="range-cards__go">View specifications${ic('arrow', 'ic ic--xs')}</span></a></li>`; }).join('\n    ')}
  </ul>
  <p class="sec__more"><a class="btn btn--line" href="${r}products/">See all ${products.length} models${ic('arrow', 'ic ic--xs')}</a></p>
</div></section>
${reachBlock(r)}

<section class="sec sec--tint" aria-labelledby="clients-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('shield', 'ic ic--xs')}Our clients</p><h2 id="clients-title">Our top clients</h2><p>Brands across steel, glass, food, footwear and pharma that buy from Sunstar and use our service.</p></header>
  <div class="marq" data-marq><ul class="logo-cards">${[0, 1].map((k) => site.clients.map((c) => `<li${k ? ' aria-hidden="true"' : ''}><span class="logo-cards__img">${c.logo ? `<img src="${r}assets/clients/${c.logo}.webp" alt="${k ? '' : esc(c.name)}" width="${c.w}" height="${c.h}" loading="lazy" decoding="async">` : `<span class="client-name">${esc(c.full || c.name)}</span>`}</span><span class="logo-cards__name">${esc(c.name)}</span></li>`).join('')).join('')}</ul></div>
  <ul class="stats" data-stagger>
    <li><strong data-count="${site.founded}">${site.founded}</strong>Founded in Bahadurgarh</li>
    <li><strong data-count="${site.clients.length}">${site.clients.length}</strong>Top clients</li>
    <li><strong data-count="${categories.length}">${categories.length}</strong>Product families</li>
    <li><strong data-count="${products.length}">${products.length}</strong>Models listed</li>
  </ul>
</div></section>

<section class="sec" aria-labelledby="ind-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('factory', 'ic ic--xs')}Industries</p><h2 id="ind-title">Built around your industry</h2><p>The right scale for the counter, the shop floor and the loading bay.</p></header>
  <ul class="ind-x" data-stagger>
    ${INDUSTRIES.slice(0, 4).map(([sl, i, n, d, prod]) => { const p = prodBy[prod]; return `<li><a href="${r}${sl}/"><span class="ind-x__img"><img src="${r}assets/products/${p.img.file}-640.webp" alt="" width="${p.img.w}" height="${p.img.h}" loading="lazy" decoding="async"></span><span class="ind-x__body"><span class="chip-ic">${ic(i)}</span><span><strong>${n}</strong>${d}</span></span></a></li>`; }).join('\n    ')}
  </ul>
</div></section>

<section class="sec sec--tint" aria-labelledby="mfg-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('gear', 'ic ic--xs')}Our manufacturing</p><h2 id="mfg-title">Made in-house, checked before dispatch</h2><p>In-house fabrication, assembly and testing for reliable, consistent weighing.</p></header>
  <ol class="process" data-stagger>
    <li><span class="process__ic">${ic('spark', 'ic ic--lg')}</span><b>1</b><h3>Fabrication</h3><p>Platforms, frames and housings cut and welded to size, from 400 mm to 1500 mm.</p></li>
    <li><span class="process__ic">${ic('chip', 'ic ic--lg')}</span><b>2</b><h3>Assembly</h3><p>Load cells, motherboards and displays fitted and wired in our workshop.</p></li>
    <li><span class="process__ic">${ic('check', 'ic ic--lg')}</span><b>3</b><h3>Testing &amp; calibration</h3><p>Every scale is calibrated with test weights before it leaves.</p></li>
    <li><span class="process__ic">${ic('box', 'ic ic--lg')}</span><b>4</b><h3>Dispatch</h3><p>Packed and sent to every state, or installed on site near Bahadurgarh.</p></li>
  </ol>
  <p class="sec__more"><a class="btn btn--line" href="${r}manufacturing/">Inside our manufacturing${ic('arrow', 'ic ic--xs')}</a></p>
</div></section>

<section class="sec" aria-labelledby="photos-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('pin', 'ic ic--xs')}Inside Sunstar</p><h2 id="photos-title">From our Bahadurgarh shop floor</h2><p>Real photos of scales built, tested and ready to go.</p></header>
  <ul class="gal" data-stagger>${gallery.map((g) => `<li><figure><img src="${r}assets/gallery/${g.file}.webp" width="1000" height="1000" alt="${esc(g.caption)}" loading="lazy" decoding="async"><figcaption>${esc(g.caption)}</figcaption></figure></li>`).join('')}</ul>
</div></section>

${faqBlock(faqs.common)}
<section class="band visit" aria-labelledby="visit-title"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('pin', 'ic ic--xs')}Visit us</p><h2 id="visit-title">Find us in Bahadurgarh</h2><p>${esc(addressLine)}</p></header>
  <iframe class="map visit__map" title="Map to ${esc(site.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(site.name + ', ' + addressLine)}&amp;output=embed"></iframe>
  <p class="sec__more"><a class="btn btn--line" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(site.name + ', ' + addressLine)}" target="_blank" rel="noopener">Get directions${ic('arrow', 'ic ic--xs')}</a></p>
</div></section>`,
});

// PRODUCTS INDEX
page({
  path: 'products/',
  title: 'Weighing Machines & Scales, All Models | Sunstar Bahadurgarh',
  desc: 'Tabletop, price computing, platform and jewellery scales, load cells and crane scales from Sunstar Systems. Get today’s price on WhatsApp.',
  crumbs: [{ name: 'Products', path: 'products/' }],
  schema: [itemListLd(products)],
  body: (r) => `
${pageHead({ h1: 'Weighing scales', lede: `${products.length} models in stock and ${categories.length} product families. Prices change with quantity and delivery, so ask on WhatsApp for today’s price.` })}
<section class="band band--flush catalogue">
  <div class="wrap">
    <div class="chips" role="group" aria-label="Filter by family">
      <button class="chip" type="button" data-filter="all" aria-pressed="true">All</button>
      ${categories.filter((c) => c.hero).map((c) => `<button class="chip" type="button" data-filter="${c.slug}" aria-pressed="false">${esc(c.short)}</button>`).join('\n      ')}
    </div>
    <ul class="grid">
      ${products.map((p) => tile(r, p)).join('\n      ')}
    </ul>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <h2 class="h2">Supplied to order</h2>
    <ul class="cats">
      ${categories.filter((c) => !c.hero).map((c) => `<li class="cat ${PLATE_TONE[c.plate]}"><a href="${r}${c.slug}/"><h3>${esc(c.name)}</h3><p>${esc(c.intro)}</p><span class="textlink">See the range</span></a></li>`).join('\n      ')}
    </ul>
  </div>
</section>
${closing()}`,
});

// CATEGORY PAGES
for (const c of categories) {
  const list = products.filter((p) => p.cat === c.slug);
  const items = [
    [`What is the price of ${c.name.toLowerCase()}?`, `Prices depend on the model, capacity and quantity. Send us the ${c.short.toLowerCase()} you need on WhatsApp and we reply with today’s price.`],
    ...faqs.common.slice(1),
  ];
  page({
    path: `${c.slug}/`,
    title: CAT_TITLE[c.slug] || `${c.name} | Sunstar Bahadurgarh`,
    desc: clip(`${c.name} from Sunstar, weighing machine manufacturer in Bahadurgarh. ${c.intro.split('. ')[0]}. Price on WhatsApp.`),
    crumbs: [{ name: 'Products', path: 'products/' }, { name: c.name, path: `${c.slug}/` }],
    schema: [faqLd(items), ...(list.length ? [itemListLd(list)] : [])],
    body: (r) => `
${pageHead({ h1: esc(c.name), lede: esc(c.intro), cta: `<a class="btn" href="${waProduct(c.name)}">Get today’s price</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
${list.length ? `<section class="band band--flush catalogue"><div class="wrap"><ul class="grid">
      ${list.map((p) => tile(r, p)).join('\n      ')}
    </ul></div></section>` : ''}
${rangesFor('cats', c.slug)}
${c.types ? `<section class="band band--flush"><div class="wrap narrow">
    <h2 class="h3">Types we supply</h2>
    ${typeList(c)}
    <p class="note">We are adding photos of this range. Ask on WhatsApp for pictures, specifications and today’s price.</p>
  </div></section>` : ''}
<section class="band band--tight"><div class="wrap narrow">
    <h2 class="h3">Used in</h2>
    <ul class="pills">${c.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>
  </div></section>
${faqBlock(items)}
${closing()}`,
  });
}

// PRODUCT PAGES
for (const p of products) {
  const c = catBy[p.cat];
  const related = products.filter((x) => x.cat === p.cat && x.slug !== p.slug).concat(products.filter((x) => x.cat !== p.cat)).slice(0, 3);
  const items = [
    [`What is the price of the ${p.name}?`, `The price depends on quantity and delivery location. Message us on WhatsApp and we reply with today’s price for the ${p.name}.`],
    ...faqs.common.slice(1),
  ];
  page({
    product: p,
    path: `products/${p.slug}/`,
    title: `${p.name} | Sunstar Bahadurgarh`.length <= 62 ? `${p.name} | Sunstar Bahadurgarh` : `${p.name} | Sunstar`,
    desc: clip(`${p.name}${capOf(p) ? `, ${capOf(p)}` : ''}. ${p.line} Made by Sunstar, Bahadurgarh. Get today’s price on WhatsApp.`),
    crumbs: [{ name: 'Products', path: 'products/' }, { name: c.name, path: `${c.slug}/` }, { name: p.model || p.name, path: `products/${p.slug}/` }],
    schema: [faqLd(items), productLd(p)],
    ogImage: p.img ? `assets/products/${p.img.file}.webp` : 'assets/og.jpg',
    body: (r) => `
<section class="plate plate--page ${PLATE_TONE[p.plate]}" aria-labelledby="p-title">
  <div class="wrap plate__in">
    ${p.img && REAL[p.img.file] ? `<div class="pgal" data-pgal><div class="pgal__track" tabindex="0" aria-label="${esc(p.name)} photos"><figure class="pgal__slide plate__media">${shot(r, p, { sizes: '(max-width: 760px) 92vw, 55vw', lazy: false })}</figure><figure class="pgal__slide pgal__slide--real"><img src="${r}assets/products/${p.img.file}-real.webp" srcset="${r}assets/products/${p.img.file}-real-640.webp 640w, ${r}assets/products/${p.img.file}-real.webp ${REAL[p.img.file][0]}w" sizes="(max-width: 760px) 92vw, 55vw" width="${REAL[p.img.file][0]}" height="${REAL[p.img.file][1]}" alt="${esc(p.name)}, real photo" loading="lazy" decoding="async"></figure></div><div class="pgal__thumbs"><button type="button" aria-label="Studio photo" aria-current="true"><img src="${r}assets/products/${p.img.file}-640.webp" alt="" width="64" height="64"></button><button type="button" aria-label="Real photo"><img src="${r}assets/products/${p.img.file}-real-640.webp" alt="" width="64" height="64"></button></div></div>` : `<figure class="plate__media">${shot(r, p, { sizes: '(max-width: 760px) 92vw, 55vw', lazy: false })}</figure>`}
    <div class="plate__text">
      <p class="plate__cat">${esc(c.name)}</p>
      <h1 class="plate__name plate__name--page" id="p-title">${esc(p.name)}</h1>
      <p class="plate__desc">${esc(p.desc)}</p>
      ${plateRow(p)}
      ${specTable(p)}
      <div class="actions"><a class="btn${''}" href="${waProduct(p.name)}">Get today’s price</a><a class="textlink" href="${tel}">Call ${esc(site.phoneDisplay)}</a></div>
    </div>
  </div>
</section>
${rangesFor('products', p.slug)}
<section class="band band--tight facts-band">
  <div class="wrap facts">
    <p><strong>Price</strong>Shared on WhatsApp the same day you ask.</p>
    <p><strong>Delivery</strong>Collect from our Bahadurgarh shop, or we dispatch to your city.</p>
    <p><strong>Service</strong>Repair, calibration and spare parts.</p>
  </div>
</section>
<section class="band band--tight"><div class="wrap narrow">
    <h2 class="h3">Used in</h2>
    <ul class="pills">${c.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>
  </div></section>
${faqBlock(items)}
<section class="band catalogue"><div class="wrap">
  <div class="band__head"><h2 class="h2">Related products</h2><a class="textlink" href="${r}${c.slug}/">All ${esc(c.name.toLowerCase())}</a></div>
  <ul class="grid">${related.map((x) => tile(r, x)).join('')}</ul>
</div></section>
${closing()}`,
  });
}

// CLIENTS
page({
  path: 'clients/',
  title: 'Clients & Industries | Sunstar Weighing Machines',
  desc: 'Weighing scales for brands, manufacturers, retailers and warehouses across India. Bulk orders with GST invoice.',
  crumbs: [{ name: 'Clients', path: 'clients/' }],
  body: (r) => `
${pageHead({ h1: 'Clients and industries', lede: 'National brands, factories, warehouses and neighbourhood shops weigh on Sunstar. We supply single scales and bulk orders with a GST invoice.' })}
<section class="band band--flush">
  <div class="wrap">
    <ul class="logo-wall">${site.clients.map((c) => `<li>${c.logo ? `<img src="${r}assets/clients/${c.logo}.webp" alt="${esc(c.name)}" width="${c.w}" height="${c.h}" loading="lazy" decoding="async">` : `<strong class="client-name">${esc(c.full || c.name)}</strong>`}<span>${esc(c.sector)}</span></li>`).join('')}</ul>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <h2 class="h2">Industries we supply</h2>
    <ul class="ind">
      <li><h3>Manufacturing</h3><p>Platform scales, piece counting scales and load cells for production lines and stores.</p><a class="textlink" href="${r}platform-scales/">Platform scales</a></li>
      <li><h3>Grocery and retail</h3><p>Tabletop and price computing scales for counters and supermarkets.</p><a class="textlink" href="${r}price-computing-scales/">Price computing scales</a></li>
      <li><h3>Warehousing and logistics</h3><p>Heavy-duty platform and crane scales for dispatch and inbound.</p><a class="textlink" href="${r}special-scales/">Crane scales</a></li>
      <li><h3>Jewellery</h3><p>Jewellery and precision scales for gold, silver and gems.</p><a class="textlink" href="${r}jewellery-scales/">Jewellery scales</a></li>
      <li><h3>Dairy and food</h3><p>Stainless scales for wash-down counters, milk weighing and kitchens.</p><a class="textlink" href="${r}tabletop-scales/">Tabletop scales</a></li>
      <li><h3>Healthcare</h3><p>Baby, personal and medical scales for clinics and hospitals.</p><a class="textlink" href="${r}special-scales/">Special scales</a></li>
    </ul>
  </div>
</section>
<section class="band tone-dark b2b">
  <div class="wrap b2b__in">
    <h2 class="h2">Bulk and corporate orders</h2>
    <ul><li>GST invoice${site.gstin ? `, GSTIN ${esc(site.gstin)}` : ''}</li><li>Dispatch to several locations across India</li><li>Installation, calibration and annual maintenance</li></ul>
    <a class="btn" href="${wa('Hi Sunstar, we need a bulk / corporate quote for weighing scales')}">Request a bulk quote</a>
  </div>
</section>
${closing()}`,
});

// ABOUT
page({
  path: 'about/',
  title: 'About Sunstar: Weighing Machine Manufacturer Since 1996',
  desc: `Sunstar Systems has 30+ years of experience manufacturing digital weighing scales and industrial weighing solutions in Bahadurgarh, Haryana. Founded and led by CEO ${site.founder}.`,
  crumbs: [{ name: 'About', path: 'about/' }],
  body: (r) => `
<section class="band about-x" aria-labelledby="about-title">
  <div class="wrap about-x__grid">
    <header class="about-x__head" data-reveal>
      <p class="pill pill--light">${ic('shield', 'ic ic--xs')}Since ${site.founded}</p>
      <h1 id="about-title">About Sunstar Systems</h1>
      <p class="about-x__tag">Precision in Measurement. Trust in Every Product.</p>
    </header>
    <div class="about-x__copy" data-reveal>
      <p>Sunstar Systems is an established weighing solutions company with over 30 years of experience in the weighing industry. Built on a foundation of quality, reliability and customer trust, we specialize in manufacturing and supplying a wide range of digital weighing scales and industrial weighing solutions.</p>
      <p>Our product range includes tabletop weighing scales, platform scales, industrial weighing machines, chicken weighing scales, mini scales and customized weighing solutions designed to meet diverse business requirements.</p>
      <p>At Sunstar Systems, we believe that accurate measurement is the foundation of better business decisions. That is why we focus on delivering dependable products, consistent performance and practical solutions that meet the needs of retailers, wholesalers, manufacturers and industrial businesses.</p>
      <p>With a commitment to continuous improvement, product innovation and customer satisfaction, we aim to build long-term relationships and expand our presence across India and international markets.</p>
      <p class="about-x__sign">Sunstar Systems – A Legacy of Trust, Built on Precision.</p>
    </div>
  </div>
</section>
<section class="band founder" aria-labelledby="founder-title">
  <div class="wrap founder__grid">
    <figure class="founder__photo" data-reveal>
      <img src="${r}assets/founder.webp" srcset="${r}assets/founder-560.webp 560w, ${r}assets/founder.webp 1000w" sizes="(max-width: 860px) 90vw, 46vw" width="1000" height="914" alt="Mr. ${esc(site.founder)}, Founder and CEO of Sunstar Systems" loading="lazy" decoding="async">
    </figure>
    <div class="founder__copy" data-reveal>
      <p class="pill pill--dark">${ic('users', 'ic ic--xs')}A message from our Founder &amp; CEO</p>
      <h2 id="founder-title">Mr. ${esc(site.founder)}</h2>
      <p class="founder__role">Founder &amp; CEO, Sunstar Systems</p>
      <p>With a vision to make reliable and quality weighing solutions accessible to businesses, Mr. ${esc(site.founder)} has dedicated his efforts to building Sunstar Systems into a trusted name in the weighing industry.</p>
      <p>His business philosophy is rooted in three fundamental principles: quality products, honest business relationships and customer satisfaction.</p>
      <p>He believes that a successful company is not built merely by selling products, but by earning the trust of customers and standing behind the solutions it provides.</p>
      <p>Under his leadership, Sunstar Systems continues to strengthen its manufacturing capabilities, improve product quality, explore new technologies and expand into new markets.</p>
      <p>His vision is to establish Sunstar Systems as a recognized weighing solutions brand in India and across international markets.</p>
      <ul class="founder__stats">
        <li><strong>${site.founded}</strong><span>Started in Bahadurgarh</span></li>
        <li><strong>30+</strong><span>Years in weighing</span></li>
        <li><strong>All India</strong><span>Supply and dealer network</span></li>
      </ul>
    </div>
  </div>
</section>
<section class="band band--soft" aria-labelledby="facts-title">
  <div class="wrap about">
    <div>
      <h2 class="h2" id="facts-title">Company at a glance</h2>
      <p class="about__lede">Trusted by brands such as Surya Roshni, Parle-G and Relaxo, with dealers in Jammu and Rajasthan and supply across India.</p>
    </div>
    <table class="specs specs--facts">
      <tr><th scope="row">Established</th><td>${site.founded}</td></tr>
      <tr><th scope="row">Founder &amp; CEO</th><td>Mr. ${esc(site.founder)}</td></tr>
      <tr><th scope="row">Location</th><td>${esc(a.city)}, ${esc(a.region)}</td></tr>
      <tr><th scope="row">Supply</th><td>All India, with dealers in Jammu and Rajasthan</td></tr>
      <tr><th scope="row">Rating</th><td>${site.rating.value} out of 5 on ${site.rating.source} (${site.rating.count} ratings)</td></tr>
      <tr><th scope="row">GSTIN</th><td>${esc(site.gstin)}</td></tr>
      <tr><th scope="row">Payment</th><td>Cash, cheque or DD, Visa, Mastercard, RuPay</td></tr>
    </table>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <h2 class="h2">What we do</h2>
    <ul class="ind ind--4">
      <li><h3>Manufacturing</h3><p>Tabletop, price computing, platform, jewellery and crane scales and load cells.</p></li>
      <li><h3>Installation</h3><p>Platform scales set up and tested on site.</p></li>
      <li><h3>Calibration</h3><p>Scales checked and calibrated so every reading is right.</p></li>
      <li><h3>Repair and parts</h3><p>Service for all makes, with load cells, indicators and spares in stock.</p></li>
    </ul>
  </div>
</section>
${closing()}`,
});

// PAN-INDIA
page({
  path: 'pan-india-supply/',
  title: 'Weighing Machine Supplier Across India | Sunstar Systems',
  desc: 'Weighing scales, platform scales and load cells dispatched from Bahadurgarh to every state, including South India, the North East and Jammu & Kashmir.',
  crumbs: [{ name: 'Supply across India', path: 'pan-india-supply/' }],
  body: (r) => `
${pageHead({ h1: 'Weighing scales delivered across India', lede: 'We pack and dispatch weighing scales, platform scales, load cells and indicators to every state. Send your city and the model you need, and we share the price with delivery.', cta: `<a class="btn" href="${wa('Hi Sunstar, I need a scale delivered to (city): ')}">Get price with delivery</a>` })}
<section class="band band--flush">
  <div class="wrap">
    <ul class="regions">${site.regions.map((g) => `<li><h2 class="h3">${esc(g.name)}</h2><p>${esc(g.places)}</p></li>`).join('')}</ul>
    <p class="note">Sunstar has dealers in Jammu and Rajasthan. Ask us on WhatsApp for the dealer nearest you.</p>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <h2 class="h2">How ordering works</h2>
    <ol class="steps">
      <li><h3>Message us on WhatsApp</h3><p>Tell us the model or weight, the quantity and your city.</p></li>
      <li><h3>Get the price</h3><p>We reply with today’s price including delivery.</p></li>
      <li><h3>Pay and get a GST invoice</h3><p>Pay by bank transfer, cheque or card.</p></li>
      <li><h3>Receive your scale</h3><p>Tested, packed and dispatched to your city.</p></li>
    </ol>
  </div>
</section>
${closing()}`,
});

// CONTACT
page({
  path: 'contact/',
  title: 'Contact Sunstar | Weighing Machine Shop in Bahadurgarh',
  desc: clip(`Weighing scale shop near Metro Pillar 804, Vivekanand Nagar, Bahadurgarh. Call ${site.phoneDisplay} or WhatsApp for today’s price.`),
  crumbs: [{ name: 'Contact', path: 'contact/' }],
  body: (r) => `
${pageHead({ h1: 'Contact Sunstar' })}
<section class="band band--flush">
  <div class="wrap contact">
    <dl class="contact__info">
      <dt>Shop</dt>
      <dd><address>${esc(site.name)}<br>${esc(a.street)}<br>${esc(a.city)}, ${esc(a.region)} ${esc(a.postal)}</address></dd>
      <dt>Phone</dt>
      <dd><a href="${tel}">${esc(site.phoneDisplay)}</a></dd>
      <dt>Hours</dt>
      <dd>${esc(site.hours)}</dd>
      <dt>Directions</dt>
      <dd><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(site.name + ', ' + addressLine)}">Open in Google Maps</a></dd>
    </dl>
    <form class="enquiry" data-wa="${site.whatsappNumber}" novalidate>
      <h2 class="h3">Send an enquiry</h2>
      <label>Name<input name="name" autocomplete="name" required></label>
      <label>City<input name="city" autocomplete="address-level2"></label>
      <label>Product
        <select name="product">
          <option value="">Choose a product</option>
          ${products.map((p) => `<option>${esc(p.name)}</option>`).join('')}
          ${categories.filter((c) => !c.hero).map((c) => `<option>${esc(c.name)}</option>`).join('')}
          <option>Repair or calibration</option>
        </select>
      </label>
      <label>Message<textarea name="message" rows="4" placeholder="Capacity, quantity or anything else"></textarea></label>
      <button class="btn" type="submit">Send on WhatsApp</button>
      <p class="note">This opens WhatsApp with your message filled in. Nothing is stored on this website.</p>
    </form>
  </div>
  <div class="wrap"><iframe class="map" title="Map to ${esc(site.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(site.name + ', ' + addressLine)}&amp;output=embed"></iframe></div>
</section>`,
});



// ---------- manufacturing ----------
page({
  path: 'manufacturing/',
  title: 'Weighing Scale Manufacturing in Bahadurgarh | Sunstar Systems',
  desc: clip(`How Sunstar makes weighing scales in Bahadurgarh: fabrication, assembly, testing and calibration, dispatch. Platform sizes 400 to 1500 mm, made to order.`),
  crumbs: [{ name: 'Manufacturing', path: 'manufacturing/' }],
  body: (r) => `
${pageHead({ h1: 'Our manufacturing', lede: `Since ${site.founded}, every Sunstar scale has been fabricated, assembled and calibrated in our Bahadurgarh workshop, then dispatched across India or installed on site.`, cta: `<a class="btn btn--red" href="${waGeneral}">Discuss a custom scale</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
<section class="sec sec--flush"><div class="wrap">
  <ol class="process" data-stagger>
    <li><span class="process__ic">${ic('spark', 'ic ic--lg')}</span><b>1</b><h3>Fabrication</h3><p>Diamond-plate and stainless platforms, frames, pillars and housings cut and welded to size. 600 × 800 mm and above use MS checker plate by default.</p></li>
    <li><span class="process__ic">${ic('chip', 'ic ic--lg')}</span><b>2</b><h3>Assembly</h3><p>Load cells, motherboards and displays fitted and wired. Platforms above 1200 mm get four load cells.</p></li>
    <li><span class="process__ic">${ic('check', 'ic ic--lg')}</span><b>3</b><h3>Testing &amp; calibration</h3><p>Each scale is calibrated with standard test weights and checked across its range before it leaves.</p></li>
    <li><span class="process__ic">${ic('box', 'ic ic--lg')}</span><b>4</b><h3>Dispatch &amp; installation</h3><p>Packed for transport to any state, or installed and levelled on site around Bahadurgarh and West Delhi.</p></li>
  </ol>
</div></section>
<section class="sec sec--tint"><div class="wrap">
  <header class="sec__head" data-reveal><p class="pill pill--light">${ic('pin', 'ic ic--xs')}Shop floor</p><h2>Built and tested here</h2></header>
  <ul class="gal" data-stagger>${gallery.map((g) => `<li><figure><img src="${r}assets/gallery/${g.file}.webp" width="1000" height="1000" alt="${esc(g.caption)}" loading="lazy" decoding="async"><figcaption>${esc(g.caption)}</figcaption></figure></li>`).join('')}</ul>
</div></section>
${Object.values(ranges).map(rangeBlock).join('\n')}
${closing()}`,
});

// ---------- become a distributor ----------
page({
  path: 'become-a-distributor/',
  title: 'Become a Weighing Scale Distributor | Sunstar Systems',
  desc: clip('Become a Sunstar weighing scale dealer or distributor. Full range direct from the manufacturer in Bahadurgarh, with spares and service backup. Apply on WhatsApp.'),
  crumbs: [{ name: 'Become a distributor', path: 'become-a-distributor/' }],
  body: (r) => `
${pageHead({ h1: 'Become a Sunstar distributor', lede: 'Partner with an established weighing scale manufacturer. Sunstar already works with dealers in Jammu and Rajasthan, and is looking for partners in South India, the North East and other states.', cta: `<a class="btn btn--red" href="#apply">Apply for dealership</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
<section class="sec sec--flush"><div class="wrap">
  <ul class="perks" data-stagger>
    <li><span class="chip-ic">${ic('layers')}</span><h3>Full product range</h3><p>Tabletop, price computing, platform, crane and jewellery scales and load cells from one maker.</p></li>
    <li><span class="chip-ic">${ic('factory')}</span><h3>Direct from the manufacturer</h3><p>Made and calibrated in Bahadurgarh since ${site.founded}, with GST invoices and dispatch to your city.</p></li>
    <li><span class="chip-ic">${ic('tools')}</span><h3>Spares and service backup</h3><p>Load cells, motherboards, displays and adaptors, plus repair support for your customers.</p></li>
    <li><span class="chip-ic">${ic('shield')}</span><h3>Brands that trust us</h3><p>Our clients include Surya Roshni, Parle-G, Aqualite, Relaxo and bigbasket.</p></li>
  </ul>
</div></section>
<section class="sec sec--tint" id="apply"><div class="wrap contact">
  <div>
    <h2 class="h2">Dealership, distribution and samples</h2>
    <p class="seo-p">Apply as a dealer or distributor, or ask for a sample unit to check quality first. Fill this in and it opens WhatsApp with your details ready to send. Our team replies with pricing and terms.</p>
    <dl class="contact__info"><dt>Existing dealers</dt><dd>Jammu, Rajasthan</dd><dt>Looking for partners in</dt><dd>South India, North East, and all other states</dd></dl>
  </div>
  <form class="enquiry" data-wa="${site.whatsappNumber}" data-intro="Hi Sunstar, dealer / distributor / sample enquiry." novalidate>
    <h2 class="h3">Your details</h2>
    <fieldset class="seg"><legend>I want to</legend><label><input type="radio" name="type" value="Become a dealer" checked><span>Become a dealer</span></label><label><input type="radio" name="type" value="Become a distributor"><span>Become a distributor</span></label><label><input type="radio" name="type" value="Request a sample"><span>Request a sample</span></label></fieldset>
    <label>Name<input name="name" autocomplete="name" required></label>
    <label>Firm name<input name="firm" autocomplete="organization"></label>
    <label>City and state<input name="city" autocomplete="address-level2" required></label>
    <label>Current business<select name="business"><option value="">Choose one</option><option>Weighing scale dealer</option><option>Electronics / hardware shop</option><option>Industrial supplies</option><option>New business</option><option>Other</option></select></label>
    <label>Mobile<input name="mobile" type="tel" autocomplete="tel" inputmode="tel"></label>
    <label>Message<textarea name="message" rows="3" placeholder="Products you want to sell, expected monthly volume"></textarea></label>
    <button class="btn btn--red" type="submit">Send on WhatsApp</button>
    <p class="note">This opens WhatsApp with your message filled in. Nothing is stored on this website.</p>
  </form>
</div></section>`,
});

// ---------- local SEO landing pages ----------
const areaList = () => `<ul class="pills">${site.localAreas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
const mapEmbed = () => `<iframe class="map" title="Map to ${esc(site.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(site.name + ', ' + addressLine)}&amp;output=embed"></iframe>`;
const napBlock = () => `<address class="nap"><strong>${esc(site.name)}</strong><br>${esc(a.street)}<br>${esc(a.city)}, ${esc(a.district)} district, ${esc(a.region)} ${esc(a.postal)}<br><a href="${tel}">${esc(site.phoneDisplay)}</a> · <a href="${waGeneral}">WhatsApp</a></address>`;

page({
  path: 'weighing-machine-bahadurgarh/',
  title: 'Weighing Machine in Bahadurgarh | Sunstar Systems, Since 1996',
  desc: clip(`Buy a weighing machine in Bahadurgarh from the manufacturer. Digital, platform and crane scales near Metro Pillar 804. Repair, calibration, same-day price on WhatsApp.`),
  crumbs: [{ name: 'Weighing machine in Bahadurgarh', path: 'weighing-machine-bahadurgarh/' }],
  schema: [faqLd(faqs.local)],
  body: (r) => `
${pageHead({ h1: 'Weighing machine in Bahadurgarh', lede: `Sunstar Systems has made and sold weighing machines from Vivekanand Nagar, Bahadurgarh, since ${site.founded}. Come to the shop near Metro Pillar No. 804 to see the scales, or send the weight you need on WhatsApp for today’s price.`, cta: `<a class="btn" href="${waGeneral}">Get today’s price</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
<section class="band band--flush"><div class="wrap seo-cols">
  <div>
    <h2 class="h3">Every kind of weight machine, from one Bahadurgarh shop</h2>
    <p>Shops, factories and warehouses in Bahadurgarh buy from us because the scale is made, calibrated and serviced in the same place. Whether you call it a weighing machine, weight machine, electronic kanta or digital tarazu, we make the right one for the job:</p>
    <ul class="seo-list">
      <li><a href="${r}tabletop-scales/">Tabletop weighing machines</a> for kirana, sweet and grocery counters, up to 30 kg</li>
      <li><a href="${r}price-computing-scales/">Price computing scales</a> with a customer pole display</li>
      <li><a href="${r}platform-scales/">Platform weighing machines</a> from 50 kg to 5 tonnes, including the Kissan model</li>
      <li><a href="${r}special-scales/">Crane and hanging scales</a> up to 5 tonnes</li>
      <li><a href="${r}jewellery-scales/">Jewellery and precision scales</a> for gold, silver and labs</li>
      <li><a href="${r}load-cells/">Load cells, indicators and spare parts</a>, usually in stock</li>
    </ul>
  </div>
  <aside class="seo-card">
    <h2 class="h3">Visit the shop</h2>
    ${napBlock()}
    <p class="note">${esc(site.hours)}</p>
    <p><a class="textlink textlink--chev" href="${r}contact/">Directions and contact</a></p>
  </aside>
</div></section>
<section class="band band--tight"><div class="wrap">
  <h2 class="h3">Areas we cover from Bahadurgarh</h2>
  <p class="seo-p">Sales visits, installation, repair and calibration across Bahadurgarh and nearby towns and industrial areas. For the rest of India we dispatch by transport, with dealers in Jammu and Rajasthan.</p>
  ${areaList()}
</div></section>
<section class="band band--tight catalogue"><div class="wrap">
  <div class="band__head"><h2 class="h2">Popular weighing machines in Bahadurgarh</h2><a class="textlink" href="${r}products/">All products</a></div>
  <ul class="grid">${['ss-30', 'sst-30', 'kissan-platform', 'ss-pf100', 'ssp-50', 'ss-cs1000'].map((sl) => tile(r, prodBy[sl])).join('')}</ul>
</div></section>
<section class="band band--tight"><div class="wrap">${mapEmbed()}</div></section>
${faqBlock(faqs.local)}
${closing()}`,
});

page({
  path: 'weighing-machine-manufacturer/',
  title: 'Weighing Machine Manufacturer in Haryana | Sunstar Systems',
  desc: clip(`Sunstar Systems is a weighing machine manufacturer in Bahadurgarh, Haryana, since ${site.founded}. Electronic tabletop, platform and crane scales, bulk and dealer orders, pan-India dispatch.`),
  crumbs: [{ name: 'Weighing machine manufacturer', path: 'weighing-machine-manufacturer/' }],
  schema: [faqLd(faqs.common.slice(-1).concat([['Do you supply dealers and bulk buyers?', 'Yes. We supply dealers and companies with GST invoices and dispatch across India. We already have dealers in Jammu and Rajasthan.']]))],
  body: (r) => `
${pageHead({ h1: 'Weighing machine manufacturer in Bahadurgarh, Haryana', lede: `Sunstar Systems designs, assembles and calibrates electronic weighing machines in Bahadurgarh. Since ${site.founded} we have supplied shops, factories and national brands such as Surya Roshni, Parle-G, HNG, Aqualite, Relaxo and bigbasket.`, cta: `<a class="btn" href="${wa('Hi Sunstar, I want a bulk / dealer quote for weighing machines')}">Bulk or dealer quote</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
<section class="band band--flush"><div class="wrap">
  <ul class="ind">
    <li><h3>Made in Bahadurgarh</h3><p>Every Sunstar scale is assembled, tested and calibrated in our own workshop before dispatch.</p></li>
    <li><h3>Full range, one maker</h3><p>Tabletop, price computing, platform, crane, pocket and jewellery scales and load cells.</p></li>
    <li><h3>Built to your size</h3><p>Platform scales from 400 × 400 mm to 1500 × 1500 mm, with other sizes made to order.</p></li>
    <li><h3>Dealers and bulk buyers</h3><p>GST invoice, dispatch to several locations, and dealer pricing. Dealers already in Jammu and Rajasthan.</p></li>
    <li><h3>Service after sale</h3><p>Repair, calibration and spare parts for every scale we make, and for other brands too.</p></li>
    <li><h3>Automation too</h3><p>Milk weighing systems, auto filling machines and tensile testing machines.</p></li>
  </ul>
</div></section>
${Object.values(ranges).map(rangeBlock).join('\n')}
<section class="band band--tight"><div class="wrap">
  <h2 class="h3">Weighing machines we manufacture</h2>
  <ul class="cats">${categories.map((c) => `<li class="cat"><a href="${r}${c.slug}/"><h3>${esc(c.name)}</h3><p>${esc(c.intro)}</p><span class="textlink">See the range</span></a></li>`).join('')}</ul>
</div></section>
${closing()}`,
});

page({
  path: 'weighing-machine-repair-bahadurgarh/',
  title: 'Weighing Machine Repair & Calibration in Bahadurgarh | Sunstar',
  desc: clip('Weighing machine repair in Bahadurgarh for all brands: tabletop, platform and crane scales. Calibration, load cells, displays and PCBs in stock. Call or WhatsApp Sunstar.'),
  crumbs: [{ name: 'Weighing machine repair', path: 'weighing-machine-repair-bahadurgarh/' }],
  schema: [faqLd(faqs.repair), { '@type': 'Service', name: 'Weighing machine repair and calibration', serviceType: 'Weighing scale repair', provider: { '@id': business['@id'] }, areaServed: site.localAreas.map((n) => ({ '@type': 'Place', name: n })), url: urlOf('weighing-machine-repair-bahadurgarh/') }],
  body: (r) => `
${pageHead({ h1: 'Weighing machine repair and calibration in Bahadurgarh', lede: 'Scale not switching on, showing the wrong weight or drifting? Bring it to our Bahadurgarh workshop or call us to your site. We repair all makes, not only Sunstar.', cta: `<a class="btn" href="${wa('Hi Sunstar, my weighing machine needs repair. Model / problem: ')}">Book a repair on WhatsApp</a><a class="btn btn--line" href="${tel}">Call ${esc(site.phoneDisplay)}</a>` })}
<section class="band band--flush"><div class="wrap">
  <ul class="ind">
    <li><h3>Not switching on</h3><p>Adaptor, battery, PCB and wiring faults on tabletop and platform scales.</p></li>
    <li><h3>Wrong or unstable reading</h3><p>Load cell replacement, levelling and full recalibration with test weights.</p></li>
    <li><h3>Display and keypad</h3><p>Dead segments, faded displays and broken keys replaced.</p></li>
    <li><h3>Platform and crane scales</h3><p>Damaged platforms, frames, hooks and indicators repaired on site.</p></li>
    <li><h3>Spare parts in stock</h3><p>Load cells, motherboards, displays and adaptors, ready the same day.</p></li>
  </ul>
</div></section>
<section class="band band--tight"><div class="wrap seo-cols">
  <div><h2 class="h3">Areas we service</h2>${areaList()}</div>
  <aside class="seo-card"><h2 class="h3">Workshop</h2>${napBlock()}</aside>
</div></section>
${faqBlock(faqs.repair)}
${closing()}`,
});

// 404 (not in sitemap)
const before = sitemap.length;
page({
  path: '404/',
  title: 'Page not found — Sunstar Systems',
  desc: 'This page does not exist.',
  body: (r) => pageHead({ h1: 'Page not found', lede: 'The page may have moved. Go to the products, or message us on WhatsApp.', cta: `<a class="btn" href="${r}products/">See all products</a><a class="btn btn--line" href="${waGeneral}">WhatsApp us</a>` }),
});
sitemap.length = before;
cpSync(join(DIST, '404/index.html'), join(DIST, '404.html'));

// sitemap + robots
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((p) => `  <url><loc>${urlOf(p)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(DIST, 'llms.txt'), `# ${site.name}

> Weighing machine manufacturer in Bahadurgarh, Haryana, India, since ${site.founded}. Electronic tabletop, price computing, platform, crane, pocket and jewellery scales, load cells, repair and calibration. Dealers in Jammu and Rajasthan; dispatch across India.

- Address: ${addressLine}
- Phone / WhatsApp: ${site.phoneDisplay}
- Prices: on enquiry (WhatsApp)

## Pages
${sitemap.map((p) => `- ${urlOf(p)}`).join('\n')}
`);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /404/\nSitemap: ${site.domain}/sitemap.xml\n`);

console.log(`Built ${sitemap.length} pages -> dist/`);
