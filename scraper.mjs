import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchDeals, detectCategory } from './matcher.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const SOURCES = {
  daddysdeals: { id: 'daddysdeals', name: "Daddy's Deals", short: 'DD', url: 'https://daddysdeals.co.za/', color: '#e11d48' },
  hyperli:     { id: 'hyperli',     name: 'Hyperli',       short: 'HY', url: 'https://hyperli.com/pages/cape-town', color: '#2563eb' },
  wikideals:   { id: 'wikideals',   name: 'WikiDeals',     short: 'WD', url: 'https://wikideals.co.za/', color: '#d97706' },
  fomosa:      { id: 'fomosa',      name: 'FOMO SA',       short: 'FM', url: 'https://fomosa.co.za/', color: '#7c3aed' },
};

function decodeHtml(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&rdquo;/g, '"')
    .replace(/&ldquo;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePrice(str = '') {
  const cleaned = decodeHtml(str);
  const m = cleaned.match(/R\s*([\d,\s]+(?:\.\d{1,2})?)/i);
  if (!m) return null;
  const val = Number(m[1].replace(/[,\s]/g, ''));
  return Number.isFinite(val) && val >= 20 && val <= 100000 ? Math.round(val * 100) / 100 : null;
}

function parseAllPrices(str = '') {
  const cleaned = decodeHtml(str);
  const out = [];
  const re = /R\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 20 && val <= 100000) out.push(Math.round(val * 100) / 100);
  }
  return out;
}

function calcDiscount(price, originalPrice) {
  if (!price || !originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

function normalizeUrl(u = '', base = '') {
  if (!u) return '';
  if (u.startsWith('//')) return 'https:' + u;
  if (u.startsWith('/')) return base.replace(/\/$/, '') + u;
  return u;
}

async function fetchText(url, timeoutMs = 18000, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
        signal: ctrl.signal,
      });
      if (res.status === 429 && attempt < retries) {
        clearTimeout(timer);
        await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt < retries && !/HTTP 404|HTTP 410/.test(e.message)) {
        await new Promise(r => setTimeout(r, 700));
        continue;
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

async function fetchJson(url, timeoutMs = 15000) {
  const text = await fetchText(url, timeoutMs);
  return JSON.parse(text);
}

// 1. DADDY'S DEALS (WooCommerce HTML listings)
function parseDaddysDealsHtml(html) {
  const deals = [];
  const seen = new Set();
  const blocks = html.split(/<figure class="product__thumbnail\b[^>]*">/i).slice(1);

  for (const rawBlock of blocks) {
    const block = rawBlock.slice(0, 3500);
    const linkMatch = block.match(/href="(https:\/\/daddysdeals\.co\.za\/deals\/[^"]+)"/i);
    if (!linkMatch) continue;
    const url = linkMatch[1];
    if (seen.has(url)) continue;

    const titleMatch = block.match(/wc-block-grid__product-title[^>]*>([\s\S]*?)<\/div>/i);
    let title = titleMatch ? decodeHtml(titleMatch[1]) : '';
    title = title.replace(/\s+R\s*[\d,\s]+(?:\.\d{1,2})?(?:\s+R\s*[\d,\s]+(?:\.\d{1,2})?)?(?:\s+Save\s*\d+%)?$/i, '').trim();
    if (!title || title.length < 4) continue;

    const locMatch = block.match(/class="location-card"[^>]*>([\s\S]*?)<\/div>/i);
    const location = locMatch ? decodeHtml(locMatch[1]) : '';

    const imgMatch = block.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
    const image = imgMatch ? normalizeUrl(imgMatch[1], 'https://daddysdeals.co.za') : '';

    const priceBlockMatch = block.match(/wc-block-grid__product-price[^>]*>([\s\S]*?)<\/div>/i);
    const priceHtml = priceBlockMatch ? priceBlockMatch[1] : block;

    const delMatch = priceHtml.match(/<del[^>]*>([\s\S]*?)<\/del>/i);
    const insMatch = priceHtml.match(/<ins[^>]*>([\s\S]*?)<\/ins>/i);

    let price = insMatch ? parsePrice(insMatch[1]) : null;
    let originalPrice = delMatch ? parsePrice(delMatch[1]) : null;

    if (!price) {
      const nums = parseAllPrices(priceHtml);
      if (nums.length >= 2) {
        originalPrice = Math.max(nums[0], nums[1]);
        price = Math.min(nums[0], nums[1]);
      } else if (nums.length === 1) {
        price = nums[0];
      }
    }

    if (!price) continue;
    if (originalPrice && originalPrice <= price) originalPrice = null;

    // Extract vendor if title has " | " or " at "
    let vendor = '';
    const pipeParts = title.split(/\s*\|\s*/);
    if (pipeParts.length >= 2 && pipeParts[0].length <= 45) vendor = pipeParts[0].trim();
    else {
      const atMatch = title.match(/\bat\s+([^–\-|,(]{3,45})/i);
      if (atMatch) vendor = atMatch[1].trim();
    }

    seen.add(url);
    deals.push({
      id: `dd-${Buffer.from(url).toString('base64url').slice(-12)}`,
      source: 'daddysdeals',
      sourceName: "Daddy's Deals",
      title,
      vendor,
      location: location || (url.includes('/cape-town/') ? 'Cape Town' : ''),
      price,
      originalPrice,
      discountPct: calcDiscount(price, originalPrice),
      category: detectCategory(title, url),
      url,
      image,
      region: url.includes('/cape-town/') ? 'Cape Town' : 'South Africa',
    });
  }
  return deals;
}

function detectRegion(text = '', fallback = 'South Africa') {
  const t = String(text).toLowerCase();
  if (/cape[\s-]*town|western[\s-]*cape|bantry|sea point|camps bay|claremont|stellenbosch|franschhoek|paarl|constantia|waterfront|blouberg|table view|durbanville|century city|hout bay|somerset west|hermanus|west coast|milnerton|green point|newlands|gardens|observatory|muizenberg|fish hoek|kalk bay|noordhoek|strand|gordons bay|simon|atlantis|melkbosstrand|tulbagh|montagu|langebaan|jacobsbaai|st helena|paternoster|val du charron|grabouw|elgin|gansbaai|walker bay/.test(t)) {
    return 'Cape Town';
  }
  if (/johannesburg|joburg|jhb|sandton|randburg|roodepoort|fourways|rosebank|bedfordview|midrand|boksburg|benoni|kempton park|germiston|edenvale|bryanston|soweto|linden|greenside|melville|parkhurst|kyalami|muldersdrift|magaliesburg|hartbeespoort|gauteng/.test(t)) {
    return 'Johannesburg';
  }
  if (/pretoria|pta|centurion|tshwane|hatfield|menlyn|waterkloof|brooklyn|silver lakes|irene|faerie glen|montana|akasia|wonderboom|garsfontein/.test(t)) {
    return 'Pretoria';
  }
  if (/durban|dbn|umhlanga|ballito|hillcrest|westville|pinetown|morningside|berea|amanzi|kloof|kwazulu|kzn|pietermaritzburg|drakensberg|midlands|margate|shelly beach|uShaka/.test(t)) {
    return 'Durban';
  }
  return fallback;
}

async function scrapeDaddysDeals() {
  const cities = [
    ['cape-town', 'Cape Town'],
    ['johannesburg', 'Johannesburg'],
    ['durban', 'Durban'],
    ['pretoria', 'Pretoria'],
  ];
  const showcaseUrls = [
    ['https://daddysdeals.co.za/showcase/beauty-spa/', 'South Africa'],
    ['https://daddysdeals.co.za/showcase/food-drink/', 'South Africa'],
    ['https://daddysdeals.co.za/showcase/accommodation/', 'South Africa'],
    ['https://daddysdeals.co.za/showcase/lifestyle-entertainment/', 'South Africa'],
    ['https://daddysdeals.co.za/showcase/online-learning/', 'South Africa'],
  ];
  const map = new Map();
  const errors = [];

  for (const [slug, fallbackRegion] of cities) {
    for (let p = 1; p <= 8; p++) {
      const u = p === 1
        ? `https://daddysdeals.co.za/deals/${slug}/`
        : `https://daddysdeals.co.za/deals/${slug}/page/${p}/`;
      try {
        const html = await fetchText(u, 15000, 0);
        const before = map.size;
        for (const d of parseDaddysDealsHtml(html)) {
          d.region = detectRegion(`${d.url} ${d.location} ${d.title}`, fallbackRegion);
          if (!map.has(d.url)) map.set(d.url, d);
        }
        if (map.size === before && p >= 2) break;
      } catch (e) {
        if (!/HTTP 404|HTTP 410/.test(e.message)) errors.push(`${u}: ${e.message}`);
        break;
      }
    }
  }

  for (const [baseUrl, fallbackRegion] of showcaseUrls) {
    for (let p = 1; p <= 8; p++) {
      const u = p === 1 ? baseUrl : `${baseUrl}page/${p}/`;
      try {
        const html = await fetchText(u, 15000, 0);
        const before = map.size;
        for (const d of parseDaddysDealsHtml(html)) {
          d.region = detectRegion(`${d.url} ${d.location} ${d.title}`, fallbackRegion);
          if (!map.has(d.url)) map.set(d.url, d);
        }
        if (map.size === before && p >= 2) break;
      } catch (e) {
        if (!/HTTP 404|HTTP 410/.test(e.message)) errors.push(`${u}: ${e.message}`);
        break;
      }
    }
  }

  return { deals: [...map.values()], errors };
}

// 2. HYPERLI (Shopify HTML pages)
function parseHyperliHtml(html) {
  const deals = [];
  const seen = new Set();
  const blocks = html.split(/class="product-block\b/i).slice(1);

  for (const rawBlock of blocks) {
    const block = rawBlock.slice(0, 6000);
    const linkMatch = block.match(/href="(\/products\/[^"#?]+)"/i);
    if (!linkMatch) continue;
    const rel = linkMatch[1];
    const url = `https://hyperli.com${rel}`;
    if (seen.has(url)) continue;

    // Title: prefer product-link text, else aria-label
    let title = '';
    const titleDiv = block.match(/class="title"[^>]*>([\s\S]*?)<\/div>/i) ||
                     block.match(/class="product-link[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
    if (titleDiv) title = decodeHtml(titleDiv[1]);
    if (!title || title.length < 4) {
      const aria = block.match(/aria-label="([^"]+)"/i);
      if (aria) title = decodeHtml(aria[1]);
    }
    if (!title || title.length < 4) continue;

    // Image
    let image = '';
    const lazyImg = block.match(/data-lazy-src="([^"]+)"/i);
    const noscriptImg = block.match(/<noscript>[\s\S]*?<img[^>]+src="([^"]+)"/i);
    const plainImg = block.match(/<img[^>]+src="([^"]+)"/i);
    if (lazyImg) image = normalizeUrl(lazyImg[1].replace('{width}', '600'), 'https://hyperli.com');
    else if (noscriptImg) image = normalizeUrl(noscriptImg[1], 'https://hyperli.com');
    else if (plainImg && !plainImg[1].startsWith('data:')) image = normalizeUrl(plainImg[1], 'https://hyperli.com');

    // Prices
    const priceSection = block.match(/class="price\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const priceHtml = priceSection ? priceSection[1] : block;
    const amountMatches = [...priceHtml.matchAll(/class="amount"[^>]*>([\s\S]*?)<\/span>/gi)].map(m => parsePrice(m[1])).filter(Boolean);
    const allPrices = amountMatches.length ? amountMatches : parseAllPrices(priceHtml);
    if (!allPrices.length) continue;

    // Usually Hyperli lists [sale, compare] or [compare, sale] inside .price
    const uniquePrices = [...new Set(allPrices)];
    let price = uniquePrices[0];
    let originalPrice = null;
    if (uniquePrices.length >= 2) {
      price = Math.min(...uniquePrices);
      originalPrice = Math.max(...uniquePrices);
    }

    // Vendor
    let vendor = '';
    const vendorMatch = block.match(/class="vendor"[^>]*>([\s\S]*?)<\/div>/i);
    if (vendorMatch) vendor = decodeHtml(vendorMatch[1]);
    if (!vendor) {
      const atMatch = title.match(/\bat\s+([^–\-|,(]{3,45})/i);
      if (atMatch) vendor = atMatch[1].trim();
    }

    // Location hint
    let location = '';
    const locMatch = title.match(/,\s*([A-Z][a-zA-Z\s]{2,25})$/);
    if (locMatch) location = locMatch[1].trim();

    seen.add(url);
    deals.push({
      id: `hy-${Buffer.from(rel).toString('base64url').slice(-12)}`,
      source: 'hyperli',
      sourceName: 'Hyperli',
      title,
      vendor,
      location: location || 'Cape Town',
      price,
      originalPrice,
      discountPct: calcDiscount(price, originalPrice),
      category: detectCategory(title, ''),
      url,
      image,
      region: 'Cape Town',
    });
  }
  return deals;
}

async function scrapeHyperli() {
  const pages = [
    ['https://hyperli.com/pages/cape-town', 'Cape Town', false],
    ['https://hyperli.com/pages/johannesburg', 'Johannesburg', false],
    ['https://hyperli.com/pages/durban', 'Durban', false],
    ['https://hyperli.com/pages/pretoria', 'Pretoria', false],
    ['https://hyperli.com/collections/cape-town-activities', 'Cape Town', true],
    ['https://hyperli.com/collections/cape-town-beauty-spas', 'Cape Town', true],
    ['https://hyperli.com/collections/cape-town-food-drink', 'Cape Town', true],
    ['https://hyperli.com/collections/cape-town-health-fitness', 'Cape Town', true],
    ['https://hyperli.com/collections/travel-1', 'South Africa', true],
    ['https://hyperli.com/collections/johannesburg-activities', 'Johannesburg', true],
    ['https://hyperli.com/collections/johannesburg-beauty-spas', 'Johannesburg', true],
    ['https://hyperli.com/collections/johannesburg-food-drink', 'Johannesburg', true],
    ['https://hyperli.com/collections/johannesburg-health-fitness', 'Johannesburg', true],
    ['https://hyperli.com/collections/durban-activities', 'Durban', true],
    ['https://hyperli.com/collections/durban-beauty-spas', 'Durban', true],
    ['https://hyperli.com/collections/durban-food-drink', 'Durban', true],
    ['https://hyperli.com/collections/pretoria-activities', 'Pretoria', true],
    ['https://hyperli.com/collections/pretoria-beauty-spas', 'Pretoria', true],
    ['https://hyperli.com/collections/pretoria-food-drink', 'Pretoria', true],
  ];
  const map = new Map();
  const errors = [];

  for (const [baseUrl, region, paginate] of pages) {
    const maxPages = paginate ? 4 : 1;
    for (let p = 1; p <= maxPages; p++) {
      const u = p === 1 ? baseUrl : `${baseUrl}?page=${p}`;
      try {
        const html = await fetchText(u, 15000, 1);
        const before = map.size;
        for (const d of parseHyperliHtml(html)) {
          d.region = detectRegion(`${d.title} ${d.location}`, region);
          if (!d.location || d.location === 'Cape Town') d.location = d.region;
          if (!map.has(d.url)) map.set(d.url, d);
        }
        await new Promise(r => setTimeout(r, 450));
        if (map.size === before && p >= 2) break;
      } catch (e) {
        if (!/HTTP 404|HTTP 410/.test(e.message)) errors.push(`${u}: ${e.message}`);
        break;
      }
    }
  }
  return { deals: [...map.values()], errors };
}

// 3. WIKIDEALS (Magento 2 HTML pages)
function parseWikiDealsHtml(html) {
  const deals = [];
  const seen = new Set();
  const blocks = html.split(/class="product-item-info"/i).slice(1);

  for (const rawBlock of blocks) {
    const block = rawBlock.slice(0, 6000);
    const linkMatch = block.match(/href="(https:\/\/wikideals\.co\.za\/[^"]+\.html)"/i);
    if (!linkMatch) continue;
    const url = linkMatch[1];
    if (seen.has(url)) continue;

    // Title from img alt or product-item-link
    let title = '';
    const linkTitle = block.match(/class="product-item-link"[^>]*>([\s\S]*?)<\/a>/i);
    const altTitle = block.match(/class="product-image-photo"[^>]*alt="([^"]+)"/i);
    if (linkTitle) title = decodeHtml(linkTitle[1]);
    if ((!title || title.length < 4) && altTitle) title = decodeHtml(altTitle[1]);
    if (!title || title.length < 4) continue;

    // Image
    const imgMatch = block.match(/class="product-image-photo"[^>]*src="([^"]+)"/i);
    const image = imgMatch ? normalizeUrl(imgMatch[1], 'https://wikideals.co.za') : '';

    // Business name (often "Location: Vendor Name")
    let vendor = '';
    let location = '';
    const bizMatch = block.match(/class="business-name"[^>]*>([\s\S]*?)<\/span>/i);
    if (bizMatch) {
      const bizText = decodeHtml(bizMatch[1]);
      const colonIdx = bizText.indexOf(':');
      if (colonIdx > 0 && colonIdx < 35) {
        location = bizText.slice(0, colonIdx).trim();
        vendor = bizText.slice(colonIdx + 1).trim();
      } else {
        vendor = bizText;
      }
    }

    // Prices (Magento data-price-amount or Rxx)
    const specialMatch = block.match(/special-price[\s\S]*?data-price-amount="([\d.]+)"/i);
    const oldMatch = block.match(/old-price[\s\S]*?data-price-amount="([\d.]+)"/i);
    const finalMatch = block.match(/data-price-type="finalPrice"[^>]*data-price-amount="([\d.]+)"/i);
    const anyPrice = [...block.matchAll(/data-price-amount="([\d.]+)"/gi)].map(m => Number(m[1])).filter(v => v >= 20 && v <= 100000);

    let price = specialMatch ? Number(specialMatch[1]) : finalMatch ? Number(finalMatch[1]) : null;
    let originalPrice = oldMatch ? Number(oldMatch[1]) : null;

    if (!price && anyPrice.length) {
      price = Math.min(...anyPrice);
      const maxP = Math.max(...anyPrice);
      if (maxP > price) originalPrice = maxP;
    }
    if (!price) {
      const textPrices = parseAllPrices(block);
      if (textPrices.length >= 2) {
        price = Math.min(...textPrices);
        originalPrice = Math.max(...textPrices);
      } else if (textPrices.length === 1) {
        price = textPrices[0];
      }
    }
    if (!price) continue;
    if (originalPrice && originalPrice <= price) originalPrice = null;

    // Discount % label fallback
    let discountPct = calcDiscount(price, originalPrice);
    if (!discountPct) {
      const labelMatch = block.match(/class="product-label onsale"[\s\S]*?class="value"[^>]*>(\d+)%/i);
      if (labelMatch) discountPct = Number(labelMatch[1]);
    }

    seen.add(url);
    const regionText = `${location} ${title}`.toLowerCase();
    const region = /cape|bantry|sea point|camps bay|claremont|stellenbosch|franschhoek|paarl|constantia|waterfront|blouberg|table view|durbanville|century city|hout bay|somerset|hermanus|west coast|milnerton|green point|newlands|gardens|observatory|muizenberg/.test(regionText)
      ? 'Cape Town'
      : 'South Africa';

    deals.push({
      id: `wd-${Buffer.from(url).toString('base64url').slice(-12)}`,
      source: 'wikideals',
      sourceName: 'WikiDeals',
      title,
      vendor,
      location,
      price: Math.round(price * 100) / 100,
      originalPrice: originalPrice ? Math.round(originalPrice * 100) / 100 : null,
      discountPct,
      category: detectCategory(title, vendor),
      url,
      image,
      region,
    });
  }
  return deals;
}

async function scrapeWikiDeals() {
  const cats = [
    'https://wikideals.co.za/eat-out.html',
    'https://wikideals.co.za/spa.html',
    'https://wikideals.co.za/beauty.html',
    'https://wikideals.co.za/travel-deals.html',
    'https://wikideals.co.za/activities.html',
    'https://wikideals.co.za/services.html',
    'https://wikideals.co.za/',
  ];
  const map = new Map();
  const errors = [];

  for (const baseUrl of cats) {
    const isHome = baseUrl.endsWith('/');
    const maxPages = isHome ? 1 : 10;
    for (let p = 1; p <= maxPages; p++) {
      const u = p === 1 ? baseUrl : `${baseUrl}?p=${p}`;
      try {
        const html = await fetchText(u, 20000, 1);
        const before = map.size;
        for (const d of parseWikiDealsHtml(html)) {
          d.region = detectRegion(`${d.location} ${d.title}`, 'South Africa');
          if (!map.has(d.url)) map.set(d.url, d);
        }
        if (!isHome && map.size === before) break;
      } catch (e) {
        errors.push(`${u}: ${e.message}`);
        break;
      }
    }
  }
  return { deals: [...map.values()], errors };
}

// 4. FOMO SA (WooCommerce Store JSON API)
async function scrapeFomoSa() {
  const map = new Map();
  const errors = [];

  for (let page = 1; page <= 15; page++) {
    const url = `https://fomosa.co.za/wp-json/wc/store/v1/products?per_page=100&page=${page}`;
    try {
      const text = await fetchText(url, 25000, 2);
      const items = JSON.parse(text);
      if (!Array.isArray(items) || !items.length) break;

      for (const p of items) {
        const minor = Number(p.prices?.currency_minor_unit ?? 0);
        const div = Math.pow(10, minor);
        const price = p.prices?.price ? Number(p.prices.price) / div : null;
        const reg = p.prices?.regular_price ? Number(p.prices.regular_price) / div : null;
        if (!price || price < 20) continue;
        const originalPrice = reg && reg > price ? reg : null;

        const title = decodeHtml(p.name || '');
        if (!title) continue;

        const cats = (p.categories || []).map(c => decodeHtml(c.name || '')).filter(Boolean);
        const rawCat = cats.join(' ');
        const isCape = /cape town|western cape|stellenbosch|franschhoek|paarl|hermanus|winelands/i.test(`${rawCat} ${title}`);

        // Vendor hint: pipe prefix or non-generic category
        let vendor = '';
        const pipeParts = title.split(/\s*\|\s*/);
        if (pipeParts.length >= 2 && pipeParts[0].length <= 45) vendor = pipeParts[0].trim();
        else {
          const generic = /^(activities|accommodation|food|beauty|spa|wellness|cape town|jhb|durban|pretoria|gauteng|team building|tlc|uncategorized|vouchers|deals|getaways|experiences|restaurants|package|offers|fomo|all deals|south africa|health|lifestyle|adventure|romantic|kids|family|online|national|sale|featured|new)/i;
          const merchantCat = cats.find(c => c.length >= 3 && c.length <= 40 && !generic.test(c) && !/deals|voucher|offer|fomo/i.test(c));
          if (merchantCat) vendor = merchantCat;
        }

        const link = p.permalink;
        if (!link || map.has(link)) continue;
        const region = detectRegion(`${rawCat} ${title}`, 'South Africa');

        map.set(link, {
          id: `fm-${p.id}`,
          source: 'fomosa',
          sourceName: 'FOMO SA',
          title,
          vendor,
          location: region !== 'South Africa' ? region : '',
          price: Math.round(price * 100) / 100,
          originalPrice: originalPrice ? Math.round(originalPrice * 100) / 100 : null,
          discountPct: calcDiscount(price, originalPrice),
          category: detectCategory(title, rawCat),
          url: link,
          image: p.images?.[0]?.src || '',
          region,
        });
      }
    } catch (e) {
      errors.push(`${url}: ${e.message}`);
      break;
    }
  }
  return { deals: [...map.values()], errors };
}

export async function runSync({ log = true } = {}) {
  const startedAt = new Date().toISOString();
  if (log) console.log('Fetching live deals from all 4 South African deal sites...');

  const [dd, hl, wk, fm] = await Promise.all([
    scrapeDaddysDeals(),
    scrapeHyperli(),
    scrapeWikiDeals(),
    scrapeFomoSa(),
  ]);

  const rawDeals = [...dd.deals, ...hl.deals, ...wk.deals, ...fm.deals];
  const { deals, matches } = matchDeals(rawDeals);

  const stats = {
    totalDeals: deals.length,
    bySource: {
      daddysdeals: dd.deals.length,
      hyperli: hl.deals.length,
      wikideals: wk.deals.length,
      fomosa: fm.deals.length,
    },
    totalMatches: matches.length,
    threePlusMatches: matches.filter(m => m.siteCount >= 3).length,
    fourMatches: matches.filter(m => m.siteCount >= 4).length,
    matchesWithPriceDiff: matches.filter(m => m.savingsAmount > 0).length,
    maxSavingsAmount: matches.reduce((mx, m) => Math.max(mx, m.savingsAmount), 0),
    avgSpreadPct: matches.length
      ? Math.round(matches.reduce((s, m) => s + m.savingsPct, 0) / matches.length)
      : 0,
    errors: {
      daddysdeals: dd.errors,
      hyperli: hl.errors,
      wikideals: wk.errors,
      fomosa: fm.errors,
    },
  };

  const payload = {
    lastSynced: new Date().toISOString(),
    startedAt,
    sources: SOURCES,
    stats,
    matches,
    deals,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(path.join(DATA_DIR, 'snapshot.json'), JSON.stringify(payload, null, 2));

  if (log) {
    console.log('\n=== SYNC COMPLETE ===');
    console.log(`Daddy's Deals: ${dd.deals.length} deals (${dd.errors.length} errors)`);
    console.log(`Hyperli:       ${hl.deals.length} deals (${hl.errors.length} errors)`);
    console.log(`WikiDeals:     ${wk.deals.length} deals (${wk.errors.length} errors)`);
    console.log(`FOMO SA:       ${fm.deals.length} deals (${fm.errors.length} errors)`);
    console.log(`TOTAL:         ${deals.length} deals`);
    console.log(`MATCHED:       ${matches.length} cross-site deals (${stats.matchesWithPriceDiff} with price differences!)`);
    console.log(`3+ SITES:      ${stats.threePlusMatches} | 4 SITES: ${stats.fourMatches}`);
    console.log(`MAX SAVINGS:   R${stats.maxSavingsAmount}`);
    if (matches.length) {
      console.log('\nTop 8 cross-site matches:');
      for (const m of matches.slice(0, 8)) {
        const prices = m.offers.map(o => `${o.sourceName}=R${o.price}`).join(' | ');
        console.log(`  [${m.confidence} ${m.matchScore}%] ${m.title.slice(0, 58)} -> ${prices} (Save R${m.savingsAmount})`);
      }
    }
  }

  return payload;
}

// Run directly via CLI
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSync().catch(err => {
    console.error('Sync failed:', err);
    process.exit(1);
  });
}
