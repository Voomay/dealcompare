const SOURCE_META = {
  daddysdeals: {
    name: "Daddy's Deals",
    short: 'DD',
    color: '#e11d48',
    url: 'https://daddysdeals.co.za/',
    logo: 'https://www.google.com/s2/favicons?domain=daddysdeals.co.za&sz=128',
  },
  hyperli: {
    name: 'Hyperli',
    short: 'HY',
    color: '#2563eb',
    url: 'https://hyperli.com/pages/cape-town',
    logo: 'https://hyperli.com/cdn/shop/files/hyperli-logogram.png?v=1676032658',
  },
  wikideals: {
    name: 'WikiDeals',
    short: 'WD',
    color: '#d97706',
    url: 'https://wikideals.co.za/',
    logo: 'https://wikideals.co.za/media/favicon/websites/1/favicon.png',
  },
  fomosa: {
    name: 'FOMO SA',
    short: 'FM',
    color: '#7c3aed',
    url: 'https://fomosa.co.za/',
    logo: 'https://fomosa.co.za/wp-content/uploads/2020/02/cropped-Fomo-favicon-19-1-300x300.png',
  },
};

function siteLogoHtml(meta, sizeClass = '') {
  if (!meta.logo) {
    return `<span class="source-dot ${sizeClass}" style="background:${meta.color}">${esc(meta.short)}</span>`;
  }
  return `
    <span class="source-logo-wrap ${sizeClass}" style="--site-color:${meta.color}">
      <img src="${esc(meta.logo)}" alt="${esc(meta.name)}" loading="lazy"
           onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
      <span class="source-logo-fallback" style="background:${meta.color};display:none">${esc(meta.short)}</span>
    </span>
  `;
}

function loadFavSet(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveFavSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {}
}

const HEART_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
const SHARE_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;

const state = {
  data: null,
  tab: 'matches',
  matchLayout: localStorage.getItem('dc-match-layout-v2') || 'grid',
  allDealsLimit: 48,
  selectedIds: new Set(),
  favMatches: loadFavSet('dc-fav-matches'),
  favDeals: loadFavSet('dc-fav-deals'),
  spotlightIdx: 0,
  spotlightTimer: null,
  sharedTargetId: null,
};

function cornerActionsHtml(kind, id, title = '', priceText = '') {
  const isFav = kind === 'match' ? state.favMatches.has(id) : state.favDeals.has(id);
  return `
    <div class="card-corner-actions">
      <button class="card-icon-btn ${isFav ? 'is-fav' : ''}" type="button" data-fav-kind="${kind}" data-fav-id="${esc(id)}" title="${isFav ? 'Remove from saved' : 'Save deal'}" aria-label="${isFav ? 'Remove from saved' : 'Save deal'}" aria-pressed="${isFav}">
        ${HEART_SVG}
      </button>
      <button class="card-icon-btn" type="button" data-share-kind="${kind}" data-share-id="${esc(id)}" data-share-title="${esc(title)}" data-share-price="${esc(priceText)}" title="Share deal" aria-label="Share deal">
        ${SHARE_SVG}
      </button>
    </div>
  `;
}

let _currentShare = null;

function openShareModal(kind, id, title, priceText) {
  const param = kind === 'match' ? `deal=${encodeURIComponent(id)}` : `item=${encodeURIComponent(id)}`;
  const shareUrl = `${window.location.origin}${window.location.pathname}?${param}`;
  const shareText = priceText ? `${title} — ${priceText} on DealCompare SA` : `${title} on DealCompare SA`;
  _currentShare = { url: shareUrl, text: shareText, title: 'DealCompare SA' };

  el('shareDealTitle').textContent = title || 'DealCompare SA Deal';
  el('shareDealPrice').textContent = priceText || '';
  el('shareUrlInput').value = shareUrl;
  el('shareCopyBtn').textContent = 'Copy Link';

  el('shareWaBtn').href = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  el('shareFbBtn').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  el('shareXBtn').href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  el('shareMailBtn').href = `mailto:?subject=${encodeURIComponent(`Check out this deal: ${title}`)}&body=${encodeURIComponent(`${shareText}\n\nView it here: ${shareUrl}`)}`;

  el('shareNativeBtn')?.classList.toggle('hidden', typeof navigator.share !== 'function');
  el('shareModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeShareModal() {
  const modal = el('shareModal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

const el = (id) => document.getElementById(id);

function fmtZar(val) {
  if (val == null || !Number.isFinite(Number(val))) return '—';
  const n = Number(val);
  return 'R' + (Number.isInteger(n) ? n.toLocaleString('en-ZA') : n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, ms = 3200) {
  const t = el('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), ms);
}

function transferAttrs(url, source, sourceName, title = '', price = null) {
  const priceStr = price != null && Number.isFinite(Number(price)) ? fmtZar(price) : '';
  return `href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-transfer-url="${esc(url)}" data-transfer-source="${esc(source || '')}" data-transfer-name="${esc(sourceName || '')}" data-transfer-title="${esc(title)}" data-transfer-price="${esc(priceStr)}"`;
}

function openTransferModal({ url, source, sourceName, title, price }) {
  const meta = SOURCE_META[source] || { name: sourceName || 'the deal site', short: (sourceName || '?').slice(0, 2).toUpperCase(), color: '#c0f11c' };
  const name = meta.name || sourceName || 'the deal site';

  const partnerImg = el('transferPartnerImg');
  const partnerDot = el('transferPartnerDot');
  partnerDot.textContent = meta.short || name.slice(0, 2).toUpperCase();
  partnerDot.style.background = meta.color || '#c0f11c';
  if (meta.logo) {
    partnerImg.src = meta.logo;
    partnerImg.alt = name;
    partnerImg.style.display = 'block';
    partnerDot.style.display = 'none';
    partnerImg.onerror = () => {
      partnerImg.style.display = 'none';
      partnerDot.style.display = 'grid';
    };
  } else {
    partnerImg.style.display = 'none';
    partnerDot.style.display = 'grid';
  }
  el('transferPartnerName').textContent = name;
  el('transferSiteHeading').textContent = name;
  el('transferSiteInline').textContent = name;
  el('transferBtnSite').textContent = name;
  el('transferConfirmBtn').setAttribute('href', url);

  const preview = el('transferDealPreview');
  if (title || price) {
    el('transferDealTitle').textContent = title || '';
    el('transferDealPrice').textContent = price || '';
    preview.classList.remove('hidden');
  } else {
    preview.classList.add('hidden');
  }

  el('transferModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  el('transferConfirmBtn').focus();
}

function closeTransferModal() {
  const modal = el('transferModal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

function updateTopbarHeightVar() {
  const topbar = document.querySelector('.topbar');
  if (!topbar) return;
  document.documentElement.style.setProperty('--topbar-h', `${Math.ceil(topbar.getBoundingClientRect().height)}px`);
}

function formatRelativeTime(iso) {
  if (!iso) return 'Not synced yet';
  const d = new Date(iso);
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Synced just now';
  if (diffMin < 60) return `Synced ${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `Synced ${diffHr}h ago`;
  return `Synced ${d.toLocaleDateString('en-ZA')} ${d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}`;
}

function renderSummary() {
  const d = state.data;
  if (!d) return;
  const s = d.stats || {};

  el('syncMeta').textContent = formatRelativeTime(d.lastSynced);
  el('kpiTotalDeals').textContent = (s.totalDeals || 0).toLocaleString('en-ZA');
  el('kpiMatches').textContent = (s.totalMatches || 0).toLocaleString('en-ZA');
  el('kpiMatchesFoot').textContent = s.threePlusMatches
    ? `${s.threePlusMatches} found on 3+ sites`
    : 'Deals found on 2+ sites';
  el('kpiDiffs').textContent = (s.matchesWithPriceDiff || 0).toLocaleString('en-ZA');
  el('kpiAvgSpread').textContent = `Avg spread: ${s.avgSpreadPct || 0}%`;
  el('kpiMaxSave').textContent = s.maxSavingsAmount ? fmtZar(s.maxSavingsAmount) : 'R0';

  // Hero stats
  if (el('heroDealsCount')) el('heroDealsCount').textContent = (s.totalDeals || 0).toLocaleString('en-ZA');
  if (el('heroMatchesCount')) el('heroMatchesCount').textContent = (s.totalMatches || 0).toLocaleString('en-ZA');
  if (el('heroMaxSave')) el('heroMaxSave').textContent = 'R1 500';
  if (el('footerStatsText')) el('footerStatsText').textContent = `${(s.totalDeals || 0).toLocaleString('en-ZA')} deals · ${s.totalMatches || 0} cross-site matches`;
  renderHeroSpotlight();

  el('tabMatchesCount').textContent = (d.matches || []).length;
  el('tabAllCount').textContent = (d.deals || []).length;
  el('tabCustomCount').textContent = state.selectedIds.size;
  const savedTotal = state.favMatches.size + state.favDeals.size;
  if (el('tabSavedCount')) el('tabSavedCount').textContent = savedTotal;
  if (el('navSavedCount')) el('navSavedCount').textContent = savedTotal;
  const mbnBadge = el('mbnSavedCount');
  if (mbnBadge) {
    mbnBadge.textContent = savedTotal;
    mbnBadge.classList.toggle('hidden', savedTotal === 0);
  }

  const strip = el('sourceStrip');
  const activeSite = el('siteFilter')?.value || 'ALL';
  strip.innerHTML = Object.entries(SOURCE_META).map(([id, meta]) => {
    const count = s.bySource?.[id] ?? 0;
    const isActive = state.tab === 'all' && activeSite === id;
    return `
      <button class="source-pill ${isActive ? 'active' : ''}" type="button" data-filter-source="${id}" aria-pressed="${isActive}">
        <span class="source-pill-left">
          ${siteLogoHtml(meta, 'lg')}
          <span class="source-name">${esc(meta.name)}</span>
        </span>
        <span class="source-count">${count} deals</span>
      </button>
    `;
  }).join('');
}

function getSpotlightPool() {
  const matches = state.data?.matches || [];
  return matches
    .filter((m) => m.savingsAmount > 0)
    .sort((a, b) => b.savingsAmount - a.savingsAmount || b.siteCount - a.siteCount);
}

function startSpotlightRotation() {
  clearInterval(state.spotlightTimer);
  const pool = getSpotlightPool();
  if (pool.length <= 1) return;
  state.spotlightTimer = setInterval(() => {
    const currentPool = getSpotlightPool();
    if (currentPool.length <= 1) return;
    state.spotlightIdx = (state.spotlightIdx + 1) % currentPool.length;
    renderHeroSpotlight(true);
  }, 30000);
}

function renderHeroSpotlight(animate = false) {
  const spot = el('heroSpotlight');
  if (!spot) return;
  const pool = getSpotlightPool();
  if (!pool.length) {
    clearInterval(state.spotlightTimer);
    spot.innerHTML = `
      <div class="spotlight-label">Top saving spotted</div>
      <div class="spotlight-loading">Click "Refresh Live Deals" to compare prices.</div>
    `;
    return;
  }

  if (state.spotlightIdx >= pool.length) state.spotlightIdx = 0;
  const top = pool[state.spotlightIdx];
  const lowOffer = top.offers[0];
  const highOffer = top.offers[top.offers.length - 1];
  const lowMeta = SOURCE_META[lowOffer.source] || { name: lowOffer.sourceName, color: '#c0f11c' };
  const highMeta = SOURCE_META[highOffer.source] || { name: highOffer.sourceName, color: '#64748b' };

  spot.innerHTML = `
    <div class="spotlight-inner ${animate ? 'spotlight-fade' : ''}">
      <div class="spotlight-top-row">
        <span class="spotlight-label">Top saving spotted</span>
        <span class="spotlight-save-pill">Save ${fmtZar(top.savingsAmount)} (${top.savingsPct}%)</span>
      </div>
      ${top.image ? `<div class="spotlight-img-wrap"><img src="${esc(top.image)}" alt="${esc(top.title)}" loading="eager" onerror="this.parentElement.remove()" /></div>` : ''}
      <h3 class="spotlight-title">${esc(top.title)}</h3>
      <div class="spotlight-compare">
        <div class="spotlight-row best">
          <span class="spotlight-site">${siteLogoHtml(lowMeta, 'sm')}<span>${esc(lowMeta.name)}</span></span>
          <strong class="spotlight-price">${fmtZar(lowOffer.price)}</strong>
        </div>
        <div class="spotlight-row">
          <span class="spotlight-site">${siteLogoHtml(highMeta, 'sm')}<span>${esc(highMeta.name)}</span></span>
          <span class="spotlight-price old">${fmtZar(highOffer.price)}</span>
        </div>
      </div>
      <a class="btn btn-emerald btn-sm spotlight-btn" ${transferAttrs(lowOffer.url, lowOffer.source, lowMeta.name, top.title, lowOffer.price)}>Get Deal ↗</a>
    </div>
  `;

  if (!state.spotlightTimer && pool.length > 1) {
    startSpotlightRotation();
  }
}

function getFilters() {
  return {
    q: el('searchInput').value.trim().toLowerCase(),
    cat: el('categoryFilter').value,
    region: el('regionFilter').value,
    site: el('siteFilter').value,
    minSites: el('minSitesFilter').value,
    sort: el('sortSelect').value,
  };
}

function renderMatches() {
  const list = el('matchesList');
  list.classList.toggle('is-grid', state.matchLayout === 'grid');
  const matches = state.data?.matches || [];
  const f = getFilters();

  let filtered = matches.filter((m) => {
    if (f.cat !== 'ALL' && m.category !== f.cat) return false;
    if (f.region !== 'ALL' && !m.offers.some(o => o.region === f.region)) return false;
    if (f.minSites === '3' && m.siteCount < 3) return false;
    if (f.minSites === 'diff' && m.savingsAmount <= 0) return false;
    if (f.q) {
      const hay = `${m.title} ${m.vendor} ${m.location} ${m.category} ${m.offers.map(o => `${o.title} ${o.vendor} ${o.sourceName}`).join(' ')}`.toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (f.sort === 'savings') return b.savingsAmount - a.savingsAmount || b.siteCount - a.siteCount;
    if (f.sort === 'spread') return b.savingsPct - a.savingsPct || b.savingsAmount - a.savingsAmount;
    if (f.sort === 'sites') return b.siteCount - a.siteCount || b.savingsAmount - a.savingsAmount;
    if (f.sort === 'price-asc') return a.lowestPrice - b.lowestPrice;
    if (f.sort === 'price-desc') return b.lowestPrice - a.lowestPrice;
    if (f.sort === 'confidence') return b.matchScore - a.matchScore || b.savingsAmount - a.savingsAmount;
    return 0;
  });

  if (!filtered.length) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>No matching comparisons found</h3>
        <p>Try clearing your filters, switching to "All Deals" to compare manually, or clicking "Refresh Live Deals".</p>
      </div>`;
    return;
  }

  const renderMatchCard = (m, stackRank = 0) => {
    const confClass = m.confidence === 'Exact' ? 'pill-conf-exact' : m.confidence === 'High' ? 'pill-conf-high' : 'pill-conf-likely';
    const hasDiff = m.savingsAmount > 0;
    const isStacked = stackRank > 0;
    const stackStyle = isStacked ? `style="--stack-i:${stackRank - 1}" data-stack-rank="${stackRank}"` : '';

    const offersHtml = m.offers.map((o) => {
      const meta = SOURCE_META[o.source] || { name: o.sourceName, short: '?', color: '#475569' };
      const diff = Math.round((o.price - m.lowestPrice) * 100) / 100;
      const isCheapest = diff === 0 && hasDiff;
      const deltaClass = isCheapest ? 'best' : diff > 0 ? 'more' : 'equal';
      const deltaLabel = isCheapest ? 'Cheapest' : diff > 0 ? `+${fmtZar(diff)}` : 'Same price';

      return `
        <div class="offer-row ${isCheapest ? 'cheapest' : ''}">
          <div class="offer-site">
            ${siteLogoHtml(meta)}
            <span class="offer-site-name">${esc(meta.name)}</span>
          </div>
          <div class="offer-title" title="${esc(o.title)}">${esc(o.title)}</div>
          <div class="offer-price-col">
            <span class="offer-price">${fmtZar(o.price)}</span>
            ${o.originalPrice ? `<span class="offer-orig">${fmtZar(o.originalPrice)}</span>` : ''}
          </div>
          <span class="offer-delta ${deltaClass}">${deltaLabel}</span>
          <a class="btn btn-primary btn-sm" ${transferAttrs(o.url, o.source, meta.name, o.title || m.title, o.price)}>Get Deal ↗</a>
        </div>
      `;
    }).join('');

    return `
      <article class="match-card" id="match-card-${esc(m.id)}" ${stackStyle}>
        <div class="match-media">
          ${m.image
            ? `<img src="${esc(m.image)}" alt="${esc(m.title)}" loading="lazy" onerror="this.remove()" />`
            : `<div class="match-media-placeholder">No image</div>`
          }
          <div class="match-media-badges">
            ${isStacked ? `<span class="sticky-rank-badge">#${stackRank}${stackRank === 1 ? ' Top Deal' : ''}</span>` : ''}
            <span class="pill pill-dark">${m.siteCount} sites</span>
            <span class="pill ${confClass}">${esc(m.confidence)} ${m.matchScore}%</span>
          </div>
          ${cornerActionsHtml('match', m.id, m.title, `from ${fmtZar(m.lowestPrice)}`)}
        </div>
        <div class="match-body">
          ${isStacked ? `
            <div class="sticky-card-tab">
              <span class="sticky-card-tab-text">Top ${Math.min(5, filtered.length)} Pick · #${stackRank}</span>
            </div>
          ` : ''}
          <div class="match-head">
            <div style="min-width:0">
              <h2 class="match-title">${esc(m.title)}</h2>
              <div class="match-meta">
                <span class="pill pill-cat">${esc(m.category)}</span>
                ${m.variation ? `<span class="pill pill-var">${esc(m.variation)}</span>` : ''}
                ${m.vendor ? `<span>${esc(m.vendor)}</span>` : ''}
                ${m.location ? `<span>· ${esc(m.location)}</span>` : ''}
              </div>
            </div>
            <div class="savings-box ${hasDiff ? '' : 'same'}">
              <div class="savings-label">${hasDiff ? `Save on ${esc(m.cheapestSourceName)}` : 'Price spread'}</div>
              <div class="savings-amount">${hasDiff ? `${fmtZar(m.savingsAmount)} (${m.savingsPct}%)` : 'Identical'}</div>
            </div>
          </div>
          <div class="offers-list">${offersHtml}</div>
          ${m.reason ? `<div class="match-reason">Match signal: ${esc(m.reason)}</div>` : ''}
        </div>
      </article>
    `;
  };

  if (state.matchLayout === 'list' && filtered.length >= 2) {
    const topFive = filtered.slice(0, 5);
    const rest = filtered.slice(5);

    const CAT_ORDER = [
      { key: 'Accommodation', label: 'Accommodation & Travel' },
      { key: 'Spa & Beauty', label: 'Spa & Beauty' },
      { key: 'Food & Drink', label: 'Food & Drink' },
      { key: 'Activities & Lifestyle', label: 'Activities & Adventures' },
      { key: 'Other', label: 'More Deals' },
    ];

    let restHtml = '';
    if (rest.length) {
      if (f.cat === 'ALL') {
        const grouped = new Map();
        for (const m of rest) {
          const k = m.category || 'Other';
          if (!grouped.has(k)) grouped.set(k, []);
          grouped.get(k).push(m);
        }
        restHtml = CAT_ORDER
          .filter(c => grouped.has(c.key))
          .map(c => {
            const items = grouped.get(c.key);
            return `
              <section class="match-cat-section">
                <div class="match-cat-header">
                  <div class="match-cat-title-wrap">
                    <h3 class="match-cat-title">${esc(c.label)}</h3>
                    <span class="match-cat-count">${items.length}</span>
                  </div>
                  <span class="match-cat-swipe-hint">Swipe →</span>
                </div>
                <div class="matches-rest match-cat-row">
                  ${items.map((m) => renderMatchCard(m, 0)).join('')}
                </div>
              </section>
            `;
          }).join('');
      } else {
        restHtml = `
          <div class="matches-rest-header">
            <span>More Comparisons (${rest.length})</span>
          </div>
          <div class="matches-rest">
            ${rest.map((m) => renderMatchCard(m, 0)).join('')}
          </div>
        `;
      }
    }

    list.innerHTML = `
      <div class="sticky-deck-header">
        <span class="sticky-deck-label"><span class="sticky-deck-dot" aria-hidden="true"></span>Top ${topFive.length} Deals — Stacked View</span>
        <span class="sticky-deck-hint">Scroll to stack each deal over the previous one</span>
      </div>
      <div class="sticky-deck">
        ${topFive.map((m, idx) => renderMatchCard(m, idx + 1)).join('')}
      </div>
      ${restHtml}
    `;
    return;
  }

  list.innerHTML = filtered.map((m) => renderMatchCard(m, 0)).join('');
}

function renderAllDeals() {
  const grid = el('allDealsGrid');
  const deals = state.data?.deals || [];
  const f = getFilters();

  let filtered = deals.filter((d) => {
    if (f.cat !== 'ALL' && d.category !== f.cat) return false;
    if (f.region !== 'ALL' && d.region !== f.region) return false;
    if (f.site !== 'ALL' && d.source !== f.site) return false;
    if (f.q) {
      const hay = `${d.title} ${d.vendor} ${d.location} ${d.sourceName} ${d.category}`.toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    return true;
  });

  if (f.sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
  else if (f.sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  else filtered.sort((a, b) => (b.discountPct || 0) - (a.discountPct || 0));

  const visible = filtered.slice(0, state.allDealsLimit);
  const remaining = Math.max(0, filtered.length - visible.length);
  const loadMoreBtn = el('loadMoreBtn');
  loadMoreBtn.classList.toggle('hidden', remaining === 0);
  if (remaining > 0) {
    loadMoreBtn.textContent = `Load more deals (${remaining.toLocaleString('en-ZA')} remaining)`;
  }

  if (!visible.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>No deals match your filters</h3><p>Try widening your search or selecting another category.</p></div>`;
    return;
  }

  grid.innerHTML = visible.map((d) => {
    const meta = SOURCE_META[d.source] || { name: d.sourceName, color: '#475569' };
    const selected = state.selectedIds.has(d.id);
    return `
      <article class="deal-card" id="deal-card-${esc(d.id)}">
        <div class="deal-img-wrap">
          ${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.title)}" loading="lazy" onerror="this.remove()" />` : ''}
          <span class="deal-source-logo" title="${esc(meta.name)}">
            ${siteLogoHtml(meta, 'deal-badge')}
          </span>
          ${cornerActionsHtml('deal', d.id, d.title, fmtZar(d.price))}
          ${d.discountPct > 0 ? `<span class="deal-disc-tag">-${d.discountPct}%</span>` : ''}
        </div>
        <div class="deal-body">
          <h3 class="deal-title" title="${esc(d.title)}">${esc(d.title)}</h3>
          <div class="deal-meta">${esc(d.category)}${d.location ? ` · ${esc(d.location)}` : ''}</div>
          <div class="deal-footer">
            <div>
              <span class="deal-price-main">${fmtZar(d.price)}</span>
              ${d.originalPrice ? `<span class="deal-price-old">${fmtZar(d.originalPrice)}</span>` : ''}
            </div>
            <div class="deal-actions">
              <button class="btn ${selected ? 'btn-emerald' : 'btn-secondary'} btn-sm" data-toggle-compare="${esc(d.id)}" type="button">
                ${selected ? 'Added' : '+ Compare'}
              </button>
              <a class="btn btn-primary btn-sm" ${transferAttrs(d.url, d.source, meta.name, d.title, d.price)}>Get Deal ↗</a>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderCustomCompare() {
  const area = el('customCompareArea');
  const deals = state.data?.deals || [];
  const selected = deals.filter(d => state.selectedIds.has(d.id));

  if (!selected.length) {
    area.innerHTML = `
      <div class="empty-state">
        <h3>Build a manual side-by-side comparison</h3>
        <p>Open the <strong>All Deals</strong> tab and click <strong>+ Compare</strong> on any 2–4 deals you want to stack up side by side.</p>
      </div>`;
    return;
  }

  selected.sort((a, b) => a.price - b.price);
  const lowest = selected[0].price;

  area.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
      <strong style="font-size:14px;">Comparing ${selected.length} selected deal${selected.length === 1 ? '' : 's'}</strong>
      <button class="btn btn-secondary btn-sm" id="clearCustomTopBtn" type="button">Clear all</button>
    </div>
    <div class="custom-grid">
      ${selected.map((d) => {
        const meta = SOURCE_META[d.source] || { name: d.sourceName, short: '?', color: '#475569' };
        const diff = Math.round((d.price - lowest) * 100) / 100;
        const isCheapest = selected.length > 1 && diff === 0;
        return `
          <article class="custom-card ${isCheapest ? 'cheapest' : ''}">
            ${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.title)}" />` : ''}
            <div class="custom-body">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span class="pill" style="background:${meta.color};color:#fff">${esc(meta.name)}</span>
                ${isCheapest ? '<span class="pill pill-conf-exact">Cheapest</span>' : diff > 0 ? `<span class="offer-delta more">+${fmtZar(diff)}</span>` : ''}
              </div>
              <h3 style="margin:0;font-size:14px;line-height:1.35;">${esc(d.title)}</h3>
              <div class="custom-price">${fmtZar(d.price)}</div>
              <div class="custom-kv"><span>Original value</span><span>${d.originalPrice ? fmtZar(d.originalPrice) : '—'}</span></div>
              <div class="custom-kv"><span>Discount</span><span>${d.discountPct > 0 ? `${d.discountPct}% off` : '—'}</span></div>
              <div class="custom-kv"><span>Category</span><span>${esc(d.category)}</span></div>
              <div class="custom-kv"><span>Location</span><span>${esc(d.location || '—')}</span></div>
              <div style="margin-top:auto;display:flex;gap:6px;padding-top:8px;">
                <a class="btn btn-primary btn-sm" style="flex:1" ${transferAttrs(d.url, d.source, meta.name, d.title, d.price)}>Open Deal ↗</a>
                <button class="btn btn-secondary btn-sm" data-toggle-compare="${esc(d.id)}" type="button">Remove</button>
              </div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  el('clearCustomTopBtn')?.addEventListener('click', () => {
    state.selectedIds.clear();
    updateTray();
    renderAll();
  });
}

function updateTray() {
  const n = state.selectedIds.size;
  el('tabCustomCount').textContent = n;
  el('trayCount').textContent = `${n} deal${n === 1 ? '' : 's'} selected`;
  el('compareTray').classList.toggle('hidden', n === 0 || state.tab === 'custom');
}

function setActiveNav(target) {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === target);
  });
}

function handleNav(target) {
  if (target === 'home') {
    window.location.href = window.location.pathname || '/';
    return;
  }
  switchTab(target);
  setActiveNav(target);
  if (target === 'saved') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    el('comparisons')?.scrollIntoView({ behavior: 'smooth' });
  }
}

document.body.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (!navBtn) return;
  handleNav(navBtn.dataset.nav);
});

function renderSaved() {
  const area = el('savedArea');
  if (!area) return;
  const savedMatches = (state.data?.matches || []).filter(m => state.favMatches.has(m.id));
  const savedDeals = (state.data?.deals || []).filter(d => state.favDeals.has(d.id));
  const totalSaved = savedMatches.length + savedDeals.length;

  let html = `
    <div class="saved-page-header">
      <div>
        <h2>Saved Deals &amp; Comparisons</h2>
        <p class="saved-page-sub">${totalSaved ? `${totalSaved} bookmarked ${totalSaved === 1 ? 'listing' : 'listings'}` : 'Bookmark any deal using the heart icon'}</p>
      </div>
      <button class="btn btn-secondary btn-sm" type="button" data-nav="home">← Back to Home</button>
    </div>
  `;

  if (!savedMatches.length && !savedDeals.length) {
    area.innerHTML = html + `
      <div class="empty-state">
        <h3>No saved deals yet</h3>
        <p>Tap the heart icon on any deal or comparison to bookmark it here for later.</p>
      </div>`;
    return;
  }
  if (savedMatches.length) {
    html += `<h3 class="saved-section-title">Saved Comparisons (${savedMatches.length})</h3>`;
    html += `<div class="matches-list is-grid">`;
    html += savedMatches.map(m => `
      <article class="match-card" id="saved-match-${esc(m.id)}">
        <div class="match-media">
          ${m.image ? `<img src="${esc(m.image)}" alt="${esc(m.title)}" loading="lazy" onerror="this.remove()" />` : ''}
          <div class="match-media-badges">
            <span class="pill pill-dark">${m.siteCount} sites</span>
          </div>
          ${cornerActionsHtml('match', m.id, m.title, `from ${fmtZar(m.lowestPrice)}`)}
        </div>
        <div class="match-body">
          <div class="match-head">
            <div style="min-width:0">
              <h2 class="match-title">${esc(m.title)}</h2>
              <div class="match-meta">
                <span class="pill pill-cat">${esc(m.category)}</span>
                ${m.variation ? `<span class="pill pill-var">${esc(m.variation)}</span>` : ''}
              </div>
            </div>
            <div class="savings-box ${m.savingsAmount > 0 ? '' : 'same'}">
              <div class="savings-label">${m.savingsAmount > 0 ? `Save on ${esc(m.cheapestSourceName)}` : 'Price spread'}</div>
              <div class="savings-amount">${m.savingsAmount > 0 ? `${fmtZar(m.savingsAmount)} (${m.savingsPct}%)` : 'Identical'}</div>
            </div>
          </div>
          <div class="offers-list">
            ${m.offers.map(o => {
              const meta = SOURCE_META[o.source] || { name: o.sourceName, short: '?', color: '#475569' };
              const diff = Math.round((o.price - m.lowestPrice) * 100) / 100;
              const isCheapest = diff === 0 && m.savingsAmount > 0;
              return `
                <div class="offer-row ${isCheapest ? 'cheapest' : ''}">
                  <div class="offer-site">${siteLogoHtml(meta)}<span class="offer-site-name">${esc(meta.name)}</span></div>
                  <div class="offer-price-col"><span class="offer-price">${fmtZar(o.price)}</span>${o.originalPrice ? `<span class="offer-orig">${fmtZar(o.originalPrice)}</span>` : ''}</div>
                  <span class="offer-delta ${isCheapest ? 'best' : diff > 0 ? 'more' : 'equal'}">${isCheapest ? 'Cheapest' : diff > 0 ? `+${fmtZar(diff)}` : 'Same price'}</span>
                  <a class="btn btn-primary btn-sm" ${transferAttrs(o.url, o.source, meta.name, o.title || m.title, o.price)}>Get Deal ↗</a>
                </div>`;
            }).join('')}
          </div>
          <div class="match-reason">
            <button class="btn btn-secondary btn-sm saved-remove-btn" type="button" data-fav-kind="match" data-fav-id="${esc(m.id)}">Remove from Saved</button>
          </div>
        </div>
      </article>
    `).join('');
    html += `</div>`;
  }

  if (savedDeals.length) {
    html += `<h3 class="saved-section-title">Saved Deals (${savedDeals.length})</h3>`;
    html += `<div class="deals-grid">`;
    html += savedDeals.map(d => {
      const meta = SOURCE_META[d.source] || { name: d.sourceName, color: '#475569' };
      return `
        <article class="deal-card">
          <div class="deal-img-wrap">
            ${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.title)}" loading="lazy" onerror="this.remove()" />` : ''}
            <span class="deal-source-logo" title="${esc(meta.name)}">${siteLogoHtml(meta, 'deal-badge')}</span>
            ${cornerActionsHtml('deal', d.id, d.title, fmtZar(d.price))}
            ${d.discountPct > 0 ? `<span class="deal-disc-tag">-${d.discountPct}%</span>` : ''}
          </div>
          <div class="deal-body">
            <h3 class="deal-title">${esc(d.title)}</h3>
            <div class="deal-meta">${esc(d.category)}${d.location ? ` · ${esc(d.location)}` : ''}</div>
            <div class="deal-footer">
              <div>
                <span class="deal-price-main">${fmtZar(d.price)}</span>
                ${d.originalPrice ? `<span class="deal-price-old">${fmtZar(d.originalPrice)}</span>` : ''}
              </div>
              <div class="deal-actions">
                <button class="btn btn-secondary btn-sm saved-remove-btn" type="button" data-fav-kind="deal" data-fav-id="${esc(d.id)}">Remove</button>
                <a class="btn btn-primary btn-sm" ${transferAttrs(d.url, d.source, meta.name, d.title, d.price)}>Get Deal ↗</a>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');
    html += `</div>`;
  }

  area.innerHTML = html;
}

function switchTab(tab) {
  state.tab = tab;
  if (tab === 'matches' || tab === 'all' || tab === 'saved') setActiveNav(tab);
  document.querySelectorAll('.tab').forEach(btn => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  el('viewMatches').classList.toggle('active', tab === 'matches');
  el('viewAll').classList.toggle('active', tab === 'all');
  el('viewCustom').classList.toggle('active', tab === 'custom');
  el('viewSaved')?.classList.toggle('active', tab === 'saved');

  // Show Saved as a clean dedicated page (hide hero, stats, source strip, filters)
  const isSavedPage = tab === 'saved';
  document.querySelector('.hero')?.classList.toggle('hidden', isSavedPage);
  el('sourceStrip')?.classList.toggle('hidden', isSavedPage);
  document.querySelector('.kpi-grid')?.classList.toggle('hidden', isSavedPage);
  el('controlsBar').classList.toggle('hidden', tab === 'custom' || isSavedPage);
  el('catPillsBar')?.classList.toggle('hidden', tab === 'custom' || isSavedPage);
  el('siteFilter').classList.toggle('hidden', tab !== 'all');
  el('minSitesFilter').classList.toggle('hidden', tab !== 'matches');
  el('viewToggle')?.classList.toggle('hidden', tab !== 'matches');

  updateTray();
  renderAll();
}

function setMatchLayout(layout) {
  state.matchLayout = layout === 'grid' ? 'grid' : 'list';
  try { localStorage.setItem('dc-match-layout-v2', state.matchLayout); } catch {}
  document.querySelectorAll('#viewToggle .view-btn').forEach(btn => {
    const active = btn.dataset.layout === state.matchLayout;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  renderMatches();
}

function syncCategoryPills() {
  const current = el('categoryFilter')?.value || 'ALL';
  const deals = state.data?.deals || [];
  const matches = state.data?.matches || [];
  const list = state.tab === 'all' ? deals : matches;

  const counts = { ALL: list.length };
  for (const item of list) {
    const c = item.category || 'Other';
    counts[c] = (counts[c] || 0) + 1;
  }

  document.querySelectorAll('[data-cat-pill]').forEach((btn) => {
    const cat = btn.dataset.catPill;
    btn.classList.toggle('active', cat === current);
    const label = cat === 'ALL' ? 'All Categories' : cat;
    const n = counts[cat] || 0;
    btn.innerHTML = `${esc(label)} <span class="cat-pill-count">${n}</span>`;
  });
}

function renderAll() {
  renderSummary();
  syncCategoryPills();
  if (state.tab === 'matches') renderMatches();
  if (state.tab === 'all') renderAllDeals();
  if (state.tab === 'custom') renderCustomCompare();
  if (state.tab === 'saved') renderSaved();
}

function handleSharedUrl() {
  const params = new URLSearchParams(window.location.search);
  const matchId = params.get('deal');
  const itemId = params.get('item');
  if (!matchId && !itemId) return;

  if (matchId) {
    const exists = (state.data?.matches || []).some(m => m.id === matchId);
    if (!exists) return;
    switchTab('matches');
    setTimeout(() => {
      const node = el(`match-card-${matchId}`);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        node.classList.add('is-shared-focus');
        setTimeout(() => node.classList.remove('is-shared-focus'), 3500);
      }
    }, 180);
  } else if (itemId) {
    const all = state.data?.deals || [];
    const idx = all.findIndex(d => d.id === itemId);
    if (idx < 0) return;
    // Reset sort/filters so the shared item is guaranteed visible
    el('categoryFilter').value = 'ALL';
    el('regionFilter').value = 'ALL';
    el('siteFilter').value = 'ALL';
    el('searchInput').value = '';
    // Ensure enough cards are expanded (find by default discount sort)
    const sorted = [...all].sort((a, b) => (b.discountPct || 0) - (a.discountPct || 0));
    const sIdx = sorted.findIndex(d => d.id === itemId);
    if (sIdx >= state.allDealsLimit) state.allDealsLimit = sIdx + 12;
    switchTab('all');
    setTimeout(() => {
      const node = el(`deal-card-${itemId}`);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        node.classList.add('is-shared-focus');
        setTimeout(() => node.classList.remove('is-shared-focus'), 3500);
      }
    }, 180);
  }
}

async function loadData() {
  const res = await fetch('/api/data');
  state.data = await res.json();
  state.spotlightIdx = 0;
  startSpotlightRotation();
  renderAll();
  handleSharedUrl();
}

async function syncLive() {
  const btn = el('syncBtn');
  const icon = btn.querySelector('svg');
  const label = btn.querySelector('span');
  btn.disabled = true;
  icon.classList.add('spin');
  label.textContent = 'Syncing 4 sites…';

  try {
    const res = await fetch('/api/sync', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sync failed');
    state.data = data;
    state.spotlightIdx = 0;
    startSpotlightRotation();
    showToast(`Synced ${data.stats.totalDeals} deals — found ${data.stats.totalMatches} cross-site matches!`);
    renderAll();
  } catch (err) {
    showToast(`Sync failed: ${err.message}`, 4500);
  } finally {
    btn.disabled = false;
    icon.classList.remove('spin');
    label.textContent = 'Refresh';
  }
}

// Event bindings
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

['searchInput', 'categoryFilter', 'regionFilter', 'siteFilter', 'minSitesFilter', 'sortSelect'].forEach(id => {
  const node = el(id);
  node.addEventListener(id === 'searchInput' ? 'input' : 'change', () => {
    state.allDealsLimit = 48;
    renderAll();
  });
});

el('loadMoreBtn').addEventListener('click', () => {
  state.allDealsLimit += 48;
  renderAllDeals();
});

el('syncBtn').addEventListener('click', syncLive);
el('footerSyncBtn')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  syncLive();
});
document.querySelectorAll('[data-footer-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
    switchTab(btn.dataset.footerTab);
    el('comparisons')?.scrollIntoView({ behavior: 'smooth' });
  });
});
document.querySelectorAll('[data-cat-pill]').forEach(btn => {
  btn.addEventListener('click', () => {
    el('categoryFilter').value = btn.dataset.catPill;
    state.allDealsLimit = 48;
    renderAll();
  });
});

document.querySelectorAll('[data-footer-cat]').forEach(btn => {
  btn.addEventListener('click', () => {
    el('categoryFilter').value = btn.dataset.footerCat;
    switchTab('matches');
    el('comparisons')?.scrollIntoView({ behavior: 'smooth' });
  });
});
document.querySelectorAll('#viewToggle .view-btn').forEach(btn => {
  btn.addEventListener('click', () => setMatchLayout(btn.dataset.layout));
});
// Initialize toggle state from storage
setMatchLayout(state.matchLayout);

el('heroAllDealsBtn')?.addEventListener('click', () => {
  switchTab('all');
  el('comparisons')?.scrollIntoView({ behavior: 'smooth' });
});
el('heroBrowseBtn')?.addEventListener('click', (e) => {
  e.preventDefault();
  switchTab('matches');
  el('comparisons')?.scrollIntoView({ behavior: 'smooth' });
});
el('openCustomBtn').addEventListener('click', () => switchTab('custom'));
el('clearTrayBtn').addEventListener('click', () => {
  state.selectedIds.clear();
  updateTray();
  renderAll();
});

el('shareCloseBtn')?.addEventListener('click', closeShareModal);
el('shareModal')?.addEventListener('click', (e) => {
  if (e.target === el('shareModal')) closeShareModal();
});
el('shareCopyBtn')?.addEventListener('click', async () => {
  const url = el('shareUrlInput').value;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    el('shareUrlInput').select();
    document.execCommand('copy');
  }
  el('shareCopyBtn').textContent = 'Copied!';
  showToast('Link copied to clipboard!');
  setTimeout(() => { if (el('shareCopyBtn')) el('shareCopyBtn').textContent = 'Copy Link'; }, 2000);
});
el('shareNativeBtn')?.addEventListener('click', async () => {
  if (!_currentShare || !navigator.share) return;
  try {
    await navigator.share(_currentShare);
  } catch {}
});

el('transferCloseBtn')?.addEventListener('click', closeTransferModal);
el('transferCancelBtn')?.addEventListener('click', closeTransferModal);
el('transferConfirmBtn')?.addEventListener('click', () => {
  setTimeout(closeTransferModal, 120);
});
el('transferModal')?.addEventListener('click', (e) => {
  if (e.target === el('transferModal')) closeTransferModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeTransferModal();
    closeShareModal();
  }
});

document.body.addEventListener('click', (e) => {
  const favBtn = e.target.closest('[data-fav-id]');
  if (favBtn) {
    e.preventDefault();
    e.stopPropagation();
    const kind = favBtn.dataset.favKind;
    const id = favBtn.dataset.favId;
    const set = kind === 'match' ? state.favMatches : state.favDeals;
    const key = kind === 'match' ? 'dc-fav-matches' : 'dc-fav-deals';
    if (set.has(id)) {
      set.delete(id);
      showToast('Removed from saved');
    } else {
      set.add(id);
      showToast('Saved to Favorites ♥');
    }
    saveFavSet(key, set);
    renderAll();
    return;
  }

  const shareBtn = e.target.closest('[data-share-id]');
  if (shareBtn) {
    e.preventDefault();
    e.stopPropagation();
    openShareModal(
      shareBtn.dataset.shareKind,
      shareBtn.dataset.shareId,
      shareBtn.dataset.shareTitle,
      shareBtn.dataset.sharePrice
    );
    return;
  }

  const sourceBtn = e.target.closest('[data-filter-source]');
  if (sourceBtn) {
    const srcId = sourceBtn.dataset.filterSource;
    const siteSelect = el('siteFilter');
    if (state.tab === 'all' && siteSelect.value === srcId) {
      siteSelect.value = 'ALL';
    } else {
      siteSelect.value = srcId;
      switchTab('all');
    }
    state.allDealsLimit = 48;
    renderAll();
    return;
  }

  const spotDir = e.target.closest('[data-spot-dir]');
  if (spotDir) {
    const pool = getSpotlightPool();
    if (pool.length > 1) {
      const delta = Number(spotDir.dataset.spotDir);
      state.spotlightIdx = (state.spotlightIdx + delta + pool.length) % pool.length;
      startSpotlightRotation();
      renderHeroSpotlight(true);
    }
    return;
  }

  const spotDot = e.target.closest('[data-spot-idx]');
  if (spotDot) {
    const pool = getSpotlightPool();
    const idx = Number(spotDot.dataset.spotIdx);
    if (idx >= 0 && idx < pool.length) {
      state.spotlightIdx = idx;
      startSpotlightRotation();
      renderHeroSpotlight(true);
    }
    return;
  }

  const transferLink = e.target.closest('[data-transfer-url]');
  if (transferLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault();
    openTransferModal({
      url: transferLink.dataset.transferUrl,
      source: transferLink.dataset.transferSource,
      sourceName: transferLink.dataset.transferName,
      title: transferLink.dataset.transferTitle,
      price: transferLink.dataset.transferPrice,
    });
    return;
  }

  const btn = e.target.closest('[data-toggle-compare]');
  if (!btn) return;
  const id = btn.dataset.toggleCompare;
  if (state.selectedIds.has(id)) {
    state.selectedIds.delete(id);
  } else {
    if (state.selectedIds.size >= 4) {
      showToast('You can compare up to 4 deals at once.');
      return;
    }
    state.selectedIds.add(id);
  }
  updateTray();
  renderAll();
});

updateTopbarHeightVar();
window.addEventListener('resize', updateTopbarHeightVar);

function applyUrlParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    const cat = params.get('cat');
    const region = params.get('region');
    const site = params.get('site');
    const tab = params.get('tab');

    if (q && el('searchInput')) el('searchInput').value = q;
    if (cat && el('categoryFilter') && [...el('categoryFilter').options].some(o => o.value === cat)) {
      el('categoryFilter').value = cat;
    }
    if (region && el('regionFilter') && [...el('regionFilter').options].some(o => o.value === region)) {
      el('regionFilter').value = region;
    }
    if (site && el('siteFilter') && [...el('siteFilter').options].some(o => o.value === site)) {
      el('siteFilter').value = site;
    }
    if (tab && ['matches', 'all', 'custom'].includes(tab)) {
      switchTab(tab);
    }
  } catch {}
}

applyUrlParams();
loadData();

// ─── PWA Installer (Android, iOS & Desktop) ────────────────────────────────
(function initPwa() {
  const banner = el('pwaBanner');
  const bannerSub = el('pwaBannerSub');
  const installBtn = el('pwaInstallBtn');
  const dismissBtn = el('pwaDismissBtn');
  const footerInstallBtn = el('footerInstallBtn');
  const iosModal = el('iosInstallModal');
  const iosClose = el('iosModalClose');
  const iosDone = el('iosModalDone');

  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  const isIos = () =>
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;

  const DISMISS_KEY = 'mcd-pwa-dismissed-at';
  const wasRecentlyDismissed = () => {
    try {
      const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return ts && Date.now() - ts < 3 * 24 * 60 * 60 * 1000; // 3 days
    } catch {
      return false;
    }
  };

  let deferredPrompt = null;

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  function showBanner(subText) {
    if (!banner || isStandalone()) return;
    if (subText && bannerSub) bannerSub.textContent = subText;
    banner.classList.remove('hidden');
  }

  function hideBanner() {
    banner?.classList.add('hidden');
  }

  function openIosModal() {
    iosModal?.classList.remove('hidden');
  }

  function closeIosModal() {
    iosModal?.classList.add('hidden');
  }

  async function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      hideBanner();
      if (outcome === 'accepted') {
        showToast('My City Deals installed! Enjoy faster deal comparisons.');
      }
      return;
    }
    if (isIos()) {
      openIosModal();
      return;
    }
    // Desktop / other browsers fallback instruction
    showToast('Open your browser menu (⋮) and choose "Install app" or "Add to Home screen".', 4800);
  }

  // Android / Chrome / Edge native install event
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone() && !wasRecentlyDismissed()) {
      setTimeout(() => showBanner('Install for faster access to live SA deal comparisons.'), 2500);
    }
  });

  // Hide banner once app is installed
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    hideBanner();
    footerInstallBtn?.classList.add('hidden');
    showToast('My City Deals added to your device!');
  });

  // iOS Safari friendly prompt (no beforeinstallprompt event on iOS)
  if (isIos() && !isStandalone() && !wasRecentlyDismissed()) {
    setTimeout(() => showBanner('Tap Install App for quick Home Screen access on iPhone.'), 3000);
  }

  // Hide footer install link if already running as installed app
  if (isStandalone()) {
    footerInstallBtn?.classList.add('hidden');
  }

  installBtn?.addEventListener('click', triggerInstall);
  footerInstallBtn?.addEventListener('click', triggerInstall);
  dismissBtn?.addEventListener('click', () => {
    hideBanner();
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
  });
  iosClose?.addEventListener('click', closeIosModal);
  iosDone?.addEventListener('click', () => {
    closeIosModal();
    hideBanner();
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
  });
  iosModal?.addEventListener('click', (e) => {
    if (e.target === iosModal) closeIosModal();
  });
})();

// ─── Hero Background Slideshow (Cape Town Coast, Dining, Helicopter, Hiking) ──
(function initHeroSlideshow() {
  const hero = el('heroSection');
  const slides = [...document.querySelectorAll('.hero-slide')];
  const dots = [...document.querySelectorAll('#heroDots .hero-dot')];
  const caption = el('heroSlideCaption');
  if (!slides.length) return;

  let current = 0;
  let timer = null;

  function goTo(idx) {
    current = (idx + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
    if (caption) caption.textContent = slides[current].dataset.label || '';
  }

  function startAuto() {
    stopAuto();
    timer = setInterval(() => goTo(current + 1), 5500);
  }

  function stopAuto() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  dots.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      goTo(i);
      startAuto();
    });
  });

  hero?.addEventListener('mouseenter', stopAuto);
  hero?.addEventListener('mouseleave', startAuto);

  startAuto();
})();
