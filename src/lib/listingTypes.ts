
export const LISTING_STATUSES = ['Available', 'In Escrow', 'Closed', 'Withdrawn'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export function isShownStatus(status: ListingStatus): boolean {
  return status === 'Available' || status === 'In Escrow';
}

export const LISTING_TYPES = ['Single-Tenant', 'Multi-Tenant', 'Industrial'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];


export type StatFormatType = 'currency-whole' | 'currency-cents' | 'percent' | 'area-sf' | 'area-acres' | 'year';

interface StatFormatSpec {
  decimals: number;
  grouping: boolean;
  prefix: string;
  suffix: string;
  approx: boolean;
}

const STAT_FORMAT_SPECS: Record<StatFormatType, StatFormatSpec> = {
  'currency-whole': { decimals: 0, grouping: true, prefix: '$', suffix: '', approx: false },
  'currency-cents': { decimals: 2, grouping: true, prefix: '$', suffix: '', approx: false },
  percent: { decimals: 2, grouping: false, prefix: '', suffix: '%', approx: false },
  'area-sf': { decimals: 0, grouping: true, prefix: '', suffix: ' SF', approx: true },
  'area-acres': { decimals: 2, grouping: true, prefix: '', suffix: ' AC', approx: true },
  year: { decimals: 0, grouping: false, prefix: '', suffix: '', approx: false },
};

export const STAT_FORMATS = {
  price: 'currency-whole',
  pricePerSF: 'currency-cents',
  capRate: 'percent',
  capRateProForma: 'percent',
  gla: 'area-sf',
  landAreaSf: 'area-sf',
  landAreaAcres: 'area-acres',
  yearBuilt: 'year',
} as const satisfies Record<string, StatFormatType>;

export const SQUARE_FEET_PER_ACRE = 43560;

export function sfToAcres(squareFeet: number | null | undefined): number | null {
  if (typeof squareFeet !== 'number' || !Number.isFinite(squareFeet)) return null;
  return squareFeet / SQUARE_FEET_PER_ACRE;
}

export function formatStat(value: number | null | undefined, type: StatFormatType, options: { approx?: boolean } = {}): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  const spec = STAT_FORMAT_SPECS[type];
  const magnitude = Math.abs(value);
  const body = new Intl.NumberFormat('en-US', {
    useGrouping: spec.grouping,
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  }).format(magnitude);
  const rounded = Number(magnitude.toFixed(spec.decimals));
  const sign = value < 0 && rounded !== 0 ? '-' : '';
  const approx = options.approx === true && spec.approx ? '±' : '';
  return `${sign}${approx}${spec.prefix}${body}${spec.suffix}`;
}


export const FIGURE_REGISTRY = {
  price: { label: 'Price', field: 'price', render: 'currency-whole' },
  capRate: { label: 'Cap Rate', field: 'capRate', render: 'percent' },
  pricePerSF: { label: 'Price per SF', field: 'pricePerSF', render: 'currency-cents' },
  capRateProForma: { label: 'Cap Rate (Pro Forma)', field: 'capRateProForma', render: 'percent' },
  gla: { label: 'GLA', field: 'gla', approxField: 'glaApprox', render: 'area-sf' },
  landAreaSf: { label: 'Land Area', field: 'landAreaSf', approxField: 'landAreaApprox', render: 'area-sf', acres: true },
  yearBuilt: { label: 'Year Built', field: 'yearBuilt', render: 'year' },
  leaseTerm: { label: 'Lease Remaining', field: 'leaseTerm', render: 'as-written' },
} as const satisfies Record<
  string,
  { label: string; field: keyof Listing; approxField?: keyof Listing; render: StatFormatType | 'as-written'; acres?: boolean }
>;

export type FigureKey = keyof typeof FIGURE_REGISTRY;
export const FIGURE_KEYS = Object.keys(FIGURE_REGISTRY) as FigureKey[];

export interface CustomFigure {
  label: string;
  value: string;
}

export type FigureEntry = FigureKey | CustomFigure;

export const DEFAULT_FIGURES_BY_TYPE: Record<ListingType, readonly FigureKey[]> = {
  'Single-Tenant': ['price', 'capRate', 'leaseTerm', 'gla'],
  'Multi-Tenant': ['price', 'capRate', 'pricePerSF', 'gla'],
  Industrial: ['price', 'capRate', 'leaseTerm', 'gla'],
};

export function defaultFigures(listing: Partial<Pick<Listing, 'type' | 'capRateProForma'>>): readonly FigureKey[] {
  const figures = (listing.type && DEFAULT_FIGURES_BY_TYPE[listing.type]) ?? [];
  if (typeof listing.capRateProForma !== 'number') return figures;
  return figures.map((key) => (key === 'gla' ? 'capRateProForma' : key));
}

export interface FigureCell {
  label: string;
  head: string;
  sub?: string;
  custom?: true;
}

export function isLongPrice(cell: FigureCell): boolean {
  return !cell.custom && cell.label === FIGURE_REGISTRY.price.label && cell.head.length >= 11;
}

export function headlineCells(listing: Pick<Listing, 'type' | 'headlineFigures'> & Partial<Listing>): FigureCell[] {
  const entries: readonly FigureEntry[] = listing.headlineFigures ?? defaultFigures(listing);
  return entries.flatMap((entry): FigureCell[] => {
    if (typeof entry === 'object') {
      const label = entry.label.trim();
      const head = entry.value.trim();
      return label && head ? [{ label, head, custom: true }] : [];
    }
    const spec: (typeof FIGURE_REGISTRY)[FigureKey] | undefined = FIGURE_REGISTRY[entry];
    if (!spec) return [];
    const value = listing[spec.field];
    if (spec.render === 'as-written') {
      const head = typeof value === 'string' ? value.trim() : '';
      return head ? [{ label: spec.label, head }] : [];
    }
    const number = typeof value === 'number' ? value : null;
    const approx = 'approxField' in spec && listing[spec.approxField] === true;
    const head = formatStat(number, spec.render, { approx });
    if (!head) return [];
    if (entry === 'yearBuilt' && listing.yearBuiltNote) return [{ label: spec.label, head: `${head} (${shortYearBuiltNote(listing.yearBuiltNote)})` }];
    if ('acres' in spec && spec.acres) {
      const sub = formatStat(sfToAcres(number), 'area-acres', { approx });
      return sub ? [{ label: spec.label, head, sub }] : [{ label: spec.label, head }];
    }
    return [{ label: spec.label, head }];
  });
}


export interface Listing {
  id: string;
  title: string;
  status: ListingStatus;
  featured: boolean;
  listed: string;
  location: string;
  address: string;
  type: ListingType;
  price: number | null;
  pricePerSF: number | null;
  capRate: number | null;
  capRateProForma: number | null;
  gla: number | null;
  glaApprox: boolean;
  landAreaSf: number | null;
  landAreaApprox: boolean;
  yearBuilt: number | null;
  yearBuiltNote: string | null;
  leaseType: string;
  leaseTerm: string;
  leaseEndDate: string | null;
  renewalOptions: string;
  headlineFigures: FigureEntry[] | null;
  highlights: string[];
  description: string;
  overview?: string;
  seoTitle?: string;
  agentNames: string[];
  brokerOfRecord: string;
  image: string;
  images: string[];
  pdfUrl: string;
}

export function shortYearBuiltNote(note: string): string {
  return note.trim().replace(/^(renovated|renovation|renov|reno|ren)\.?(?=\s|$)/i, 'Ren');
}
