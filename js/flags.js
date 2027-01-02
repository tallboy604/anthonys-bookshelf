/**
 * Crisp, zero-dependency inline SVG national flags (3:2 ratio, 24x16 viewBox)
 * keyed by uppercase ISO 3166-1 alpha-2 country code.
 */

const FLAG_BODIES = {
  AF: `
    <rect width="8" height="16" fill="#111111"/>
    <rect x="8" width="8" height="16" fill="#bf0000"/>
    <rect x="16" width="8" height="16" fill="#007a36"/>
    <circle cx="12" cy="8" r="2.2" fill="none" stroke="#f5d061" stroke-width="0.9"/>
  `,
  AR: `
    <rect width="24" height="5.33" fill="#74acdf"/>
    <rect y="5.33" width="24" height="5.34" fill="#ffffff"/>
    <rect y="10.67" width="24" height="5.33" fill="#74acdf"/>
    <circle cx="12" cy="8" r="1.8" fill="#f6b40e"/>
  `,
  AT: `
    <rect width="24" height="5.33" fill="#ed2939"/>
    <rect y="5.33" width="24" height="5.34" fill="#ffffff"/>
    <rect y="10.67" width="24" height="5.33" fill="#ed2939"/>
  `,
  AU: `
    <rect width="24" height="16" fill="#012169"/>
    <path d="M0 0L12 8M12 0L0 8" stroke="#ffffff" stroke-width="1.6"/>
    <path d="M0 0L12 8M12 0L0 8" stroke="#c8102e" stroke-width="0.8"/>
    <path d="M6 0V8M0 4H12" stroke="#ffffff" stroke-width="2.4"/>
    <path d="M6 0V8M0 4H12" stroke="#c8102e" stroke-width="1.3"/>
    <circle cx="6" cy="12" r="1.4" fill="#ffffff"/>
    <circle cx="18" cy="4" r="0.9" fill="#ffffff"/>
    <circle cx="20.5" cy="7.2" r="0.8" fill="#ffffff"/>
    <circle cx="17.5" cy="9.5" r="0.8" fill="#ffffff"/>
    <circle cx="19" cy="12.5" r="0.9" fill="#ffffff"/>
  `,
  CA: `
    <rect width="6" height="16" fill="#d80621"/>
    <rect x="6" width="12" height="16" fill="#ffffff"/>
    <rect x="18" width="6" height="16" fill="#d80621"/>
    <path d="M12 3.2l1 2.2 1.8-.5-.7 2 1.7.6-.8 1.5.5 1-2.5-.2v2.4h-2V9.8l-2.5.2.5-1-.8-1.5 1.7-.6-.7-2 1.8.5z" fill="#d80621"/>
  `,
  CL: `
    <rect width="24" height="8" fill="#ffffff"/>
    <rect y="8" width="24" height="8" fill="#d52b1e"/>
    <rect width="8" height="8" fill="#0039a6"/>
    <polygon points="4,2 4.6,3.6 6.3,3.6 4.9,4.6 5.4,6.2 4,5.2 2.6,6.2 3.1,4.6 1.7,3.6 3.4,3.6" fill="#ffffff"/>
  `,
  CN: `
    <rect width="24" height="16" fill="#de2910"/>
    <polygon points="5,2.4 5.7,4.5 7.9,4.5 6.1,5.8 6.8,7.9 5,6.6 3.2,7.9 3.9,5.8 2.1,4.5 4.3,4.5" fill="#ffde00"/>
    <circle cx="9.6" cy="2.6" r="0.7" fill="#ffde00"/>
    <circle cx="11" cy="4.4" r="0.7" fill="#ffde00"/>
    <circle cx="11" cy="6.6" r="0.7" fill="#ffde00"/>
    <circle cx="9.6" cy="8.3" r="0.7" fill="#ffde00"/>
  `,
  CO: `
    <rect width="24" height="8" fill="#fcd116"/>
    <rect y="8" width="24" height="4" fill="#003893"/>
    <rect y="12" width="24" height="4" fill="#ce1126"/>
  `,
  CU: `
    <rect width="24" height="16" fill="#002a8f"/>
    <rect y="3.2" width="24" height="3.2" fill="#ffffff"/>
    <rect y="9.6" width="24" height="3.2" fill="#ffffff"/>
    <polygon points="0,0 11,8 0,16" fill="#cf142b"/>
    <polygon points="4,5.6 4.6,7.3 6.4,7.3 4.9,8.3 5.5,10 4,9 2.5,10 3.1,8.3 1.6,7.3 3.4,7.3" fill="#ffffff"/>
  `,
  CZ: `
    <rect width="24" height="8" fill="#ffffff"/>
    <rect y="8" width="24" height="8" fill="#d7141a"/>
    <polygon points="0,0 11.5,8 0,16" fill="#11457e"/>
  `,
  DE: `
    <rect width="24" height="5.33" fill="#111111"/>
    <rect y="5.33" width="24" height="5.34" fill="#dd0000"/>
    <rect y="10.67" width="24" height="5.33" fill="#ffce00"/>
  `,
  DZ: `
    <rect width="12" height="16" fill="#006233"/>
    <rect x="12" width="12" height="16" fill="#ffffff"/>
    <circle cx="12" cy="8" r="3.6" fill="#d21034"/>
    <circle cx="13" cy="8" r="2.9" fill="#ffffff"/>
    <polygon points="13.8,6.5 14.3,7.6 15.5,7.6 14.5,8.3 14.9,9.4 13.8,8.7 12.7,9.4 13.1,8.3 12.1,7.6 13.3,7.6" fill="#d21034"/>
  `,
  GB: `
    <rect width="24" height="16" fill="#012169"/>
    <path d="M0 0L24 16M24 0L0 16" stroke="#ffffff" stroke-width="3.2"/>
    <path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.5"/>
    <path d="M12 0V16M0 8H24" stroke="#ffffff" stroke-width="4.6"/>
    <path d="M12 0V16M0 8H24" stroke="#c8102e" stroke-width="2.6"/>
  `,
  GR: `
    <rect width="24" height="16" fill="#0d5eaf"/>
    <rect y="1.78" width="24" height="1.78" fill="#ffffff"/>
    <rect y="5.33" width="24" height="1.78" fill="#ffffff"/>
    <rect y="8.89" width="24" height="1.78" fill="#ffffff"/>
    <rect y="12.44" width="24" height="1.78" fill="#ffffff"/>
    <rect width="9.6" height="8.89" fill="#0d5eaf"/>
    <rect x="3.9" width="1.8" height="8.89" fill="#ffffff"/>
    <rect y="3.55" width="9.6" height="1.8" fill="#ffffff"/>
  `,
  IE: `
    <rect width="8" height="16" fill="#169b62"/>
    <rect x="8" width="8" height="16" fill="#ffffff"/>
    <rect x="16" width="8" height="16" fill="#ff883e"/>
  `,
  IN: `
    <rect width="24" height="5.33" fill="#ff9933"/>
    <rect y="5.33" width="24" height="5.34" fill="#ffffff"/>
    <rect y="10.67" width="24" height="5.33" fill="#138808"/>
    <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" stroke-width="0.7"/>
    <circle cx="12" cy="8" r="0.6" fill="#000080"/>
  `,
  IT: `
    <rect width="8" height="16" fill="#009246"/>
    <rect x="8" width="8" height="16" fill="#ffffff"/>
    <rect x="16" width="8" height="16" fill="#ce2b37"/>
  `,
  JP: `
    <rect width="24" height="16" fill="#ffffff"/>
    <circle cx="12" cy="8" r="4.5" fill="#bc002d"/>
  `,
  PL: `
    <rect width="24" height="8" fill="#ffffff"/>
    <rect y="8" width="24" height="8" fill="#dc143c"/>
  `,
  PT: `
    <rect width="9.6" height="16" fill="#006600"/>
    <rect x="9.6" width="14.4" height="16" fill="#ff0000"/>
    <circle cx="9.6" cy="8" r="2.8" fill="#ffcc00"/>
    <rect x="8.2" y="6.6" width="2.8" height="2.8" rx="0.6" fill="#ffffff" stroke="#b91c1c" stroke-width="0.6"/>
  `,
  RU: `
    <rect width="24" height="5.33" fill="#ffffff"/>
    <rect y="5.33" width="24" height="5.34" fill="#0039a6"/>
    <rect y="10.67" width="24" height="5.33" fill="#d52b1e"/>
  `,
  SE: `
    <rect width="24" height="16" fill="#006aa7"/>
    <rect x="7" width="3" height="16" fill="#fecc00"/>
    <rect y="6.5" width="24" height="3" fill="#fecc00"/>
  `,
  SL: `
    <rect width="24" height="5.33" fill="#1eb53a"/>
    <rect y="5.33" width="24" height="5.34" fill="#ffffff"/>
    <rect y="10.67" width="24" height="5.33" fill="#0072c6"/>
  `,
  TR: `
    <rect width="24" height="16" fill="#e30a17"/>
    <circle cx="9.6" cy="8" r="3.6" fill="#ffffff"/>
    <circle cx="10.7" cy="8" r="2.85" fill="#e30a17"/>
    <polygon points="14.6,6.3 15.1,7.5 16.4,7.5 15.3,8.3 15.7,9.5 14.6,8.8 13.5,9.5 13.9,8.3 12.8,7.5 14.1,7.5" fill="#ffffff"/>
  `,
  TZ: `
    <polygon points="0,0 24,0 0,16" fill="#1eb53a"/>
    <polygon points="24,0 24,16 0,16" fill="#00a3dd"/>
    <path d="M-2 17L26 -1" stroke="#fcd116" stroke-width="5.2"/>
    <path d="M-2 17L26 -1" stroke="#111111" stroke-width="3.6"/>
  `,
  UA: `
    <rect width="24" height="8" fill="#0057b7"/>
    <rect y="8" width="24" height="8" fill="#ffd700"/>
  `,
  US: `
    <rect width="24" height="16" fill="#b22234"/>
    <rect y="1.23" width="24" height="1.23" fill="#ffffff"/>
    <rect y="3.69" width="24" height="1.23" fill="#ffffff"/>
    <rect y="6.15" width="24" height="1.23" fill="#ffffff"/>
    <rect y="8.62" width="24" height="1.23" fill="#ffffff"/>
    <rect y="11.08" width="24" height="1.23" fill="#ffffff"/>
    <rect y="13.54" width="24" height="1.23" fill="#ffffff"/>
    <rect width="10.8" height="8.62" fill="#3c3b6e"/>
    <g fill="#ffffff">
      <circle cx="2" cy="1.8" r="0.55"/><circle cx="4.6" cy="1.8" r="0.55"/><circle cx="7.2" cy="1.8" r="0.55"/><circle cx="9.6" cy="1.8" r="0.55"/>
      <circle cx="3.3" cy="3.5" r="0.55"/><circle cx="5.9" cy="3.5" r="0.55"/><circle cx="8.4" cy="3.5" r="0.55"/>
      <circle cx="2" cy="5.2" r="0.55"/><circle cx="4.6" cy="5.2" r="0.55"/><circle cx="7.2" cy="5.2" r="0.55"/><circle cx="9.6" cy="5.2" r="0.55"/>
      <circle cx="3.3" cy="6.9" r="0.55"/><circle cx="5.9" cy="6.9" r="0.55"/><circle cx="8.4" cy="6.9" r="0.55"/>
    </g>
  `,
  ZA: `
    <rect width="24" height="8" fill="#e03c31"/>
    <rect y="8" width="24" height="8" fill="#001489"/>
    <path d="M0 0L10.5 8L0 16M10.5 8H24" fill="none" stroke="#ffffff" stroke-width="5.6"/>
    <path d="M0 0L10.5 8L0 16M10.5 8H24" fill="none" stroke="#007749" stroke-width="3.6"/>
    <polygon points="0,2.6 7,8 0,13.4" fill="#ffb81c"/>
    <polygon points="0,4 5.2,8 0,12" fill="#111111"/>
  `,
};

/**
 * Returns an inline SVG string for an ISO 3166-1 alpha-2 country code.
 * Falls back to a compact ISO code badge if an unrecognized code is added later.
 * @param {string | null | undefined} countryCode
 * @returns {string}
 */
export function getCountryFlagSvg(countryCode) {
  const code = String(countryCode || '')
    .trim()
    .toUpperCase();
  if (!code) return '';
  const body = FLAG_BODIES[code];
  if (body) {
    return `<svg viewBox="0 0 24 16" aria-hidden="true">${body}</svg>`;
  }
  return `<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#334155"/><text x="12" y="11" text-anchor="middle" fill="#f8fafc" font-size="8" font-weight="700" font-family="sans-serif">${code}</text></svg>`;
}
