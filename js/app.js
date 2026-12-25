import Alpine from '../vendor/alpine.esm.js';
import {
  normalizeBook,
  sortBooksByAuthorAndTitle,
  matchesFilters,
  packCoversIntoShelves,
  cleanDescription,
  sortReadingLogBooks
} from './library.js';

const DEFAULT_FILTERS = {
  search: '',
  author: 'all',
  genre: 'all',
  publisher: 'all',
  era: 'all',
  country: 'all',
  readStatus: 'all',
  minRating: 'all',
  hasAwards: false
};

const THEME_STORAGE_KEY = 'bookshelf-theme';
const SHELF_COLOR_STORAGE_KEY = 'bookshelf-shelf-color';

const SHELF_COLORS = [
  { id: 'walnut', label: 'Walnut', swatch: '#5b3723' },
  { id: 'oak', label: 'Oak', swatch: '#b88a58' },
  { id: 'espresso', label: 'Espresso', swatch: '#29221e' },
  { id: 'white', label: 'White', swatch: '#f1f5f9' },
  { id: 'navy', label: 'Navy', swatch: '#254066' },
  { id: 'sage', label: 'Sage', swatch: '#355644' }
];

const VALID_SHELF_COLOR_IDS = new Set(SHELF_COLORS.map((item) => item.id));

function readStoredTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch {
    return 'dark';
  }
}

function readStoredShelfColor() {
  try {
    const saved = window.localStorage.getItem(SHELF_COLOR_STORAGE_KEY);
    return saved && VALID_SHELF_COLOR_IDS.has(saved) ? saved : 'walnut';
  } catch {
    return 'walnut';
  }
}

const SHEET_SCHEMA_SAMPLE = `[
  {
    "id": "watership-down-adams-2010",
    "title": "Watership Down",
    "authorId": "adams-richard",
    "isbn": "",
    "openLibraryCoverId": "6450196",
    "workKey": "/works/OL2096536W",
    "pages": 496,
    "words": 156000,
    "publishedDate": "2010",
    "originalPublishedDate": "1972",
    "translatorId": "",
    "genres": ["FAN", "CLS"],
    "publisher": "Oneworld Classics",
    "awards": [
      {
        "award": "Carnegie Medal",
        "place": "Winner",
        "year": "1972",
        "notes": ""
      }
    ]
  }
]`;

const MAX_CONCURRENT_COVERS = 6;
const COVER_PROBE_TIMEOUT_MS = 12000;

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function createBookshelfApp() {
  const descriptionCache = new Map();
  const activeProbeImages = new Set();

  // Concurrency-limited cover queue state (kept outside Alpine proxy to avoid reactive thrash)
  const queuedIds = new Set();
  const inFlightIds = new Set();
  const resolvedIds = new Set();
  const pendingQueue = [];
  let activeWorkers = 0;
  let coverObserver = null;
  let modalProbeToken = 0;

  function probeImageOnce(url) {
    return new Promise((resolve) => {
      if (!url) {
        resolve(false);
        return;
      }

      const img = new Image();
      activeProbeImages.add(img);
      let settled = false;

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        activeProbeImages.delete(img);
        resolve(ok);
      };

      const timer = window.setTimeout(() => finish(false), COVER_PROBE_TIMEOUT_MS);

      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      img.onload = () => {
        finish(img.naturalWidth > 10 && img.naturalHeight > 10);
      };
      img.onerror = () => {
        finish(false);
      };
      img.src = url;

      if (img.complete && img.naturalWidth > 10 && img.naturalHeight > 10) {
        finish(true);
      }
    });
  }

  async function probeCandidatesWithRetry(urls, maxAttemptsPerUrl = 2) {
    if (!Array.isArray(urls) || urls.length === 0) return '';

    for (const url of urls) {
      for (let attempt = 0; attempt < maxAttemptsPerUrl; attempt += 1) {
        const ok = await probeImageOnce(url);
        if (ok) return url;
        if (attempt < maxAttemptsPerUrl - 1) {
          await sleep(450 * (attempt + 1));
        }
      }
    }
    return '';
  }

  return {
    books: [],
    loading: true,
    loadError: '',
    shelfWidth: 1020,
    resizeObserver: null,

    filters: { ...DEFAULT_FILTERS },
    filtersExpanded: false,
    activeView: 'shelf', // 'shelf' | 'log'
    theme: readStoredTheme(),
    shelfColor: readStoredShelfColor(),
    shelfColors: SHELF_COLORS,

    // Per-book verified cover URL and status ('loading' | 'loaded' | 'fallback')
    loadedCoverUrls: {},
    shelfCoverStatus: {},

    // Pull-out & enlarged modal inspection state
    pullingBookId: null,
    selectedBook: null,
    authorImageFailed: false,
    modalCoverUrl: '',
    modalCoverStatus: 'idle', // 'idle' | 'loading' | 'loaded' | 'fallback'
    descriptionStatus: 'idle', // 'idle' | 'loading' | 'loaded' | 'empty'
    descriptionData: { shortText: '', fullText: '', isTruncated: false },
    descriptionExpanded: false,

    showGuideModal: false,
    copiedSample: false,
    sheetSampleJson: SHEET_SCHEMA_SAMPLE,

    async init() {
      this.applyTheme();
      this.applyShelfColor();
      this.setupResizeObserver();
      this.setupCoverObserver();
      this.$watch('activeView', () => this.prioritizeActiveList());
      this.$watch('filters', () => this.prioritizeActiveList(), { deep: true });
      await this.loadBooks();
    },

    applyTheme() {
      if (typeof document === 'undefined') return;
      document.documentElement.classList.toggle('dark', this.theme === 'dark');
    },

    setTheme(nextTheme) {
      this.theme = nextTheme === 'light' ? 'light' : 'dark';
      this.applyTheme();
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, this.theme);
      } catch {
        // Ignore storage quota / privacy mode failures
      }
    },

    applyShelfColor() {
      if (typeof document === 'undefined') return;
      document.documentElement.setAttribute('data-shelf-color', this.shelfColor);
    },

    setShelfColor(colorId) {
      if (!VALID_SHELF_COLOR_IDS.has(colorId)) return;
      this.shelfColor = colorId;
      this.applyShelfColor();
      try {
        window.localStorage.setItem(SHELF_COLOR_STORAGE_KEY, this.shelfColor);
      } catch {
        // Ignore storage quota / privacy mode failures
      }
    },

    setupCoverObserver() {
      if (typeof IntersectionObserver === 'undefined') return;
      coverObserver = new IntersectionObserver(
        (entries) => {
          const visibleIds = [];
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const bookId = entry.target?.dataset?.coverBookId;
            if (bookId) visibleIds.push(bookId);
          }
          if (visibleIds.length > 0) {
            this.prioritizeCoverIds(visibleIds);
          }
        },
        { rootMargin: '320px 0px' }
      );
    },

    observeBookCover(el, bookId) {
      if (!el || !bookId) return;
      el.dataset.coverBookId = bookId;
      if (!coverObserver) {
        this.prioritizeCoverIds([bookId]);
        return;
      }
      if (!el._coverObserved) {
        el._coverObserved = true;
        coverObserver.observe(el);
      }
    },

    setupResizeObserver() {
      let rafId = null;

      const measureWidth = () => {
        const el = this.$refs.bookcaseInner;
        if (!el || el.clientWidth === 0) return;
        const style = window.getComputedStyle(el);
        const padLeft = parseFloat(style.paddingLeft) || 0;
        const padRight = parseFloat(style.paddingRight) || 0;
        const inner = Math.max(260, el.clientWidth - padLeft - padRight);
        if (Math.abs(inner - this.shelfWidth) > 4) {
          this.shelfWidth = inner;
        }
      };

      const scheduleMeasure = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
        }
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          measureWidth();
        });
      };

      this.$nextTick(() => {
        measureWidth();
        if (typeof ResizeObserver !== 'undefined' && this.$refs.bookcaseInner) {
          this.resizeObserver = new ResizeObserver(scheduleMeasure);
          this.resizeObserver.observe(this.$refs.bookcaseInner);
        } else {
          window.addEventListener('resize', scheduleMeasure);
        }
      });
    },

    resetCoverQueue() {
      queuedIds.clear();
      inFlightIds.clear();
      resolvedIds.clear();
      pendingQueue.length = 0;
    },

    enqueueAllCovers(books) {
      this.resetCoverQueue();
      const loadedMap = {};
      const statusMap = {};

      for (const book of books) {
        loadedMap[book.id] = '';
        if (book.coverThumbUrls && book.coverThumbUrls.length > 0) {
          statusMap[book.id] = 'loading';
          pendingQueue.push(book.id);
          queuedIds.add(book.id);
        } else {
          statusMap[book.id] = 'fallback';
          resolvedIds.add(book.id);
        }
      }

      this.loadedCoverUrls = loadedMap;
      this.shelfCoverStatus = statusMap;
      this.pumpCoverQueue();
    },

    prioritizeCoverIds(bookIds) {
      if (!Array.isArray(bookIds) || bookIds.length === 0) return;
      const toPromote = [];

      for (const bookId of bookIds) {
        if (!bookId || resolvedIds.has(bookId) || inFlightIds.has(bookId)) continue;
        if (queuedIds.has(bookId)) {
          toPromote.push(bookId);
        }
      }

      if (toPromote.length === 0) return;

      const promoteSet = new Set(toPromote);
      const remaining = pendingQueue.filter((id) => !promoteSet.has(id));
      pendingQueue.length = 0;
      pendingQueue.push(...toPromote, ...remaining);
      this.pumpCoverQueue();
    },

    prioritizeActiveList() {
      const ids = this.activeBookList.slice(0, 28).map((b) => b.id);
      this.prioritizeCoverIds(ids);
    },

    pumpCoverQueue() {
      while (activeWorkers < MAX_CONCURRENT_COVERS && pendingQueue.length > 0) {
        const bookId = pendingQueue.shift();
        if (!bookId || resolvedIds.has(bookId) || inFlightIds.has(bookId)) {
          queuedIds.delete(bookId);
          continue;
        }

        const book = this.books.find((b) => b.id === bookId);
        if (!book || !book.coverThumbUrls || book.coverThumbUrls.length === 0) {
          queuedIds.delete(bookId);
          resolvedIds.add(bookId);
          this.shelfCoverStatus[bookId] = 'fallback';
          continue;
        }

        queuedIds.delete(bookId);
        inFlightIds.add(bookId);
        activeWorkers += 1;

        probeCandidatesWithRetry(book.coverThumbUrls, 2)
          .then((winningUrl) => {
            inFlightIds.delete(bookId);
            resolvedIds.add(bookId);

            if (winningUrl) {
              this.loadedCoverUrls[bookId] = winningUrl;
              this.shelfCoverStatus[bookId] = 'loaded';
            } else if (!this.loadedCoverUrls[bookId]) {
              this.shelfCoverStatus[bookId] = 'fallback';
            }
          })
          .finally(() => {
            activeWorkers = Math.max(0, activeWorkers - 1);
            this.pumpCoverQueue();
          });
      }
    },

    async loadBooks() {
      this.loading = true;
      this.loadError = '';
      try {
        const [
          booksResponse,
          authorsResponse,
          genresResponse,
          countriesResponse,
          readingLogResponse,
          ratingsResponse
        ] = await Promise.all([
          fetch('./books.json', { cache: 'no-cache' }),
          fetch('./authors.json', { cache: 'no-cache' }).catch(() => null),
          fetch('./genres.json', { cache: 'no-cache' }).catch(() => null),
          fetch('./countries.json', { cache: 'no-cache' }).catch(() => null),
          fetch('./reading-log.json', { cache: 'no-cache' }).catch(() => null),
          fetch('./ratings.json', { cache: 'no-cache' }).catch(() => null)
        ]);
        if (!booksResponse.ok) {
          throw new Error(`HTTP ${booksResponse.status} while loading books.json`);
        }
        const data = await booksResponse.json();
        if (!Array.isArray(data)) {
          throw new Error('books.json must contain a JSON array of book objects.');
        }
        let authorsMap = {};
        if (authorsResponse && authorsResponse.ok) {
          const parsedAuthors = await authorsResponse.json();
          if (parsedAuthors && typeof parsedAuthors === 'object' && !Array.isArray(parsedAuthors)) {
            authorsMap = parsedAuthors;
          }
        }
        let genresMap = {};
        if (genresResponse && genresResponse.ok) {
          const parsedGenres = await genresResponse.json();
          if (parsedGenres && typeof parsedGenres === 'object' && !Array.isArray(parsedGenres)) {
            genresMap = parsedGenres;
          }
        }
        let countriesMap = {};
        if (countriesResponse && countriesResponse.ok) {
          const parsedCountries = await countriesResponse.json();
          if (parsedCountries && typeof parsedCountries === 'object' && !Array.isArray(parsedCountries)) {
            countriesMap = parsedCountries;
          }
        }
        let readingLogMap = {};
        if (readingLogResponse && readingLogResponse.ok) {
          const parsedLog = await readingLogResponse.json();
          if (Array.isArray(parsedLog)) {
            for (const entry of parsedLog) {
              if (!entry || typeof entry !== 'object' || !entry.bookId) continue;
              if (!readingLogMap[entry.bookId]) readingLogMap[entry.bookId] = [];
              readingLogMap[entry.bookId].push(entry);
            }
          } else if (parsedLog && typeof parsedLog === 'object') {
            readingLogMap = parsedLog;
          }
        }
        let ratingsMap = {};
        if (ratingsResponse && ratingsResponse.ok) {
          const parsedRatings = await ratingsResponse.json();
          if (Array.isArray(parsedRatings)) {
            for (const r of parsedRatings) {
              if (!r || typeof r !== 'object' || !r.id) continue;
              ratingsMap[String(r.id).trim().toUpperCase()] = r;
            }
          } else if (parsedRatings && typeof parsedRatings === 'object') {
            for (const [k, v] of Object.entries(parsedRatings)) {
              if (!v || typeof v !== 'object') continue;
              ratingsMap[String(v.id || k).trim().toUpperCase()] = { id: v.id || k, ...v };
            }
          }
        }
        const normalized = data.map((item, idx) =>
          normalizeBook(item, idx, authorsMap, genresMap, countriesMap, readingLogMap, ratingsMap)
        );
        const sorted = sortBooksByAuthorAndTitle(normalized);
        this.books = sorted;
        this.enqueueAllCovers(sorted);
      } catch (err) {
        this.loadError = err instanceof Error ? err.message : 'Unable to load collection data.';
      } finally {
        this.loading = false;
        this.$nextTick(() => {
          const el = this.$refs.bookcaseInner;
          if (el && el.clientWidth > 0) {
            const style = window.getComputedStyle(el);
            const padLeft = parseFloat(style.paddingLeft) || 0;
            const padRight = parseFloat(style.paddingRight) || 0;
            const inner = Math.max(260, el.clientWidth - padLeft - padRight);
            if (Math.abs(inner - this.shelfWidth) > 4) {
              this.shelfWidth = inner;
            }
          }
        });
      }
    },

    get uniqueAuthors() {
      const map = new Map();
      for (const book of this.books) {
        if (!map.has(book.author)) {
          map.set(book.author, book.authorLastName);
        }
      }
      return [...map.entries()]
        .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
        .map(([name]) => name);
    },

    get uniqueGenres() {
      const set = new Set();
      for (const book of this.books) {
        for (const g of book.genres) {
          set.add(g);
        }
      }
      return [...set].sort((a, b) => a.localeCompare(b));
    },

    get uniqueCountries() {
      const map = new Map();
      for (const book of this.books) {
        if (book.authorCountryCode && !map.has(book.authorCountryCode)) {
          map.set(book.authorCountryCode, book.authorCountryName || book.authorCountryCode);
        }
      }
      return [...map.entries()]
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    get uniquePublishers() {
      const set = new Set();
      for (const book of this.books) {
        if (book.publisher) {
          set.add(book.publisher);
        }
      }
      return [...set].sort((a, b) => a.localeCompare(b));
    },

    get activeFilterItems() {
      const items = [];
      if (this.filters.author !== 'all') {
        items.push({ key: 'author', label: 'Author', value: this.filters.author });
      }
      if (this.filters.genre !== 'all') {
        items.push({ key: 'genre', label: 'Genre', value: this.filters.genre });
      }
      if (this.filters.publisher !== 'all') {
        items.push({ key: 'publisher', label: 'Publisher', value: this.filters.publisher });
      }
      if (this.filters.country !== 'all') {
        const match = this.uniqueCountries.find((c) => c.code === this.filters.country);
        items.push({
          key: 'country',
          label: 'Country',
          value: match ? match.name : this.filters.country
        });
      }
      if (this.filters.era !== 'all') {
        const eraLabels = {
          'pre-1950': 'Before 1950',
          '1950-1989': '1950 – 1989',
          '1990-2009': '1990 – 2009',
          '2010-plus': '2010 – Present'
        };
        items.push({
          key: 'era',
          label: 'Published',
          value: eraLabels[this.filters.era] || this.filters.era
        });
      }
      if (this.activeView === 'shelf' && this.filters.readStatus !== 'all') {
        const statusLabels = {
          read: 'Read',
          reading: 'Reading',
          unread: 'Unread'
        };
        items.push({
          key: 'readStatus',
          label: 'Status',
          value: statusLabels[this.filters.readStatus] || this.filters.readStatus
        });
      }
      if (this.filters.minRating !== 'all') {
        const ratingLabels = {
          '5': 'S - Masterpiece',
          '4': 'A - Standout & up',
          '3': 'B - Solid & up'
        };
        items.push({
          key: 'minRating',
          label: 'Min Rating',
          value: ratingLabels[this.filters.minRating] || this.filters.minRating
        });
      }
      if (this.filters.hasAwards) {
        items.push({ key: 'hasAwards', label: 'Awards', value: 'Has Awards' });
      }
      return items;
    },

    get activeFilterCount() {
      return this.activeFilterItems.length;
    },

    get hasActiveFilters() {
      return this.filters.search.trim() !== '' || this.activeFilterCount > 0;
    },

    get filteredBooks() {
      if (!this.hasActiveFilters) return this.books;
      return this.books.filter((book) => matchesFilters(book, this.filters));
    },

    get readingLogBooks() {
      const logFilters = { ...this.filters, readStatus: 'logged' };
      const matchingLogged = this.books.filter((book) => matchesFilters(book, logFilters));
      return sortReadingLogBooks(matchingLogged);
    },

    get activeBookList() {
      return this.activeView === 'log' ? this.readingLogBooks : this.filteredBooks;
    },

    get matchedCount() {
      return this.activeView === 'log' ? this.readingLogBooks.length : this.filteredBooks.length;
    },

    get readCount() {
      return this.books.filter((b) => b.read).length;
    },

    get readingCount() {
      return this.books.filter((b) => b.status === 'READING').length;
    },

    get shelves() {
      return packCoversIntoShelves(this.filteredBooks, this.shelfWidth);
    },

    setView(view) {
      this.activeView = view;
      if (view === 'shelf') {
        this.$nextTick(() => {
          const el = this.$refs.bookcaseInner;
          if (el && el.clientWidth > 0) {
            const style = window.getComputedStyle(el);
            const padLeft = parseFloat(style.paddingLeft) || 0;
            const padRight = parseFloat(style.paddingRight) || 0;
            const inner = Math.max(260, el.clientWidth - padLeft - padRight);
            if (Math.abs(inner - this.shelfWidth) > 4) {
              this.shelfWidth = inner;
            }
          }
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    resetFilters() {
      this.filters = { ...DEFAULT_FILTERS };
    },

    clearFilter(key) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_FILTERS, key)) {
        this.filters[key] = DEFAULT_FILTERS[key];
      }
    },

    setReadQuickFilter(status) {
      this.activeView = 'shelf';
      this.filters.readStatus = this.filters.readStatus === status ? 'all' : status;
      this.$nextTick(() => {
        const bookcase = document.getElementById('bookcase');
        if (bookcase) {
          bookcase.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    },

    filterByAuthor(authorName) {
      this.filters.author = authorName;
      this.closeBook();
    },

    openBook(book) {
      if (!book) return;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.pullingBookId = book.id;
      const delay = prefersReducedMotion ? 0 : 140;

      window.setTimeout(() => {
        this.authorImageFailed = false;
        this.selectedBook = book;
        this.pullingBookId = null;
        this.prepareModalCover(book);
        this.fetchBookDescription(book);
      }, delay);
    },

    async prepareModalCover(book) {
      const token = ++modalProbeToken;
      if (!book) {
        this.modalCoverUrl = '';
        this.modalCoverStatus = 'fallback';
        return;
      }

      const cachedThumb = this.loadedCoverUrls[book.id] || '';
      if (cachedThumb) {
        this.modalCoverUrl = cachedThumb;
        this.modalCoverStatus = 'loaded';
      } else if (book.coverLargeUrls && book.coverLargeUrls.length > 0) {
        this.modalCoverUrl = '';
        this.modalCoverStatus = 'loading';
      } else {
        this.modalCoverUrl = '';
        this.modalCoverStatus = 'fallback';
        return;
      }

      const largeUrl = await probeCandidatesWithRetry(book.coverLargeUrls, 2);
      if (token !== modalProbeToken || !this.selectedBook || this.selectedBook.id !== book.id) {
        return;
      }

      if (largeUrl) {
        this.modalCoverUrl = largeUrl;
        this.modalCoverStatus = 'loaded';
      } else if (!cachedThumb) {
        this.modalCoverUrl = '';
        this.modalCoverStatus = 'fallback';
      }
    },

    async fetchBookDescription(book) {
      this.descriptionExpanded = false;

      if (book.description) {
        this.descriptionData = cleanDescription(book.description);
        this.descriptionStatus = this.descriptionData.shortText ? 'loaded' : 'empty';
        return;
      }

      const cacheKey = book.workKey || book.isbn;
      if (!cacheKey) {
        this.descriptionData = { shortText: '', fullText: '', isTruncated: false };
        this.descriptionStatus = 'empty';
        return;
      }

      if (descriptionCache.has(cacheKey)) {
        const cached = descriptionCache.get(cacheKey);
        this.descriptionData = cached;
        this.descriptionStatus = cached.shortText ? 'loaded' : 'empty';
        return;
      }

      this.descriptionStatus = 'loading';
      this.descriptionData = { shortText: '', fullText: '', isTruncated: false };

      try {
        let rawDescription = '';

        if (book.workKey) {
          const workResponse = await fetch(`https://openlibrary.org${book.workKey}.json`);
          if (workResponse.ok) {
            const workData = await workResponse.json();
            rawDescription = workData?.description || '';
          }
        }

        if (!rawDescription && book.isbn) {
          const bibKey = `ISBN:${book.isbn}`;
          const bookUrl = `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(bibKey)}&format=json&jscmd=details`;
          const response = await fetch(bookUrl);
          if (response.ok) {
            const payload = await response.json();
            const details = payload?.[bibKey]?.details;
            rawDescription = details?.description || '';
            if (!rawDescription && details?.works?.[0]?.key) {
              const workResponse = await fetch(`https://openlibrary.org${details.works[0].key}.json`);
              if (workResponse.ok) {
                const workData = await workResponse.json();
                rawDescription = workData?.description || '';
              }
            }
          }
        }

        const cleaned = cleanDescription(rawDescription);
        descriptionCache.set(cacheKey, cleaned);

        if (this.selectedBook && this.selectedBook.id === book.id) {
          this.descriptionData = cleaned;
          this.descriptionStatus = cleaned.shortText ? 'loaded' : 'empty';
        }
      } catch {
        if (this.selectedBook && this.selectedBook.id === book.id) {
          this.descriptionStatus = 'empty';
        }
      }
    },

    closeBook() {
      modalProbeToken += 1;
      this.selectedBook = null;
      this.pullingBookId = null;
      this.authorImageFailed = false;
      this.modalCoverUrl = '';
      this.modalCoverStatus = 'idle';
      this.descriptionStatus = 'idle';
      this.descriptionExpanded = false;
    },

    stepBook(delta) {
      const list = this.activeBookList.length > 0 ? this.activeBookList : this.books;
      if (!this.selectedBook || list.length === 0) return;
      const currentIdx = list.findIndex((b) => b.id === this.selectedBook.id);
      const startIdx = currentIdx === -1 ? 0 : currentIdx;
      const nextIdx = (startIdx + delta + list.length) % list.length;
      const nextBook = list[nextIdx];
      this.authorImageFailed = false;
      this.selectedBook = nextBook;
      this.prepareModalCover(nextBook);
      this.fetchBookDescription(nextBook);
    },

    pickRandomBook() {
      const pool = this.activeBookList.length > 0 ? this.activeBookList : this.books;
      if (pool.length === 0) return;
      const unreadPool = pool.filter((b) => !b.read && b.status !== 'READING');
      const candidates =
        this.activeView === 'shelf' && unreadPool.length > 0 && this.filters.readStatus === 'all'
          ? unreadPool
          : pool;
      const choice = candidates[Math.floor(Math.random() * candidates.length)];
      this.openBook(choice);
    },

    handleGlobalKeydown(event) {
      if (event.key === 'Escape') {
        if (this.showGuideModal) {
          this.showGuideModal = false;
        } else if (this.selectedBook) {
          this.closeBook();
        }
        return;
      }
      if (this.selectedBook && !this.showGuideModal) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          this.stepBook(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          this.stepBook(-1);
        }
      }
    },

    async copySampleJson() {
      try {
        await navigator.clipboard.writeText(this.sheetSampleJson);
        this.copiedSample = true;
        window.setTimeout(() => {
          this.copiedSample = false;
        }, 2000);
      } catch {
        this.copiedSample = false;
      }
    },

    coverSlotClasses(item) {
      return {
        'is-author-start': !item.sameAuthorPrev && item.sameAuthorNext,
        'is-author-mid': item.sameAuthorPrev && item.sameAuthorNext,
        'is-author-end': item.sameAuthorPrev && !item.sameAuthorNext
      };
    },

    coverBtnClasses(book) {
      return {
        'is-pulling': this.pullingBookId === book.id,
        'is-selected': this.selectedBook && this.selectedBook.id === book.id
      };
    }
  };
}

Alpine.data('bookshelfApp', createBookshelfApp);
Alpine.start();
