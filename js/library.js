/**
 * Pure utility functions for sorting, grouping, filtering, Open Library URLs,
 * description sanitization, and responsive walnut shelf packing.
 */

import { getCountryFlagSvg } from './flags.js';

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

function formatAuthorDisplayName(entry) {
  if (!entry || typeof entry !== 'object') return '';
  if (entry.displayName && String(entry.displayName).trim()) {
    return String(entry.displayName).trim();
  }
  return [entry.firstName, entry.middleName, entry.lastName]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');
}

function resolveAuthorInfo(raw, authorsMap = {}, countriesMap = {}) {
  const authorId = raw.authorId ? String(raw.authorId).trim() : '';
  const rawAuthor = raw.author ? String(raw.author).trim() : '';

  let authorEntry = null;
  if (authorsMap && typeof authorsMap === 'object') {
    if (authorId && authorsMap[authorId]) {
      authorEntry = authorsMap[authorId];
    } else if (rawAuthor && authorsMap[rawAuthor]) {
      authorEntry = authorsMap[rawAuthor];
    } else if (rawAuthor) {
      for (const candidate of Object.values(authorsMap)) {
        if (
          candidate &&
          typeof candidate === 'object' &&
          formatAuthorDisplayName(candidate) === rawAuthor
        ) {
          authorEntry = candidate;
          break;
        }
      }
    }
  }

  const author =
    formatAuthorDisplayName(authorEntry) || rawAuthor || 'Unknown Author';
  const authorLastName =
    authorEntry && typeof authorEntry === 'object' && authorEntry.lastName
      ? String(authorEntry.lastName).trim()
      : getAuthorLastName({ author, authorLastName: raw.authorLastName });

  const rawWikiUrl =
    authorEntry && typeof authorEntry === 'object' && authorEntry.wikipediaUrl
      ? String(authorEntry.wikipediaUrl).trim()
      : '';
  const wikipediaUrl = /^https?:\/\//i.test(rawWikiUrl) ? rawWikiUrl : '';

  const rawImageUrl =
    authorEntry && typeof authorEntry === 'object' && authorEntry.imageUrl
      ? String(authorEntry.imageUrl).trim()
      : '';
  const imageUrl = /^https?:\/\//i.test(rawImageUrl) ? rawImageUrl : '';

  const codeRaw =
    typeof authorEntry === 'string'
      ? authorEntry
      : authorEntry && typeof authorEntry === 'object'
        ? authorEntry.countryCode || authorEntry.country_code || ''
        : '';
  const countryCode = String(codeRaw || '')
    .trim()
    .toUpperCase();

  if (!countryCode) {
    return {
      authorId,
      author,
      authorLastName,
      wikipediaUrl,
      imageUrl,
      countryCode: '',
      countryName: '',
      flagSvg: '',
    };
  }

  const countryFromMap =
    countriesMap && typeof countriesMap === 'object'
      ? countriesMap[countryCode]
      : '';
  let countryName =
    typeof countryFromMap === 'string'
      ? countryFromMap.trim()
      : countryFromMap &&
          typeof countryFromMap === 'object' &&
          countryFromMap.name
        ? String(countryFromMap.name).trim()
        : '';

  if (
    !countryName &&
    authorEntry &&
    typeof authorEntry === 'object' &&
    authorEntry.country
  ) {
    countryName = String(authorEntry.country).trim();
  }
  if (!countryName && regionDisplayNames) {
    try {
      countryName = regionDisplayNames.of(countryCode) || countryCode;
    } catch {
      countryName = countryCode;
    }
  }
  if (!countryName) countryName = countryCode;

  return {
    authorId,
    author,
    authorLastName,
    wikipediaUrl,
    imageUrl,
    countryCode,
    countryName,
    flagSvg: getCountryFlagSvg(countryCode),
  };
}

/**
 * Resolves translator name and ID from authors.json lookup map.
 * Supports string ID, array of IDs, comma-separated IDs, and backwards-compatible raw string.
 * @param {Record<string, any>} raw
 * @param {Record<string, any>} [authorsMap={}]
 * @returns {{ translator: string, translatorId: string, translatorIds: string[] }}
 */
export function resolveTranslatorInfo(raw, authorsMap = {}) {
  const ref =
    raw.translatorId !== undefined &&
    raw.translatorId !== null &&
    raw.translatorId !== ''
      ? raw.translatorId
      : raw.translator !== undefined && raw.translator !== null
        ? raw.translator
        : '';

  if (!ref) {
    return { translator: '', translatorId: '', translatorIds: [] };
  }

  if (Array.isArray(ref)) {
    const ids = [];
    const names = [];
    for (const item of ref) {
      const id = String(item || '').trim();
      if (!id) continue;
      ids.push(id);
      const entry =
        authorsMap && typeof authorsMap === 'object'
          ? authorsMap[id] || authorsMap[id.toLowerCase()]
          : null;
      names.push(formatAuthorDisplayName(entry) || id);
    }
    const translator =
      names.length <= 2
        ? names.join(' & ')
        : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
    return {
      translator,
      translatorId: ids.join('-'),
      translatorIds: ids,
    };
  }

  const rawStr = String(ref).trim();
  if (!rawStr) {
    return { translator: '', translatorId: '', translatorIds: [] };
  }

  if (rawStr.includes(',')) {
    const parts = rawStr
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const ids = [];
    const names = [];
    for (const part of parts) {
      ids.push(part);
      const entry =
        authorsMap && typeof authorsMap === 'object'
          ? authorsMap[part] || authorsMap[part.toLowerCase()]
          : null;
      names.push(formatAuthorDisplayName(entry) || part);
    }
    const translator =
      names.length <= 2
        ? names.join(' & ')
        : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
    return {
      translator,
      translatorId: rawStr,
      translatorIds: ids,
    };
  }

  let entry =
    authorsMap && typeof authorsMap === 'object'
      ? authorsMap[rawStr] || authorsMap[rawStr.toLowerCase()]
      : null;

  if (!entry && authorsMap && typeof authorsMap === 'object') {
    for (const candidate of Object.values(authorsMap)) {
      if (
        candidate &&
        typeof candidate === 'object' &&
        (candidate.displayName === rawStr ||
          formatAuthorDisplayName(candidate) === rawStr)
      ) {
        entry = candidate;
        break;
      }
    }
  }

  const translator = formatAuthorDisplayName(entry) || rawStr;
  return {
    translator,
    translatorId: rawStr,
    translatorIds: [rawStr],
  };
}

const CURATED_COVER_PALETTE = [
  { spineColor: '#8E3B2E', textColor: '#F6EDE0' },
  { spineColor: '#2C3E4C', textColor: '#F3EFE6' },
  { spineColor: '#3C5E4F', textColor: '#F7EBCE' },
  { spineColor: '#4D3227', textColor: '#F4DFBE' },
  { spineColor: '#1F4959', textColor: '#EBD7B7' },
  { spineColor: '#C4623D', textColor: '#FFF8EE' },
  { spineColor: '#28352E', textColor: '#E9D9B9' },
  { spineColor: '#6B2E26', textColor: '#F4E8D4' },
  { spineColor: '#C9963B', textColor: '#261910' },
  { spineColor: '#E3D9C6', textColor: '#231F1D' },
  { spineColor: '#1E1F23', textColor: '#D4A857' },
  { spineColor: '#455360', textColor: '#F1ECE3' },
];

/**
 * Deterministic string hash for fallback cover colors.
 * @param {string} input
 * @returns {number}
 */
export function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Extracts sortable last name, preferring explicit authorLastName when provided.
 * @param {{ author?: string, authorLastName?: string }} book
 * @returns {string}
 */
export function getAuthorLastName(book) {
  if (book.authorLastName?.trim()) {
    return book.authorLastName.trim();
  }
  const parts = String(book.author || 'Unknown')
    .trim()
    .split(/\s+/);
  return parts[parts.length - 1] || 'Unknown';
}

/**
 * Strips leading English articles ("The ", "A ", "An ") for natural title sorting.
 * @param {string} title
 * @returns {string}
 */
export function getTitleSortKey(title) {
  return String(title || '')
    .trim()
    .replace(/^(the|a|an)\s+/i, '')
    .toLowerCase();
}

/**
 * Extracts a numeric year from a date string, handling BC/BCE and ancient AD dates.
 * @param {string | number | undefined | null} dateValue
 * @returns {number | null}
 */
export function extractYear(dateValue) {
  if (dateValue === undefined || dateValue === null) return null;
  const text = String(dateValue).trim();
  if (!text) return null;

  const bcMatch = text.match(/\b(\d{1,4})\s*(?:BC|BCE)\b/i);
  if (bcMatch) {
    return -Number(bcMatch[1]);
  }

  const fourDigit = text.match(/\b(\d{4})\b/);
  if (fourDigit) {
    return Number(fourDigit[1]);
  }

  const adMatch = text.match(/\b(\d{1,3})\s*(?:AD|CE)\b/i);
  if (adMatch) {
    return Number(adMatch[1]);
  }

  const centuryMatch = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)\s+century\s*(BC|BCE)?/i,
  );
  if (centuryMatch) {
    const century = Number(centuryMatch[1]);
    const approx = (century - 1) * 100 + 50;
    return centuryMatch[2] ? -approx : approx;
  }

  return null;
}

/**
 * Formats a compact original publication year badge string (e.g. "1972", "2100 BC", "8th c. BC").
 * @param {string | number | undefined | null} originalDateValue
 * @param {string | number | undefined | null} fallbackDateValue
 * @returns {string}
 */
export function formatOriginalYearBadge(
  originalDateValue,
  fallbackDateValue = '',
) {
  const primary = String(originalDateValue ?? '').trim();
  const fallback = String(fallbackDateValue ?? '').trim();
  const text = primary || fallback;
  if (!text) return '';

  const bcMatch = text.match(/\b(\d{1,4})\s*(?:BC|BCE)\b/i);
  if (bcMatch) {
    return `${bcMatch[1]} BC`;
  }

  const adMatch = text.match(/\b(\d{1,4})\s*(?:AD|CE)\b/i);
  if (adMatch) {
    return `${adMatch[1]} AD`;
  }

  const centuryMatch = text.match(
    /\b(\d{1,2}(?:st|nd|rd|th))\s+century\s*(BC|BCE|AD|CE)?/i,
  );
  if (centuryMatch) {
    const era = centuryMatch[2]
      ? ` ${centuryMatch[2].toUpperCase().replace('BCE', 'BC').replace('CE', 'AD')}`
      : '';
    return `${centuryMatch[1]} c.${era}`;
  }

  const fourDigit = text.match(/\b(\d{4})\b/);
  if (fourDigit) {
    return fourDigit[1];
  }

  return '';
}

/**
 * Derives a human-readable book length label from page count unless explicitly set.
 * @param {{ pages?: number, length?: string }} book
 * @returns {string}
 */
export function getLengthLabel(book) {
  if (book.length && String(book.length).trim()) {
    return String(book.length).trim();
  }
  const pages = Number(book.pages) || 0;
  if (pages <= 0) return 'Standard';
  if (pages < 200) return 'Short';
  if (pages < 360) return 'Medium';
  if (pages < 550) return 'Long';
  return 'Epic';
}

/**
 * Computes a normalized 0..1 thickness ratio from page count so shelf covers scale
 * visually with book length.
 * @param {number} pages
 * @param {number} [minPages=32]
 * @param {number} [maxPages=1600]
 * @returns {number}
 */
export function getPageThicknessRatio(pages, minPages = 32, maxPages = 1600) {
  const cleanPages = Number(pages) || 0;
  if (cleanPages <= 0) return 0.25;
  const clamped = Math.min(maxPages, Math.max(minPages, cleanPages));
  return (
    Math.round(((clamped - minPages) / (maxPages - minPages)) * 1000) / 1000
  );
}

/**
 * Formats a word count number/string as compact "125k words" (or "1.5k words" / "800 words").
 * @param {number | string | null | undefined} words
 * @returns {string}
 */
export function formatWordCount(words) {
  if (words === null || words === undefined || words === '') return '';
  const cleanWords = String(words)
    .replace(/[,\s~]+/g, '')
    .trim();
  if (!cleanWords) return '';

  const num = Number(cleanWords);
  if (!Number.isFinite(num)) {
    return `${cleanWords} words`;
  }
  if (num <= 0) {
    return '';
  }
  if (num >= 1000) {
    const kValue = Math.round(num / 100) / 10;
    return `${kValue}k words`;
  }
  return `${Math.round(num)} words`;
}

/**
 * Formats book length as "124 pages (123k words)".
 * @param {number} pages
 * @param {number | string} words
 * @returns {string}
 */
export function formatLengthSummary(pages, words) {
  const cleanPages = Number(pages) > 0 ? Math.round(Number(pages)) : 0;
  const formattedWords = formatWordCount(words);

  if (cleanPages > 0 && formattedWords) {
    return `${cleanPages} pages (${formattedWords})`;
  }
  if (cleanPages > 0) {
    return `${cleanPages} pages`;
  }
  if (formattedWords) {
    return formattedWords;
  }
  return 'Not listed';
}

/**
 * Resolves tier metadata (S/A/B/C/D) and pill color/class from ratings lookup.
 * @param {string | number | null} ratingIdOrValue
 * @param {string} [ratingLabel]
 * @param {Record<string, any>} [ratingsMap={}]
 * @returns {{ id: string, letter: string, name: string, label: string, color: string, value: number, tierClass: string } | null}
 */
export function getRatingTier(
  ratingIdOrValue,
  ratingLabel = '',
  ratingsMap = {},
) {
  if (
    ratingIdOrValue === null ||
    ratingIdOrValue === undefined ||
    ratingIdOrValue === ''
  ) {
    const rawLabel = String(ratingLabel || '').trim();
    if (!rawLabel) return null;
    const m = rawLabel.match(/^([SABCD])\b/i);
    if (!m) return null;
    ratingIdOrValue = m[1].toUpperCase();
  }

  let letter = '';
  if (typeof ratingIdOrValue === 'number') {
    const map = { 5: 'S', 4: 'A', 3: 'B', 2: 'C', 1: 'D' };
    letter = map[ratingIdOrValue] || '';
  } else {
    const raw = String(ratingIdOrValue).trim();
    if (
      ratingsMap &&
      typeof ratingsMap === 'object' &&
      (ratingsMap[raw] || ratingsMap[raw.toUpperCase()])
    ) {
      letter = (ratingsMap[raw] ? raw : raw.toUpperCase()).trim();
    } else {
      const prefixMatch = raw.match(/^([SABCD])\b/i);
      letter = prefixMatch ? prefixMatch[1].toUpperCase() : raw.toUpperCase();
    }
  }

  if (!letter) return null;

  const defaultMeta = {
    S: { name: 'Masterpiece', color: '#7c3aed', value: 5 },
    A: { name: 'Standout', color: '#16a34a', value: 4 },
    B: { name: 'Solid', color: '#2563eb', value: 3 },
    C: { name: 'Fair', color: '#d97706', value: 2 },
    D: { name: 'Weak', color: '#dc2626', value: 1 },
  };

  const lookup =
    ratingsMap && typeof ratingsMap === 'object'
      ? ratingsMap[letter] ||
        ratingsMap[letter.toUpperCase()] ||
        ratingsMap[letter.toLowerCase()]
      : null;

  const name = lookup?.name
    ? String(lookup.name).trim()
    : defaultMeta[letter]?.name || letter;

  const color = lookup?.color
    ? String(lookup.color).trim()
    : defaultMeta[letter]?.color || '#6b7280';

  const value =
    lookup && typeof lookup.value === 'number'
      ? lookup.value
      : defaultMeta[letter]?.value ||
        (typeof ratingIdOrValue === 'number' ? ratingIdOrValue : 0);

  return {
    id: letter,
    letter,
    name,
    label: `${letter} - ${name}`,
    color,
    value,
    tierClass: `tier-${letter.toLowerCase()}`,
  };
}

function splitAwardClauses(awardsStr) {
  const raw = String(awardsStr || '').trim();
  if (!raw) return [];

  const clauses = [];
  let current = '';
  let depth = 0;
  for (const ch of raw) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      if (current.trim()) clauses.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) clauses.push(current.trim());
  return clauses;
}

export function parseAwardEntry(rawItem) {
  if (rawItem && typeof rawItem === 'object') {
    const award = rawItem.award ? String(rawItem.award).trim() : '';
    const place = rawItem.place ? String(rawItem.place).trim() : 'Winner';
    const year =
      rawItem.year !== undefined && rawItem.year !== null
        ? String(rawItem.year).trim()
        : '';
    const notes = rawItem.notes ? String(rawItem.notes).trim() : '';
    return award ? { award, place, year, notes } : null;
  }

  let text = String(rawItem || '').trim();
  if (!text) return null;

  let year = '';
  let notes = '';
  const parenMatch = text.match(/\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    text = text.slice(0, parenMatch.index).trim();
    const parts = parenMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const yearParts = [];
    const noteParts = [];
    for (const p of parts) {
      if (/^\d{4}$/.test(p)) yearParts.push(p);
      else noteParts.push(p);
    }
    year = yearParts.join(', ');
    notes = noteParts.join(', ');
  }

  let place = 'Winner';
  const placeMatch = text.match(/\s+(finalist|shortlist|longlist|nominee)$/i);
  if (placeMatch) {
    const rawPlace = placeMatch[1].toLowerCase();
    place = rawPlace.charAt(0).toUpperCase() + rawPlace.slice(1);
    text = text.slice(0, placeMatch.index).trim();
  }

  return text ? { award: text, place, year, notes } : null;
}

export function formatAwardEntryText(entry) {
  if (!entry?.award) return '';
  const details = [];
  if (entry.place && entry.place.toLowerCase() !== 'winner') {
    details.push(entry.place);
  }
  if (entry.year) details.push(entry.year);
  if (entry.notes) details.push(entry.notes);
  return details.length > 0
    ? `${entry.award} (${details.join(', ')})`
    : entry.award;
}

export function normalizeAwardsList(rawAwards) {
  if (Array.isArray(rawAwards)) {
    return rawAwards.map(parseAwardEntry).filter(Boolean);
  }
  return splitAwardClauses(rawAwards).map(parseAwardEntry).filter(Boolean);
}

function matchMajorAward(entryOrText) {
  const entry = parseAwardEntry(entryOrText);
  if (!entry) return null;

  const lower = entry.award.toLowerCase();
  const isDimmed = entry.place.toLowerCase() !== 'winner';
  const suffix = isDimmed ? ` (${entry.place})` : '';

  if (lower.includes('nobel prize')) {
    return {
      key: 'nobel',
      shortLabel: 'N',
      name: `Nobel Prize in Literature${suffix}`,
      badgeClass: 'award-nobel',
      isDimmed,
    };
  }
  if (lower.includes('pulitzer prize')) {
    return {
      key: 'pulitzer',
      shortLabel: 'P',
      name: `Pulitzer Prize${suffix}`,
      badgeClass: 'award-pulitzer',
      isDimmed,
    };
  }
  if (lower.includes('booker prize')) {
    const baseName = lower.includes('international booker')
      ? 'International Booker Prize'
      : 'Booker Prize';
    return {
      key: 'booker',
      shortLabel: 'B',
      name: `${baseName}${suffix}`,
      badgeClass: 'award-booker',
      isDimmed,
    };
  }
  if (lower.includes('national book award')) {
    return {
      key: 'nba',
      shortLabel: 'NBA',
      name: `National Book Award${suffix}`,
      badgeClass: 'award-nba',
      isDimmed,
    };
  }
  if (lower.includes('hugo award')) {
    const baseName = lower.includes('retro hugo')
      ? 'Retro Hugo Award'
      : 'Hugo Award';
    return {
      key: 'hugo',
      shortLabel: 'H',
      name: `${baseName}${suffix}`,
      badgeClass: 'award-hugo',
      isDimmed,
    };
  }
  if (lower.includes('nebula award')) {
    return {
      key: 'nebula',
      shortLabel: 'Nb',
      name: `Nebula Award${suffix}`,
      badgeClass: 'award-nebula',
      isDimmed,
    };
  }
  return {
    key: 'other',
    shortLabel: '★',
    name: formatAwardEntryText(entry),
    badgeClass: 'award-other',
    isDimmed,
  };
}

/**
 * Extracts literary award badges (winners full, nominees/finalists/shortlists dimmed)
 * for Nobel, Pulitzer, Booker, National Book Award, Hugo, Nebula, and other awards.
 * @param {Array<Record<string, any>> | string[] | string | undefined | null} rawAwards
 * @returns {Array<{ key: string, shortLabel: string, name: string, badgeClass: string, isDimmed: boolean }>}
 */
export function getMajorAwards(rawAwards) {
  const found = new Map();
  for (const entry of normalizeAwardsList(rawAwards)) {
    const badge = matchMajorAward(entry);
    if (!badge) continue;

    if (!found.has(badge.key)) {
      found.set(badge.key, { ...badge });
    } else {
      const existing = found.get(badge.key);
      if (existing.isDimmed && !badge.isDimmed) {
        existing.isDimmed = false;
        existing.name = badge.name;
      } else if (
        badge.key === 'other' &&
        existing.isDimmed === badge.isDimmed
      ) {
        existing.name = `${existing.name}, ${badge.name}`;
      }
    }
  }
  return [...found.values()];
}

/**
 * Normalizes awards into individual entries with matching award badge (dimmed for non-winners).
 * @param {Array<Record<string, any>> | string[] | string | undefined | null} rawAwards
 * @returns {Array<{ text: string, award: string, place: string, year: string, notes: string, badge: { key: string, shortLabel: string, name: string, badgeClass: string, isDimmed: boolean } | null }>}
 */
export function getAwardEntries(rawAwards) {
  return normalizeAwardsList(rawAwards).map((entry) => ({
    ...entry,
    text: formatAwardEntryText(entry),
    badge: matchMajorAward(entry),
  }));
}

/**
 * Determines relative luminance (0..1) for hex colors to guarantee high contrast.
 * @param {string} hex
 * @returns {number}
 */
export function getLuminance(hex) {
  const clean = String(hex || '#2C3E4C').replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Cleans Open Library markdown/reference artifacts into readable prose and creates
 * a short synopsis plus full-text toggle support.
 * @param {string | { value?: string } | null | undefined} rawDescription
 * @param {number} [maxChars=320]
 * @returns {{ shortText: string, fullText: string, isTruncated: boolean }}
 */
export function cleanDescription(rawDescription, maxChars = 320) {
  const raw =
    typeof rawDescription === 'object' && rawDescription !== null
      ? rawDescription.value || ''
      : String(rawDescription || '');

  if (!raw.trim()) {
    return { shortText: '', fullText: '', isTruncated: false };
  }

  const fullText = raw
    .replace(/^\s*\[[^\]]+\]:\s*https?:\/\/\S+.*$/gm, '')
    .replace(/\(\[[^\]]+\]\[\d+\]\)/g, '')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^\s{0,3}(?:>+|#+)\s?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^-{3,}$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!fullText) {
    return { shortText: '', fullText: '', isTruncated: false };
  }

  if (fullText.length <= maxChars) {
    return { shortText: fullText, fullText, isTruncated: false };
  }

  const slice = fullText.slice(0, maxChars);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
  );

  let shortText;
  if (lastSentenceEnd >= Math.floor(maxChars * 0.55)) {
    shortText = slice.slice(0, lastSentenceEnd + 1).trim();
  } else {
    const lastSpace = slice.lastIndexOf(' ');
    shortText = `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim()}…`;
  }

  return {
    shortText,
    fullText,
    isTruncated: shortText.length < fullText.length,
  };
}

/**
 * Resolves prioritized Open Library cover URLs.
 * Prefers enriched openLibraryCoverId (exact verified edition art) before explicit ISBN,
 * deduplicating when only one is available.
 * @param {string} cleanIsbn
 * @param {string | number | null | undefined} openLibraryCoverId
 * @param {'M' | 'L'} size
 * @returns {string[]}
 */
export function buildCoverCandidates(cleanIsbn, openLibraryCoverId, size) {
  const candidates = [];
  const cleanCoverId = String(openLibraryCoverId ?? '').trim();
  if (cleanCoverId) {
    candidates.push(
      `https://covers.openlibrary.org/b/id/${encodeURIComponent(cleanCoverId)}-${size}.jpg?default=false`,
    );
  }
  if (cleanIsbn) {
    candidates.push(
      `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(cleanIsbn)}-${size}.jpg?default=false`,
    );
  }
  return candidates;
}

/**
 * Resolves genre acronym IDs (or legacy strings) against genres.json lookup map.
 * @param {unknown} rawGenres
 * @param {unknown} rawGenre
 * @param {Record<string, any>} [genresMap={}]
 * @returns {{ genreIds: string[], genres: string[], genreDisplay: string }}
 */
function resolveBookGenres(rawGenres, rawGenre, genresMap = {}) {
  const source = Array.isArray(rawGenres)
    ? rawGenres
    : Array.isArray(rawGenre)
      ? rawGenre
      : String(rawGenre || '')
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean);

  const genreIds = [];
  const genres = [];
  for (const item of source) {
    const token = String(item || '').trim();
    if (!token) continue;
    genreIds.push(token);
    const mapped =
      genresMap && typeof genresMap === 'object' ? genresMap[token] : null;
    const label =
      typeof mapped === 'string'
        ? mapped.trim()
        : mapped && typeof mapped === 'object' && mapped.name
          ? String(mapped.name).trim()
          : '';
    genres.push(label || token);
  }

  const finalGenres = genres.length > 0 ? genres : ['General'];
  return {
    genreIds,
    genres: finalGenres,
    genreDisplay: finalGenres.join(', '),
  };
}

/**
 * Normalizes a raw JSON book entry with Open Library cover URLs and archival fallbacks.
 * @param {Record<string, any>} raw
 * @param {number} index
 * @param {Record<string, any>} [authorsMap={}]
 * @param {Record<string, any>} [genresMap={}]
 * @param {Record<string, any>} [countriesMap={}]
 * @param {Record<string, any>} [readingLogMap={}]
 */
export function normalizeBook(
  raw,
  index,
  authorsMap = {},
  genresMap = {},
  countriesMap = {},
  readingLogMap = {},
  ratingsMap = {},
) {
  const title = String(raw.title || 'Untitled Volume').trim();
  const authorInfo = resolveAuthorInfo(raw, authorsMap, countriesMap);
  const { author, authorLastName, authorId } = authorInfo;
  const translatorInfo = resolveTranslatorInfo(raw, authorsMap);
  const { translator, translatorId, translatorIds } = translatorInfo;
  const id = String(raw.id || `${title}-${author}-${index}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const seed = hashString(`${title}-${author}`);
  const fallbackColors =
    CURATED_COVER_PALETTE[seed % CURATED_COVER_PALETTE.length];
  const spineColor = raw.spineColor || fallbackColors.spineColor;
  const isLightSpine = getLuminance(spineColor) > 0.45;
  const textColor = raw.textColor || (isLightSpine ? '#231E1A' : '#F6EFE3');

  const cleanIsbn = String(raw.isbn || '').replace(/[^0-9Xx]/g, '');
  const openLibraryCoverId = String(
    raw.openLibraryCoverId ?? raw.coverId ?? '',
  ).trim();

  const publishedYear = extractYear(raw.publishedDate);
  const originalYear = extractYear(raw.originalPublishedDate);
  const effectiveYear = originalYear !== null ? originalYear : publishedYear;

  const parsedBookRating =
    raw.rating === null || raw.rating === undefined || raw.rating === ''
      ? null
      : Math.max(1, Math.min(5, Math.round(Number(raw.rating))));
  const bookRatingLabel = raw.ratingLabel ? String(raw.ratingLabel).trim() : '';

  const resolvedGenres = resolveBookGenres(raw.genres, raw.genre, genresMap);

  const coverThumbUrls = buildCoverCandidates(
    cleanIsbn,
    openLibraryCoverId,
    'M',
  );
  const coverLargeUrls = buildCoverCandidates(
    cleanIsbn,
    openLibraryCoverId,
    'L',
  );
  const pages = Number(raw.pages) || 0;
  const parsedWords =
    typeof raw.words === 'number'
      ? raw.words
      : Number(
          String(raw.words || '')
            .replace(/[,\s~]+/g, '')
            .trim(),
        );
  const words =
    Number.isFinite(parsedWords) && parsedWords > 0
      ? Math.round(parsedWords)
      : 0;

  const workKey = raw.workKey ? String(raw.workKey).trim() : '';
  const openLibraryUrl = workKey
    ? `https://openlibrary.org${workKey}`
    : cleanIsbn
      ? `https://openlibrary.org/isbn/${encodeURIComponent(cleanIsbn)}`
      : `https://openlibrary.org/search?q=${encodeURIComponent(`${title} ${author}`)}`;

  const goodreadsUrl = `https://www.goodreads.com/search?q=${encodeURIComponent(
    cleanIsbn || `${title} ${author}`,
  )}`;

  const bookReadEntries =
    readingLogMap && (readingLogMap[id] || (raw.id && readingLogMap[raw.id]))
      ? readingLogMap[id] || readingLogMap[raw.id]
      : raw.dateRead;

  const dateReadEntries = normalizeReadEntries(
    bookReadEntries,
    raw.read,
    raw.dnf,
    raw.notes,
    raw.ratingId || null,
    parsedBookRating,
    bookRatingLabel,
    ratingsMap,
  );
  const readHistory = sortReadHistoryEntries(dateReadEntries);
  const latestReadEntry = readHistory[0] || null;
  const latestRatedEntry =
    readHistory.find(
      (entry) =>
        entry.ratingTier !== null ||
        (entry.ratingId !== null &&
          entry.ratingId !== undefined &&
          entry.ratingId !== '') ||
        entry.rating !== null ||
        entry.ratingLabel !== '',
    ) || null;

  const parsedRating = latestRatedEntry
    ? latestRatedEntry.rating
    : parsedBookRating;
  const ratingLabel = latestRatedEntry
    ? latestRatedEntry.ratingLabel
    : bookRatingLabel;
  const ratingId = latestRatedEntry
    ? latestRatedEntry.ratingId
    : raw.ratingId || null;
  const ratingTier = latestRatedEntry
    ? latestRatedEntry.ratingTier
    : getRatingTier(ratingId || parsedRating, ratingLabel, ratingsMap);

  const inReadingLog = dateReadEntries.length > 0;
  const status = latestReadEntry ? latestReadEntry.status : null;
  const isReading = status === 'READING';
  const read = readHistory.some(
    (entry) => entry.status === 'FINISHED' || entry.status === 'DNF',
  );
  const dnf = status === 'DNF';
  const notes =
    latestReadEntry?.notes ||
    readHistory
      .map((entry) => entry.notes)
      .filter(Boolean)
      .join('\n\n');
  const dateReadDisplay = readHistory
    .map((entry) => {
      if (entry.status === 'READING') {
        const formatted = formatDateReadText(entry.date);
        return formatted
          ? `Currently reading (${formatted})`
          : 'Currently reading';
      }
      const formatted = formatDateReadText(entry.date);
      if (!formatted) return '';
      return readHistory.length > 1 && entry.status === 'DNF'
        ? `${formatted} (DNF)`
        : formatted;
    })
    .filter(Boolean)
    .join(', ');

  return {
    id,
    title,
    authorId,
    author,
    authorLastName,
    authorWikipediaUrl: authorInfo.wikipediaUrl,
    authorImageUrl: authorInfo.imageUrl,
    authorCountryCode: authorInfo.countryCode,
    authorCountryName: authorInfo.countryName,
    authorFlagSvg: authorInfo.flagSvg,
    isbn: cleanIsbn,
    openLibraryCoverId,
    workKey,
    openLibraryUrl,
    goodreadsUrl,
    pages,
    pageThicknessRatio: getPageThicknessRatio(pages),
    words,
    lengthLabel: getLengthLabel(raw),
    lengthDisplay: formatLengthSummary(pages, words),
    publishedDate: raw.publishedDate ? String(raw.publishedDate).trim() : '',
    originalPublishedDate: raw.originalPublishedDate
      ? String(raw.originalPublishedDate).trim()
      : '',
    originalYearDisplay: formatOriginalYearBadge(
      raw.originalPublishedDate,
      raw.publishedDate,
    ),
    effectiveYear,
    translator,
    translatorId,
    translatorIds,
    genre: resolvedGenres.genreDisplay,
    genres: resolvedGenres.genres,
    genreIds: resolvedGenres.genreIds,
    format: String(raw.format || 'paperback').toLowerCase(),
    publisher: raw.publisher ? String(raw.publisher).trim() : '',
    awards: normalizeAwardsList(raw.awards),
    majorAwards: getMajorAwards(raw.awards),
    awardEntries: getAwardEntries(raw.awards),
    dateRead: dateReadEntries,
    readHistory,
    dateReadDisplay,
    status,
    inReadingLog,
    isReading,
    dnf,
    finishedInfo: formatRelativeDateFinished(
      latestReadEntry?.date || '',
      new Date(),
      status || 'FINISHED',
    ),
    spineColor,
    textColor,
    isLightSpine,
    read,
    ratingId: ratingTier ? ratingTier.id : ratingId || null,
    rating: parsedRating,
    ratingLabel,
    ratingTier,
    notes,
    description: raw.description ? String(raw.description).trim() : '',
    coverThumbUrls,
    coverLargeUrls,
    coverThumbUrl: coverThumbUrls[0] || '',
    coverLargeUrl: coverLargeUrls[0] || '',
    titleSortKey: getTitleSortKey(title),
    searchText: [
      title,
      author,
      authorInfo.countryName,
      authorInfo.countryCode,
      translator,
      resolvedGenres.genreDisplay,
      resolvedGenres.genreIds.join(' '),
      raw.publisher ? String(raw.publisher).trim() : '',
      normalizeAwardsList(raw.awards).map(formatAwardEntryText).join(' '),
      cleanIsbn,
      raw.publishedDate ? String(raw.publishedDate).trim() : '',
      raw.originalPublishedDate ? String(raw.originalPublishedDate).trim() : '',
    ]
      .join(' ')
      .toLowerCase(),
  };
}

function parseReadEntryRating(
  rawRatingId,
  rawRating,
  rawRatingLabel,
  ratingsMap = {},
) {
  let ratingId = rawRatingId;
  let rating = rawRating;
  let label = rawRatingLabel;
  let map = ratingsMap;

  if (
    (typeof rawRatingId === 'number' ||
      rawRatingId === null ||
      rawRatingId === undefined) &&
    typeof rawRating === 'string' &&
    (typeof rawRatingLabel === 'object' || rawRatingLabel === undefined)
  ) {
    ratingId = null;
    rating = rawRatingId;
    label = rawRating;
    map = rawRatingLabel || {};
  }

  const token =
    ratingId !== undefined && ratingId !== null && ratingId !== ''
      ? ratingId
      : label
        ? label
        : rating;
  const tier = getRatingTier(token, label, map);
  return {
    ratingId: tier ? tier.id : null,
    rating: tier ? tier.value : null,
    ratingLabel: tier ? tier.label : label ? String(label).trim() : '',
    ratingTier: tier,
  };
}

export function normalizeReadingStatus(
  rawStatus,
  legacyDnf = false,
  fallback = 'FINISHED',
) {
  const clean = String(rawStatus || '')
    .trim()
    .toUpperCase();
  if (clean === 'FINISHED' || clean === 'READING' || clean === 'DNF') {
    return clean;
  }
  if (legacyDnf) return 'DNF';
  return fallback;
}

/**
 * Normalizes raw dateRead (array of { date, status, ratingId, rating, ratingLabel, notes } objects or legacy string)
 * into a clean array of read-session objects.
 * @param {unknown} rawDateRead
 * @param {unknown} [legacyRead]
 * @param {unknown} [legacyDnf]
 * @param {unknown} [legacyNotes]
 * @param {string | number | null} [arg5]
 * @param {number | string | null} [arg6]
 * @param {string | Record<string, any>} [arg7]
 * @param {Record<string, any>} [arg8]
 * @returns {Array<{
 *   date: string,
 *   dateDisplay: string,
 *   status: 'FINISHED' | 'READING' | 'DNF',
 *   dnf: boolean,
 *   isReading: boolean,
 *   ratingId: string | null,
 *   rating: number | null,
 *   ratingLabel: string,
 *   ratingTier: ReturnType<typeof getRatingTier>,
 *   notes: string,
 *   timestamp: number
 * }>}
 */
export function normalizeReadEntries(
  rawDateRead,
  legacyRead = false,
  legacyDnf = false,
  legacyNotes = '',
  arg5 = null,
  arg6 = null,
  arg7 = '',
  arg8 = {},
) {
  let fallbackRatingId = null;
  let fallbackRating = null;
  let fallbackRatingLabel = '';
  let ratingsMap = {};

  if (
    typeof arg5 === 'object' &&
    arg5 !== null &&
    !Array.isArray(arg5) &&
    arg6 === null &&
    arg7 === ''
  ) {
    ratingsMap = arg5;
  } else if (typeof arg7 === 'object' && arg7 !== null) {
    fallbackRating = arg5;
    fallbackRatingLabel = String(arg6 || '');
    ratingsMap = arg7;
  } else if (
    typeof arg5 === 'string' &&
    (arg5.length <= 2 || ['S', 'A', 'B', 'C', 'D'].includes(arg5.toUpperCase()))
  ) {
    fallbackRatingId = arg5;
    fallbackRating = arg6;
    fallbackRatingLabel = String(arg7 || '');
    ratingsMap = typeof arg8 === 'object' && arg8 !== null ? arg8 : {};
  } else {
    fallbackRating = arg5;
    fallbackRatingLabel = typeof arg6 === 'string' ? arg6 : '';
    ratingsMap =
      typeof arg7 === 'object' && arg7 !== null
        ? arg7
        : typeof arg8 === 'object' && arg8 !== null
          ? arg8
          : {};
  }

  const fallbackNotes = legacyNotes ? String(legacyNotes).trim() : '';
  const fallbackRatingInfo = parseReadEntryRating(
    fallbackRatingId,
    fallbackRating,
    fallbackRatingLabel,
    ratingsMap,
  );

  if (Array.isArray(rawDateRead)) {
    return rawDateRead
      .filter((entry) => entry && typeof entry === 'object')
      .map((entry) => {
        const date = entry.date ? String(entry.date).trim() : '';
        const parsedDate = parseFinishedDate(date);
        const status = normalizeReadingStatus(
          entry.status,
          Boolean(entry.dnf),
          'FINISHED',
        );
        const hasOwnRating =
          entry.ratingId !== undefined ||
          entry.rating !== undefined ||
          entry.ratingLabel !== undefined;
        const ratingInfo = hasOwnRating
          ? parseReadEntryRating(
              entry.ratingId,
              entry.rating,
              entry.ratingLabel,
              ratingsMap,
            )
          : fallbackRatingInfo;

        const dateDisplay = date
          ? formatDateReadText(date)
          : status === 'READING'
            ? 'Currently reading'
            : 'Date not recorded';

        return {
          date,
          dateDisplay,
          status,
          dnf: status === 'DNF',
          isReading: status === 'READING',
          ...ratingInfo,
          notes: entry.notes ? String(entry.notes).trim() : '',
          timestamp: parsedDate ? parsedDate.timestamp : -1,
        };
      });
  }

  const rawText = rawDateRead ? String(rawDateRead).trim() : '';
  if (rawText && rawText.toLowerCase() !== 'unread') {
    const legacyStatus = legacyDnf ? 'DNF' : 'FINISHED';
    const matches = [...rawText.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)];
    const noteMatch = rawText.match(/\(([^)]+)\)/);
    const parsedNotes = noteMatch ? noteMatch[1].trim() : fallbackNotes;
    if (matches.length > 0) {
      return matches.map((m, idx) => {
        const parsedDate = parseFinishedDate(m[1]);
        return {
          date: m[1],
          dateDisplay: formatDateReadText(m[1]),
          status: legacyStatus,
          dnf: legacyStatus === 'DNF',
          isReading: false,
          ...fallbackRatingInfo,
          notes: idx === matches.length - 1 ? parsedNotes : '',
          timestamp: parsedDate ? parsedDate.timestamp : -1,
        };
      });
    }
    const parsedDate = parseFinishedDate(rawText);
    return [
      {
        date: rawText,
        dateDisplay: formatDateReadText(rawText) || 'Date not recorded',
        status: legacyStatus,
        dnf: legacyStatus === 'DNF',
        isReading: false,
        ...fallbackRatingInfo,
        notes: parsedNotes,
        timestamp: parsedDate ? parsedDate.timestamp : -1,
      },
    ];
  }

  if (legacyRead || legacyDnf || fallbackNotes) {
    const legacyStatus = legacyDnf ? 'DNF' : 'FINISHED';
    return [
      {
        date: '',
        dateDisplay: 'Date not recorded',
        status: legacyStatus,
        dnf: legacyStatus === 'DNF',
        isReading: false,
        ...fallbackRatingInfo,
        notes: fallbackNotes,
        timestamp: -1,
      },
    ];
  }

  return [];
}

function sortReadHistoryEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  return entries
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      const readingA = a.entry.status === 'READING' ? 1 : 0;
      const readingB = b.entry.status === 'READING' ? 1 : 0;
      if (readingB !== readingA) return readingB - readingA;

      const tsA = a.entry.timestamp ?? -1;
      const tsB = b.entry.timestamp ?? -1;
      if (tsB !== tsA) return tsB - tsA;
      return b.idx - a.idx;
    })
    .map(({ entry }) => entry);
}

/**
 * Extracts the most recent YYYY-MM-DD finished date and optional parenthetical note
 * from a Date Read field.
 * @param {string} dateReadStr
 */
export function parseFinishedDate(dateReadStr) {
  const text = String(dateReadStr || '').trim();
  if (!text || text.toLowerCase() === 'unread') return null;

  const matches = [...text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)];
  if (matches.length === 0) return null;

  let latest = null;
  for (const m of matches) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const ts = new Date(year, month - 1, day).getTime();
    if (!Number.isNaN(ts) && (!latest || ts > latest.timestamp)) {
      latest = { iso: m[0], year, month, day, timestamp: ts };
    }
  }

  if (!latest) return null;

  const noteMatch = text.match(/\(([^)]+)\)/);
  return {
    ...latest,
    contextNote: noteMatch ? noteMatch[1].trim() : '',
  };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Formats numeric year, month (1..12), and day (1..31) as "May 1, 2025".
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @returns {string}
 */
export function formatIsoDateParts(year, month, day) {
  const monthName = MONTH_NAMES[month - 1];
  if (!monthName) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return `${monthName} ${day}, ${year}`;
}

/**
 * Replaces ISO YYYY-MM-DD dates in a dateRead string with "May 1, 2025" format.
 * @param {string} dateReadStr
 * @returns {string}
 */
export function formatDateReadText(dateReadStr) {
  const text = String(dateReadStr || '').trim();
  if (!text) return '';
  return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (full, y, m, d) => {
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    if (month < 1 || month > 12 || day < 1 || day > 31) return full;
    return formatIsoDateParts(year, month, day);
  });
}

/**
 * Formats a finished or reading date into natural relative prose followed by the date in parentheses,
 * e.g. "Read yesterday (May 1, 2025)" or "Currently reading".
 * @param {string} dateReadStr
 * @param {Date} [referenceDate=new Date()]
 * @param {'FINISHED' | 'READING' | 'DNF' | boolean} [statusOrDnf='FINISHED']
 */
export function formatRelativeDateFinished(
  dateReadStr,
  referenceDate = new Date(),
  statusOrDnf = 'FINISHED',
) {
  const status =
    typeof statusOrDnf === 'boolean'
      ? statusOrDnf
        ? 'DNF'
        : 'FINISHED'
      : normalizeReadingStatus(statusOrDnf, false, 'FINISHED');

  const parsed = parseFinishedDate(dateReadStr);
  const dnfDetected =
    status === 'DNF' ||
    /\bdnf\b|\bdid not finish\b/i.test(String(dateReadStr || ''));

  if (status === 'READING') {
    if (!parsed) {
      return {
        text: 'Currently reading',
        contextNote: '',
        timestamp: -1,
      };
    }
    return {
      text: `Currently reading (started ${formatIsoDateParts(parsed.year, parsed.month, parsed.day)})`,
      contextNote: parsed.contextNote,
      timestamp: parsed.timestamp,
    };
  }

  if (!parsed) {
    return {
      text: dnfDetected
        ? 'DNF (date not recorded)'
        : 'Read (date not recorded)',
      contextNote: '',
      timestamp: -1,
    };
  }

  const verb = dnfDetected ? 'DNF' : 'Read';
  const todayYear = referenceDate.getFullYear();
  const todayMonth = referenceDate.getMonth() + 1;
  const todayDay = referenceDate.getDate();
  const todayMidnight = new Date(todayYear, todayMonth - 1, todayDay).getTime();

  const diffDays = Math.round((todayMidnight - parsed.timestamp) / 86400000);
  const fullMonths =
    (todayYear - parsed.year) * 12 +
    (todayMonth - parsed.month) -
    (todayDay < parsed.day ? 1 : 0);

  let relative;
  if (diffDays < 0) {
    relative = dnfDetected ? 'DNF' : 'Finished';
  } else if (diffDays === 0) {
    relative = `${verb} today`;
  } else if (diffDays === 1) {
    relative = `${verb} yesterday`;
  } else if (diffDays < 7) {
    relative = `${verb} ${diffDays} days ago`;
  } else if (diffDays < 14) {
    relative = `${verb} 1 week ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    relative = `${verb} ${weeks} weeks ago`;
  } else if (fullMonths <= 1 && diffDays < 45) {
    relative = `${verb} 1 month ago`;
  } else if (fullMonths < 12) {
    const months = Math.max(1, fullMonths);
    relative =
      months === 1 ? `${verb} 1 month ago` : `${verb} ${months} months ago`;
  } else {
    const years = Math.floor(fullMonths / 12);
    relative = years <= 1 ? `${verb} 1 year ago` : `${verb} ${years} years ago`;
  }

  const rawNote = parsed.contextNote;
  const contextNote =
    dnfDetected && /^(dnf|did not finish)$/i.test(rawNote) ? '' : rawNote;

  return {
    text: `${relative} (${formatIsoDateParts(parsed.year, parsed.month, parsed.day)})`,
    contextNote,
    timestamp: parsed.timestamp,
  };
}

/**
 * Filters to logged books (currently reading, finished, or DNF) and sorts READING first,
 * then most recently finished first.
 * @param {Array<ReturnType<typeof normalizeBook>>} books
 */
const baseCollator =
  typeof Intl !== 'undefined' && typeof Intl.Collator === 'function'
    ? new Intl.Collator(undefined, { sensitivity: 'base' })
    : null;

function compareText(a, b) {
  return baseCollator
    ? baseCollator.compare(a, b)
    : a.localeCompare(b, undefined, { sensitivity: 'base' });
}

function getBookTitleKey(book) {
  return book.titleSortKey !== undefined
    ? book.titleSortKey
    : getTitleSortKey(book.title);
}

export function sortReadingLogBooks(books) {
  return books
    .filter((b) => b.inReadingLog || b.read)
    .sort((a, b) => {
      const readingA = a.status === 'READING' ? 1 : 0;
      const readingB = b.status === 'READING' ? 1 : 0;
      if (readingB !== readingA) return readingB - readingA;

      const tsA = a.finishedInfo?.timestamp ?? -1;
      const tsB = b.finishedInfo?.timestamp ?? -1;
      if (tsB !== tsA) return tsB - tsA;

      const rA = a.rating ?? 0;
      const rB = b.rating ?? 0;
      if (rB !== rA) return rB - rA;

      return compareText(getBookTitleKey(a), getBookTitleKey(b));
    });
}

/**
 * Sorts books grouped by author's last name, then full author name, then title.
 * @param {Array<ReturnType<typeof normalizeBook>>} books
 */
export function sortBooksByAuthorAndTitle(books) {
  return [...books].sort(compareAuthorAndTitle);
}

function compareAuthorAndTitle(a, b) {
  const lastCmp = compareText(a.authorLastName, b.authorLastName);
  if (lastCmp !== 0) return lastCmp;

  const fullAuthorCmp = compareText(a.author, b.author);
  if (fullAuthorCmp !== 0) return fullAuthorCmp;

  return compareText(getBookTitleKey(a), getBookTitleKey(b));
}

/**
 * Sorts books by the selected criterion with deterministic author/title tie-breaking.
 * @param {Array<ReturnType<typeof normalizeBook>>} books
 * @param {string} [sortBy='author']
 */
export function sortBooks(books, sortBy = 'author') {
  if (sortBy === 'author' || !sortBy) {
    return sortBooksByAuthorAndTitle(books);
  }

  return [...books].sort((a, b) => {
    if (sortBy === 'title') {
      const titleCmp = compareText(getBookTitleKey(a), getBookTitleKey(b));
      if (titleCmp !== 0) return titleCmp;
      return compareAuthorAndTitle(a, b);
    }

    if (sortBy === 'recent-read') {
      const readingA = a.status === 'READING' ? 1 : 0;
      const readingB = b.status === 'READING' ? 1 : 0;
      if (readingB !== readingA) return readingB - readingA;

      const loggedA = a.inReadingLog || a.read ? 1 : 0;
      const loggedB = b.inReadingLog || b.read ? 1 : 0;
      if (loggedB !== loggedA) return loggedB - loggedA;

      const tsA = a.finishedInfo?.timestamp ?? -1;
      const tsB = b.finishedInfo?.timestamp ?? -1;
      if (tsB !== tsA) return tsB - tsA;

      const rA = a.rating ?? 0;
      const rB = b.rating ?? 0;
      if (rB !== rA) return rB - rA;

      return compareText(getBookTitleKey(a), getBookTitleKey(b));
    }

    if (sortBy === 'rating') {
      const rA = a.rating ?? 0;
      const rB = b.rating ?? 0;
      if (rB !== rA) return rB - rA;

      const readA = a.read ? 1 : 0;
      const readB = b.read ? 1 : 0;
      if (readB !== readA) return readB - readA;

      return compareAuthorAndTitle(a, b);
    }

    if (sortBy === 'published-desc' || sortBy === 'published-asc') {
      const yA = a.effectiveYear;
      const yB = b.effectiveYear;
      if (yA === null && yB === null) return compareAuthorAndTitle(a, b);
      if (yA === null) return 1;
      if (yB === null) return -1;
      if (yA !== yB) return sortBy === 'published-desc' ? yB - yA : yA - yB;
      return compareAuthorAndTitle(a, b);
    }

    if (sortBy === 'pages-desc' || sortBy === 'pages-asc') {
      const pA = a.pages > 0 ? a.pages : null;
      const pB = b.pages > 0 ? b.pages : null;
      if (pA === null && pB === null) return compareAuthorAndTitle(a, b);
      if (pA === null) return 1;
      if (pB === null) return -1;
      if (pA !== pB) return sortBy === 'pages-desc' ? pB - pA : pA - pB;
      return compareAuthorAndTitle(a, b);
    }

    return compareAuthorAndTitle(a, b);
  });
}

/**
 * Evaluates whether a book matches the active filter criteria.
 * @param {ReturnType<typeof normalizeBook>} book
 * @param {{
 *   search: string,
 *   author: string,
 *   genre: string,
 *   publisher: string,
 *   era: string,
 *   country: string,
 *   readStatus: string,
 *   minRating: string,
 *   hasAwards: boolean
 * }} filters
 * @returns {boolean}
 */
export function matchesFilters(book, filters, preNormalizedQuery) {
  const q =
    preNormalizedQuery !== undefined
      ? preNormalizedQuery
      : filters.search.trim().toLowerCase();
  if (q) {
    if (book.searchText !== undefined) {
      if (!book.searchText.includes(q)) return false;
    } else {
      const haystack = [
        book.title,
        book.author,
        book.authorCountryName,
        book.authorCountryCode,
        book.translator,
        book.genre,
        Array.isArray(book.genreIds) ? book.genreIds.join(' ') : '',
        book.publisher,
        book.awards.map(formatAwardEntryText).join(' '),
        book.isbn,
        book.publishedDate,
        book.originalPublishedDate,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
  }

  if (filters.author !== 'all' && book.author !== filters.author) {
    return false;
  }

  if (filters.genre !== 'all' && !book.genres.includes(filters.genre)) {
    return false;
  }

  if (
    filters.publisher &&
    filters.publisher !== 'all' &&
    book.publisher !== filters.publisher
  ) {
    return false;
  }

  if (filters.era !== 'all') {
    const year = book.effectiveYear;
    if (year === null) return false;
    if (filters.era === 'pre-1950' && year >= 1950) return false;
    if (filters.era === '1950-1989' && (year < 1950 || year > 1989))
      return false;
    if (filters.era === '1990-2009' && (year < 1990 || year > 2009))
      return false;
    if (filters.era === '2010-plus' && year < 2010) return false;
  }

  if (
    filters.country &&
    filters.country !== 'all' &&
    book.authorCountryCode !== filters.country
  ) {
    return false;
  }

  if (filters.readStatus === 'read' && !book.read) return false;
  if (filters.readStatus === 'reading' && book.status !== 'READING')
    return false;
  if (
    filters.readStatus === 'unread' &&
    (book.read || book.status === 'READING')
  )
    return false;
  if (filters.readStatus === 'logged' && !(book.inReadingLog || book.read))
    return false;

  if (filters.minRating !== 'all') {
    const min = Number(filters.minRating);
    if (!book.rating || book.rating < min) return false;
  }

  if (filters.hasAwards && book.awards.length === 0) {
    return false;
  }

  return true;
}

/**
 * Determines how many book covers fit cleanly across one walnut shelf plank.
 * Targets ~12 visible books on mobile (4 across x 3+ rows) and balanced rows on desktop.
 * @param {number} shelfInnerWidth
 * @returns {number}
 */
export function getShelfColumns(shelfInnerWidth) {
  if (shelfInnerWidth < 300) return 3;
  if (shelfInnerWidth < 520) return 4;
  if (shelfInnerWidth < 740) return 5;
  if (shelfInnerWidth < 960) return 6;
  return 7;
}

/**
 * Packs sorted books onto responsive walnut shelves with fixed columns per row
 * and subtle same-author grouping metadata.
 * @param {Array<ReturnType<typeof normalizeBook>>} sortedBooks
 * @param {number} shelfInnerWidth
 * @returns {Array<{ shelfIndex: number, cols: number, items: Array<{ book: any, sameAuthorPrev: boolean, sameAuthorNext: boolean }> }>}
 */
export function packCoversIntoShelves(sortedBooks, shelfInnerWidth) {
  const cols = getShelfColumns(shelfInnerWidth);
  const shelves = [];

  for (let start = 0; start < sortedBooks.length; start += cols) {
    const slice = sortedBooks.slice(start, start + cols);
    const items = slice.map((book, idx) => {
      const prev = idx > 0 ? slice[idx - 1] : null;
      const next = idx < slice.length - 1 ? slice[idx + 1] : null;
      return {
        book,
        sameAuthorPrev: Boolean(prev && prev.author === book.author),
        sameAuthorNext: Boolean(next && next.author === book.author),
      };
    });

    shelves.push({
      shelfIndex: shelves.length,
      cols,
      items,
    });
  }

  return shelves;
}
