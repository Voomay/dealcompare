// Smart cross-site deal matcher for South African deal aggregators

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'at', 'by', 'with',
  'from', 'as', 'is', 'are', 'be', 'this', 'that', 'it', 'your', 'you', 'our',
  'per', 'person', 'people', 'pax', 'one', 'two', 'three', 'four', 'five', 'six',
  '1', '2', '3', '4', '5', '6', 'up', 'all', 'any', 'includes', 'including', 'plus',
  'deal', 'deals', 'voucher', 'vouchers', 'offer', 'special', 'package', 'experience',
  'experiences', 'option', 'options', 'choice', 'choose', 'session', 'sessions',
  'minute', 'minutes', 'min', 'mins', 'hour', 'hours', 'hr', 'hrs', 'day', 'days',
  'night', 'nights', 'stay', 'stays', 'escape', 'getaway', 'romantic', 'luxury',
  'luxurious', 'ultimate', 'exclusive', 'amazing', 'unleash', 'thrill', 'pamper',
  'indulge', 'indulgence', 'treat', 'treatment', 'treatments', 'enjoy', 'cape', 'town',
  'western', 'south', 'africa', 'johannesburg', 'jhb', 'durban', 'pretoria', 'gauteng',
  'sandton', 'multiple', 'locations', 'location', 'branch', 'branches', 'valid',
  'only', 'new', 'best', 'top', 'full', 'half', 'worth', 'value', 'save', 'off',
  'couple', 'couples', 'duo', 'family', 'friends', 'group', 'groups', 'kids', 'adults',
  'adult', 'child', 'children', 'free', 'bonus', 'complimentary', 'welcome', 'glass',
  'glasses', 'bottle', 'star', 'stars', '5-star', '4-star', '3-star',
  'spa', 'massage', 'facial', 'lunch', 'dinner', 'breakfast', 'meal', 'course',
  'wine', 'tasting', 'pairing', 'hotel', 'lodge', 'guest', 'house', 'guesthouse',
  'boutique', 'resort', 'villa', 'cottage', 'cottages', 'suite', 'room', 'self',
  'catering', 'self-catering', 'activity', 'activities', 'adventure', 'adventures',
  'tour', 'tours', 'class', 'lesson', 'lessons', 'manicure', 'pedicure', 'mani', 'pedi',
  'hair', 'cut', 'blow', 'colour', 'nail', 'nails', 'gel', 'wax', 'waxing', 'brow',
  'brows', 'lash', 'lashes', 'skin', 'body', 'back', 'neck', 'shoulder', 'foot', 'feet',
  'head', 'indian', 'aromatherapy', 'swedish', 'deep', 'tissue', 'hot', 'stone',
  'scrub', 'wrap', 'pool', 'sauna', 'steam', 'jacuzzi', 'drink', 'drinks', 'cocktail',
  'cocktails', 'mocktail', 'mocktails', 'chocolate', 'chocolates', 'snack', 'snacks',
  'platter', 'burger', 'burgers', 'pizza', 'pizzas', 'steak', 'pasta', 'sushi', 'tea',
  'high', 'brunch', 'cafe', 'restaurant', 'bar', 'rooftop', 'lounge', 'kitchen', 'bistro',
  'salon', 'studio', 'clinic', 'centre', 'center', 'academy', 'club', 'co', 'pty', 'ltd',
  'winelands', 'stellenbosch', 'franschhoek', 'paarl', 'somerset', 'west', 'century',
  'city', 'sea', 'point', 'camps', 'bay', 'bantry', 'green', 'waterfront', 'claremont',
  'constantia', 'bellville', 'table', 'view', 'blouberg', 'hout', 'milnerton', 'durbanville',
  'muizenberg', 'fish', 'hoek', 'kalk', 'noordhoek', 'kommetjie', 'gordons', 'strand',
  'simon', 'simons', 'atlantis', 'melkbosstrand', 'hermanus', 'knysna', 'plettenberg',
  'montagu', 'langebaan', 'westcoast', 'coast', 'garden', 'route', 'midrand', 'centurion',
  'boksburg', 'benoni', 'randburg', 'roodepoort', 'fourways', 'rosebank', 'bedfordview',
  'kempton', 'park', 'umhlanga', 'ballito', 'hillcrest', 'port', 'elizabeth', 'gqeberha',
  'east', 'london', 'bloemfontein', 'nelspruit', 'mbombela', 'polokwane', 'online',
  // Generic service / industry words that cause false cross-vendor matches
  'beauty', 'wellness', 'aesthetics', 'aesthetic', 'skin', 'skincare', 'care', 'health',
  'healthy', 'therapy', 'therapies', 'therapist', 'healing', 'serenity', 'tranquil',
  'tranquility', 'haven', 'retreat', 'sanctuary', 'oasis', 'bliss', 'glow', 'pure',
  'divine', 'royal', 'golden', 'diamond', 'silver', 'pearl', 'velvet', 'crystal',
  'natural', 'organic', 'essential', 'signature', 'classic', 'deluxe', 'executive',
  'superior', 'standard', 'premium', 'vip', 'elite', 'pro', 'express', 'mega', 'super',
  'eco', 'urban', 'zen', 'soul', 'mind', 'life', 'style', 'lifestyle', 'living',
  'quad', 'bike', 'bikes', 'biking', 'buggy', 'dune', 'dunes', 'bashing', 'guided',
  'ride', 'rides', 'riding', 'trail', 'trails', 'safari', 'drive', 'drives', 'offroad',
  'off', 'road', 'mountain', 'mountains', 'forest', 'waterfall', 'waterfalls', 'river',
  'teeth', 'tooth', 'whitening', 'dental', 'smile', 'zoom', 'laser', 'ipl', 'led',
  'eyelash', 'eyelashes', 'lash', 'lashes', 'extension', 'extensions', 'volume', 'hybrid',
  'russian', 'tint', 'tinting', 'lift', 'lifting', 'lamination', 'microblading', 'nano',
  'semi', 'permanent', 'makeup', 'make', 'eyebrow', 'eyebrows', 'lip', 'lips', 'liner',
  'chemical', 'peel', 'peels', 'aha', 'tca', 'glycolic', 'salicylic', 'dermaplaning',
  'microneedling', 'dermapen', 'hydrofacial', 'hydrafacial', 'oxygen', 'anti', 'aging',
  'ageing', 'collagen', 'rejuvenation', 'rejuvenating', 'radio', 'frequency', 'rf',
  'fat', 'freeze', 'freezing', 'cryo', 'cryolipolysis', 'slimming', 'cellulite',
  'cavitation', 'lipo', 'detox', 'lymphatic', 'drainage', 'reflexology', 'pressure',
  'brazilian', 'cacau', 'keratin', 'wash', 'blow', 'blowdry', 'dry', 'flat', 'iron',
  'silk', 'press', 'trim', 'restyle', 'highlights', 'balayage', 'ombre', 'root', 'roots',
  'colour', 'color', 'toner', 'mask', 'argan', 'oil', 'botox', 'repair', 'gloss',
  'acrylic', 'poly', 'sculpt', 'overlay', 'soak', 'buff', 'shine', 'french', 'ombre',
  'bikini', 'hollywood', 'underarm', 'underarms', 'leg', 'legs', 'arm', 'arms', 'chest',
  'waxing', 'threading', 'shaping', 'removal', 'session', 'area', 'areas',
  'japanese', 'headspa', 'scalp', 'trend', 'trending', 'viral', 'latest', 'new',
  'shark', 'cage', 'diving', 'dive', 'snorkel', 'snorkelling', 'snorkeling', 'whale',
  'cruise', 'boat', 'yacht', 'catamaran', 'sunset', 'harbour', 'harbor', 'bay',
  'shooting', 'range', 'firearm', 'gun', 'pistol', 'rounds', 'archery', 'paintball',
  'kart', 'karting', 'bowling', 'escape', 'room', 'virtual', 'reality', 'horse', 'horseback',
  'zip', 'zipline', 'line', 'kayak', 'kayaking', 'paddle', 'sup', 'surf', 'surfing',
  'airstream', 'themed', 'wood', 'fired', 'woodfired', 'hot', 'tub', 'hottub', 'heated',
  'private', 'shared', 'midweek', 'weekend', 'weekday', 'couple', 'solo', 'single',
  'double', 'twin', 'family', 'king', 'queen', 'bed', 'breakfast', 'incl', 'included',
  'including', 'choice', 'valid', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september',
  'october', 'november', 'december', 'summer', 'winter', 'spring', 'autumn',
  'house', 'empire', 'hub', 'spot', 'place', 'bar', 'corner', 'room', 'loft', 'den',
  'world', 'zone', 'land', 'co', 'sa', 'za', 'pty', 'ltd', 'inc', 'est', 'shop', 'store',
  'nails', 'nail', 'hair', 'face', 'skin', 'body', 'feet', 'hands', 'hand', 'feet',
  'massage', 'massages', 'facial', 'facials', 'scrubs', 'wraps', 'manicures', 'pedicures',
  'brunch', 'dinner', 'lunch', 'tasting', 'pairing', 'courses', 'course', 'buffet',
  'voucher', 'deal', 'special', 'promo', 'exclusive', 'limited', 'edition', 'gift',
  'minute', 'minutes', 'hour', 'hours', 'night', 'nights', 'day', 'days', 'month', 'months',
  'min', 'mins', 'hr', 'hrs', 'pax', 'ppl', 'per', 'for', 'and', 'with', 'the',
  'plattekloof', 'brackenfell', 'parow', 'goodwood', 'kenilworth', 'rondebosch',
  'tokai', 'fishhoek', 'wynberg', 'retreat', 'pinelands', 'athlone', 'mitchells',
  'plain', 'khayelitsha', 'kuilsriver', 'brackenfell', 'kraaifontein', 'gordons',
  'strand', 'somerset', 'stellenbosch', 'franschhoek', 'paarl', 'wellington',
  'malmesbury', 'tulbagh', 'ceres', 'worcester', 'robertson', 'swellendam',
  'bredasdorp', 'caledon', 'hermanus', 'gansbaai', 'stanford', 'mossel', 'george',
  'knysna', 'plett', 'plettenberg', 'oudtshoorn', 'beaufort', 'lutzville', 'vredenburg',
  'saldanha', 'langebaan', 'st', 'helena', 'paternoster', 'yzerfontein', 'darling',
  'jacobsbaai', 'velddrif', 'lamberts', 'elgin', 'grabouw', 'botrivier', 'overberg',
  'soweto', 'alexandra', 'bryanston', 'rivonia', 'sunninghill', 'woodmead', 'kyalami',
  'waterfall', 'muldersdrift', 'krugersdorp', 'magaliesburg', 'hartbeespoort', 'brits',
  'benoni', 'boksburg', 'brakpan', 'springs', 'germiston', 'edenvale', 'alberton',
  'vereeniging', 'vanderbijlpark', 'potchefstroom', 'rustenburg', 'witbank', 'emalahleni',
  'hatfield', 'menlyn', 'brooklyn', 'waterkloof', 'irene', 'lyttelton', 'silverlakes',
  'montana', 'garsfontein', 'faerie', 'glen', 'akasia', 'wonderboom', 'soshanguve',
  'umhlanga', 'uMhlanga', 'ballito', 'hillcrest', 'westville', 'pinetown', 'kloof',
  'morningside', 'berea', 'amanzimtoti', 'margate', 'shelly', 'beach', 'scottburgh',
  'pietermaritzburg', 'howick', 'midlands', 'drakensberg', 'dullstroom', 'hazyview',
  'hoedspruit', 'white', 'sabie', 'graskop', 'pilgrims', 'rest', 'waterberg',
  'vaal', 'dam', 'gqeberha', 'jeffreys', 'st', 'francis', 'addo', 'makhanda',
]);

// Tokens that are *distinctive* venue/product identifiers when stripped lightly
export function normalizeText(text = '') {
  return text
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractBrandTokens(text = '') {
  const norm = normalizeText(text);
  const words = norm.split(' ').filter(w => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
  return [...new Set(words)];
}

export function extractAllContentTokens(text = '') {
  const norm = normalizeText(text);
  const words = norm.split(' ').filter(w => w.length >= 2 && !['the', 'and', 'for', 'with', 'your', 'our', 'from', 'per', 'are', 'you'].includes(w));
  return [...new Set(words)];
}

export function extractPeopleInfo(text = '') {
  const t = text.toLowerCase();
  // Multi-option list like "for 1, 2, 4, 6 or 8" -> starting price is for the minimum (1)
  const multiMatch = t.match(/\bfor\s+(\d+)\s*(?:,|or)\s*(\d+)/);
  if (multiMatch) {
    const nums = [Number(multiMatch[1]), Number(multiMatch[2])].filter(n => n > 0 && n <= 30);
    if (nums.length) return { count: Math.min(...nums), isMulti: true };
  }
  if (/\bcouples?\b|\bfor\s+(?:2|two)\b|\bfor\s+a\s+couple\b|\b2\s+(?:people|persons|pax|adults|guests)\b|\bduo\b/.test(t)) {
    return { count: 2, isMulti: false };
  }
  const numFor = t.match(/\bfor\s+(\d+)\s*(?:people|persons|pax|adults|guests)?\b/);
  if (numFor) {
    const n = Number(numFor[1]);
    if (n >= 1 && n <= 50) return { count: n, isMulti: false };
  }
  const numPax = t.match(/\b(\d+)\s+(?:people|persons|pax|adults|guests)\b/);
  if (numPax) {
    const n = Number(numPax[1]);
    if (n >= 1 && n <= 50) return { count: n, isMulti: false };
  }
  if (/\bfor\s+(?:4|four)\b/.test(t)) return { count: 4, isMulti: false };
  if (/\bfor\s+(?:3|three)\b/.test(t)) return { count: 3, isMulti: false };
  if (/\bfor\s+(?:1|one)\b|\bsolo\b/.test(t)) return { count: 1, isMulti: false };
  return { count: null, isMulti: false };
}

export function extractPeopleCount(text = '') {
  return extractPeopleInfo(text).count;
}

export function extractNightInfo(text = '') {
  const t = text.toLowerCase();
  const wordMap = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  // Multi-option like "1 or 2-night" or "1- or 2-night" -> starting price is min (1)
  const rangeM = t.match(/\b(\d+|one|two|three)\s*(?:-|to|or|,|\/)\s*(\d+|one|two|three)\s*(?:-\s*)?nights?\b/);
  if (rangeM) {
    const n1 = wordMap[rangeM[1]] || Number(rangeM[1]);
    const n2 = wordMap[rangeM[2]] || Number(rangeM[2]);
    const valid = [n1, n2].filter(n => n >= 1 && n <= 14);
    if (valid.length) return { count: Math.min(...valid), isMulti: true };
  }
  const m = t.match(/\b(\d+|one|two|three|four|five)\s*(?:-\s*)?nights?\b/);
  if (m) {
    const n = wordMap[m[1]] || Number(m[1]);
    if (n >= 1 && n <= 14) return { count: n, isMulti: false };
  }
  return { count: null, isMulti: false };
}

export function extractNightCount(text = '') {
  return extractNightInfo(text).count;
}

export function extractDurationMins(text = '') {
  const t = text.toLowerCase();
  // Multi-option like "30 or 60 min" -> starting price is min
  const rangeMin = t.match(/\b(\d+)\s*(?:-|or|to)\s*(\d+)\s*(?:-\s*)?(?:min|mins|minute|minutes)\b/);
  if (rangeMin) {
    const n1 = Number(rangeMin[1]);
    const n2 = Number(rangeMin[2]);
    if (n1 >= 10 && n1 <= 480 && n2 >= 10 && n2 <= 480) return Math.min(n1, n2);
  }
  const minM = t.match(/\b(\d+)\s*(?:-\s*)?(?:min|mins|minute|minutes)\b/);
  if (minM) {
    const n = Number(minM[1]);
    if (n >= 10 && n <= 480) return n;
  }
  const hrM = t.match(/\b(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:hr|hrs|hour|hours)\b/);
  if (hrM) {
    const n = Math.round(Number(hrM[1]) * 60);
    if (n >= 30 && n <= 720) return n;
  }
  return null;
}

export function extractPackageAddons(text = '') {
  const t = text.toLowerCase();
  const addons = new Set();
  if (/\b(dinner|supper|2[- ]?course|3[- ]?course|5[- ]?course)\b/.test(t)) addons.add('dinner');
  if (/\b(breakfast|b&b|bed and breakfast)\b/.test(t)) addons.add('breakfast');
  if (/\b(lunch)\b/.test(t)) addons.add('lunch');
  if (/\b(massage)\b/.test(t)) addons.add('massage');
  if (/\b(shooting|firearm|gun)\b/.test(t)) addons.add('shooting');
  if (/\b(wine tasting|wine pairing|bottle of wine)\b/.test(t)) addons.add('wine');
  if (/\b(cruise|boat)\b/.test(t)) addons.add('cruise');
  return addons;
}

export function detectCategory(title = '', rawCategory = '') {
  const titleLower = String(title).toLowerCase();
  const text = `${title} ${rawCategory}`.toLowerCase();

  // Strip misleading phrases like "date night" / "night out" / "escape room" before checking stay intent
  const stayCheckTitle = titleLower
    .replace(/\bdate\s+night\b/g, '')
    .replace(/\bnight\s+out\b/g, '')
    .replace(/\bnight\s+spa\b/g, '')
    .replace(/\bnight\s+market\b/g, '')
    .replace(/\bescape\s+room\b/g, '')
    .replace(/\ba\s+darling\s+escape\b/g, '');

  const hasStayIntent = /\b(\d+|one|two|three|four|five)\s*(?:-\s*)?(?:or\s*(?:\d+|one|two|three)\s*(?:-\s*)?)?nights?\b|\bstay\b|\bovernight\b|\bgetaway\b|\baccommodation\b|\bself[- ]?catering\b|\bbed\s*(?:&|and)\s*breakfast\b|\bb&b\b|\bglamping\b|\bcamping\b|\bairstream\b|\b(?:weekend|mid[- ]?week|romantic|cosy|cozy|luxury|cottage|bush|countryside|coastal|beach|winelands)\s+escape\b/.test(stayCheckTitle);

  if (hasStayIntent) {
    return 'Accommodation';
  }

  // Non-stay deals: check Spa & Beauty first
  if (/\b(spa|massage|facial|mani|pedi|pedicure|manicure|nail|gel|wax|brow|lash|hair|salon|beauty|microneedl|peel|botox|filler|teeth|dental|whiten|reflexology|aromatherapy|hammam|pamper|skin|laser|slimming|cavitation|body wrap|scrub|red light|sauna)\b/.test(text)) {
    return 'Spa & Beauty';
  }

  // Food & Drink (even when hosted at a hotel, lodge, or resort!)
  if (/\b(lunch|dinner|breakfast|brunch|meal|course|wine|tasting|pairing|burger|burgers|pizza|pizzas|steak|steaks|sushi|pasta|platter|high tea|tapas|buffet|restaurant|bistro|cafe|cocktail|cocktails|drink|drinks|dining|curry|seafood|oxtail|ribs|dessert|waffle|feast|carvery|braai|spit|margarita|beer|craft beer|milkshake)\b/.test(text)) {
    return 'Food & Drink';
  }

  // Activities & Lifestyle
  if (/\b(quad|kayak|surf|shoot|shooting|firearm|archery|paintball|go[- ]?kart|karting|zipline|zip line|hike|horse|cruise|boat|yacht|helicopter|paragliding|skydiv|dive|diving|snork|bike|ebike|tour|safari|game drive|escape room|bowling|ice skat|trampoline|adventure|waterpark|museum|show|comedy|concert|theatre|cinema|movie|golf|padel|tennis|gym|pilates|yoga|fitness|car wash|valet|aircon|service|tint|oil change|wheel|alignment|jet\s*ski)\b/.test(text)) {
    return 'Activities & Lifestyle';
  }

  // Last resort: check raw category only for accommodation keywords
  if (/\b(accommodation|stay|getaway|travel)\b/.test(String(rawCategory).toLowerCase())) {
    return 'Accommodation';
  }

  return 'Other';
}

function jaccard(a, b) {
  if (!a.length || !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  return inter / (setA.size + setB.size - inter);
}

function overlapCount(a, b) {
  const setB = new Set(b);
  let count = 0;
  for (const x of a) if (setB.has(x)) count++;
  return count;
}

function bigrams(text = '') {
  const words = normalizeText(text).split(' ').filter(w => w.length >= 2);
  const res = [];
  for (let i = 0; i < words.length - 1; i++) {
    res.push(`${words[i]} ${words[i + 1]}`);
  }
  return [...new Set(res)];
}

export function computeMatchScore(a, b) {
  // Never match deals from the same site
  if (a.source === b.source) return { score: 0, reason: '' };
  if (!a.price || !b.price) return { score: 0, reason: '' };

  // Price ratio sanity check (same deal shouldn't differ by > 2.2x)
  const ratio = Math.max(a.price, b.price) / Math.min(a.price, b.price);
  if (ratio > 2.1) return { score: 0, reason: '' };

  const brandA = a._brandTokens;
  const brandB = b._brandTokens;
  const vendorA = a._vendorTokens;
  const vendorB = b._vendorTokens;

  const sharedBrand = brandA.filter(t => brandB.includes(t));
  const sharedVendor = vendorA.filter(t => vendorB.includes(t));

  // STRICT SAME-VENDOR RULE:
  // Either at least 2 distinctive brand/venue words match,
  // OR a rare distinctive word (>= 7 chars) matches in BOTH vendor fields,
  // OR both have a single identical vendor token (>= 5 chars).
  const hasStrongBrand = sharedBrand.length >= 2;
  const hasRareVendor = sharedVendor.some(t => t.length >= 7);
  const hasExactVendorMatch =
    sharedVendor.length >= 2 ||
    (sharedVendor.length === 1 && vendorA.length === 1 && vendorB.length === 1 && sharedVendor[0].length >= 5);

  if (!hasStrongBrand && !hasRareVendor && !hasExactVendorMatch) {
    return { score: 0, reason: '' };
  }

  // Require at least 2 distinctive tokens unless a very rare long vendor token matches AND title tokens align
  const contentA = a._contentTokens;
  const contentB = b._contentTokens;
  const contentJaccard = jaccard(contentA, contentB);
  const brandJaccard = jaccard(brandA, brandB);
  const vendorOverlap = vendorA.length && vendorB.length ? overlapCount(vendorA, vendorB) / Math.min(vendorA.length, vendorB.length) : 0;

  // Bigram overlap on full normalized title + vendor
  const bgOverlap = jaccard(a._bigrams, b._bigrams);

  // Strict branch/city conflict check (e.g. Cape Town Winelands vs Fourways Johannesburg)
  const SPECIFIC_REGIONS = new Set(['Cape Town', 'Johannesburg', 'Pretoria', 'Durban']);
  if (SPECIFIC_REGIONS.has(a.region) && SPECIFIC_REGIONS.has(b.region) && a.region !== b.region) {
    return { score: 0, reason: '' };
  }

  // Strict variation checks: only compare the exact same variation!
  // 1. Nights (e.g. 1-night vs 2-night, or "1 or 2-night" starting at 1 vs "2-night")
  if (a._nights && b._nights && a._nights !== b._nights) {
    return { score: 0, reason: '' };
  }
  // 2. People / pax (e.g. for 1 vs for 2 / couples)
  if (a._people && b._people && a._people !== b._people) {
    return { score: 0, reason: '' };
  }
  // Guard when one explicitly says "for 2" / "couples" and the other has no count & is ~half the price
  if ((a._people === 2 && !b._people && a.price / b.price >= 1.55) ||
      (b._people === 2 && !a._people && b.price / a.price >= 1.55)) {
    return { score: 0, reason: '' };
  }
  // 3. Duration (e.g. 20 min vs 50/60 min, 30 min vs 60 min)
  if (a._durationMins && b._durationMins && Math.abs(a._durationMins - b._durationMins) > 10) {
    return { score: 0, reason: '' };
  }
  // 4. Major package add-ons (e.g. Room+Breakfast vs Room+Breakfast+2-Course Dinner, or +Massage, +Shooting)
  const MAJOR_ADDONS = ['dinner', 'massage', 'shooting', 'cruise', 'wine'];
  for (const key of MAJOR_ADDONS) {
    const hasA = a._addons.has(key);
    const hasB = b._addons.has(key);
    if (hasA !== hasB) {
      // If one includes a major extra add-on that the other doesn't, they aren't the exact same deal
      return { score: 0, reason: '' };
    }
  }

  // Require category match when both are known
  if (a.category !== 'Other' && b.category !== 'Other' && a.category !== b.category) {
    return { score: 0, reason: '' };
  }

  // Compute weighted score
  let score =
    Math.min(sharedBrand.length, 4) * 0.14 +
    brandJaccard * 0.28 +
    contentJaccard * 0.22 +
    vendorOverlap * 0.28 +
    bgOverlap * 0.20;

  // Bonus for very close prices (classic same-deal signal!)
  if (ratio <= 1.2) score += 0.08;
  else if (ratio <= 1.45) score += 0.04;

  // Extra guard: need at least 3 shared content words overall OR exact vendor match
  const sharedContent = contentA.filter(t => contentB.includes(t));
  if (sharedContent.length < 3 && !hasExactVendorMatch) return { score: 0, reason: '' };

  score = Math.min(0.99, Math.max(0, score));
  const reasonParts = [];
  if (sharedVendor.length) reasonParts.push(`Same vendor: ${sharedVendor.slice(0, 3).join(' ')}`);
  else if (sharedBrand.length) reasonParts.push(`Venue match: ${sharedBrand.slice(0, 3).join(' ')}`);
  if (ratio <= 1.25) reasonParts.push(`price within ${Math.round((ratio - 1) * 100)}%`);

  return { score, reason: reasonParts.join(' · ') };
}

export function matchDeals(rawDeals) {
  // Precompute normalized features
  const deals = rawDeals.map((d, idx) => {
    const combinedText = `${d.vendor || ''} ${d.title}`;
    const peopleInfo = extractPeopleInfo(d.title);
    const nightInfo = extractNightInfo(d.title);
    return {
      ...d,
      id: d.id || `${d.source}-${idx}`,
      category: d.category || detectCategory(d.title, d.rawCategory || ''),
      _brandTokens: extractBrandTokens(combinedText),
      _vendorTokens: extractBrandTokens(d.vendor || ''),
      _contentTokens: extractAllContentTokens(combinedText),
      _bigrams: bigrams(combinedText),
      _people: peopleInfo.count,
      _nights: nightInfo.count,
      _durationMins: extractDurationMins(d.title),
      _addons: extractPackageAddons(d.title),
    };
  });

  // Build candidate edges between different sources
  const THRESHOLD = 0.62;
  const edges = [];

  for (let i = 0; i < deals.length; i++) {
    for (let j = i + 1; j < deals.length; j++) {
      if (deals[i].source === deals[j].source) continue;
      // Fast filter: share at least one brand token
      const aSet = deals[i]._brandTokens;
      if (!aSet.length) continue;
      const bSet = deals[j]._brandTokens;
      if (!bSet.length) continue;
      let hit = false;
      for (let k = 0; k < aSet.length; k++) {
        if (bSet.includes(aSet[k])) { hit = true; break; }
      }
      if (!hit) continue;

      const { score, reason } = computeMatchScore(deals[i], deals[j]);
      if (score >= THRESHOLD) {
        edges.push({ i, j, score, reason });
      }
    }
  }

  // Sort strongest matches first
  edges.sort((a, b) => b.score - a.score);

  // Greedy clustering: each group has at most 1 deal per source (the best match)
  const dealToCluster = new Map();
  const clusters = [];

  for (const edge of edges) {
    const cA = dealToCluster.get(edge.i);
    const cB = dealToCluster.get(edge.j);

    if (cA === undefined && cB === undefined) {
      const id = clusters.length;
      clusters.push({
        indices: [edge.i, edge.j],
        sources: new Set([deals[edge.i].source, deals[edge.j].source]),
        scores: [edge.score],
        reasons: [edge.reason],
      });
      dealToCluster.set(edge.i, id);
      dealToCluster.set(edge.j, id);
    } else if (cA !== undefined && cB === undefined) {
      const cluster = clusters[cA];
      if (!cluster.sources.has(deals[edge.j].source)) {
        cluster.indices.push(edge.j);
        cluster.sources.add(deals[edge.j].source);
        cluster.scores.push(edge.score);
        cluster.reasons.push(edge.reason);
        dealToCluster.set(edge.j, cA);
      }
    } else if (cA === undefined && cB !== undefined) {
      const cluster = clusters[cB];
      if (!cluster.sources.has(deals[edge.i].source)) {
        cluster.indices.push(edge.i);
        cluster.sources.add(deals[edge.i].source);
        cluster.scores.push(edge.score);
        cluster.reasons.push(edge.reason);
        dealToCluster.set(edge.i, cB);
      }
    }
  }

  // Format match groups
  const matches = clusters.map((c, idx) => {
    const firstRaw = deals[c.indices[0]];
    const nightsVal = c.indices.map(i => deals[i]._nights).find(Boolean) || null;
    const peopleVal = c.indices.map(i => deals[i]._people).find(Boolean) || null;
    const durVal = c.indices.map(i => deals[i]._durationMins).find(Boolean) || null;
    const varParts = [];
    if (nightsVal) varParts.push(`${nightsVal} ${nightsVal === 1 ? 'Night' : 'Nights'}`);
    if (peopleVal) varParts.push(`${peopleVal} ${peopleVal === 1 ? 'Person' : 'People'}`);
    if (durVal) varParts.push(`${durVal} Min`);

    const items = c.indices.map(i => {
      const { _brandTokens, _vendorTokens, _contentTokens, _bigrams, _people, _nights, _durationMins, _addons, ...clean } = deals[i];
      return clean;
    });
    items.sort((a, b) => a.price - b.price);

    const lowest = items[0];
    const highest = items[items.length - 1];
    const savingsAmount = Math.round((highest.price - lowest.price) * 100) / 100;
    const savingsPct = highest.price > 0 ? Math.round(((highest.price - lowest.price) / highest.price) * 100) : 0;
    const avgScore = c.scores.reduce((s, v) => s + v, 0) / c.scores.length;
    const confidence = avgScore >= 0.78 ? 'Exact' : avgScore >= 0.62 ? 'High' : 'Likely';

    // Pick best display title & image
    const displayItem = items.find(x => x.image) || lowest;
    const category = items.find(x => x.category && x.category !== 'Other')?.category || 'Other';

    return {
      id: `match-${idx + 1}`,
      title: displayItem.title,
      vendor: items.find(x => x.vendor)?.vendor || '',
      location: items.find(x => x.location)?.location || '',
      category,
      variation: varParts.join(' · '),
      image: displayItem.image || '',
      siteCount: items.length,
      lowestPrice: lowest.price,
      highestPrice: highest.price,
      cheapestSource: lowest.source,
      cheapestSourceName: lowest.sourceName,
      savingsAmount,
      savingsPct,
      confidence,
      matchScore: Math.round(avgScore * 100),
      reason: c.reasons[0] || '',
      offers: items,
    };
  });

  // Sort by siteCount desc, then savingsAmount desc, then matchScore desc
  matches.sort((a, b) => {
    if (b.siteCount !== a.siteCount) return b.siteCount - a.siteCount;
    if (b.savingsAmount !== a.savingsAmount) return b.savingsAmount - a.savingsAmount;
    return b.matchScore - a.matchScore;
  });

  const cleanDeals = deals.map(({ _brandTokens, _vendorTokens, _contentTokens, _bigrams, _people, _nights, _durationMins, _addons, ...clean }) => clean);
  return { deals: cleanDeals, matches };
}
