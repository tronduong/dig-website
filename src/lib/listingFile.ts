
import { z } from 'astro/zod';

import { team } from '../data/team';
import { filesUrl } from './filesUrl';
import {
  FIGURE_KEYS,
  FIGURE_REGISTRY,
  LISTING_STATUSES,
  LISTING_TYPES,
  isShownStatus,
  type FigureEntry,
  type FigureKey,
  type Listing,
} from './listingTypes';

export { isShownStatus } from './listingTypes';

const text = z.string().trim().min(1);
const isoDate = z.iso.date();
const money = z.number().int().positive();
const CAP_RATE_MIN = 1;
const CAP_RATE_MAX = 20;
const percent = z
  .number()
  .min(CAP_RATE_MIN, `a cap rate is in points (5.5 is 5.50%), at least ${CAP_RATE_MIN}`)
  .max(CAP_RATE_MAX, `a cap rate is in points (5.5 is 5.50%), at most ${CAP_RATE_MAX}`);

const figure = z.union([
  z.enum(FIGURE_KEYS.filter((key) => key !== 'price') as [string, ...string[]]),
  z.strictObject({ label: text, value: text }),
]);

const HEADING = '## ';

export function boldIsBalanced(line: string): boolean {
  if (line.includes('***')) return false;
  const parts = line.split('**');
  return (
    parts.length % 2 === 1 &&
    parts.every((part, i) => i % 2 === 0 || (part.trim().length > 0 && part === part.trim() && !part.startsWith('*') && !part.endsWith('*')))
  );
}

export function highlightRuns(line: string): { text: string; bold: boolean }[] {
  if (!boldIsBalanced(line)) return [{ text: line, bold: false }];
  return line
    .split('**')
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((run) => run.text.length > 0);
}

export const MIN_HERO_HIGHLIGHTS = 3;
export const MAX_HERO_HIGHLIGHTS = 5;

export function splitHighlights(lines: readonly string[]): { heroes: string[]; sections: { heading: string; bullets: string[] }[] } {
  const heroes: string[] = [];
  const sections: { heading: string; bullets: string[] }[] = [];
  for (const line of lines) {
    if (line.startsWith(HEADING)) sections.push({ heading: line.slice(HEADING.length).trim(), bullets: [] });
    else if (sections.length > 0) sections[sections.length - 1].bullets.push(line);
    else heroes.push(line);
  }
  return { heroes, sections };
}

const teamNames = new Set(team.map((member) => member.name));

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const REGISTRY_NAMES = FIGURE_KEYS.flatMap((key) => [plain(key), plain(FIGURE_REGISTRY[key].label)]);

function namesARegistryFigure(label: string): boolean {
  const name = plain(label);
  return name.length > 0 && REGISTRY_NAMES.includes(name);
}

function figureName(entry: string | { label: string }): string {
  return typeof entry === 'string' ? plain(FIGURE_REGISTRY[entry as FigureKey].label) : plain(entry.label);
}

const PHOTO = /^[a-z0-9][a-z0-9._-]*\.(jpe?g|png|webp)$/;
const PDF = /^offering-memorandum-[0-9a-f]{12}\.pdf$/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const listingFileSchema = z
  .strictObject({
    id: z.string().regex(ID, 'lowercase words joined by "-"'),
    status: z.enum(LISTING_STATUSES),
    featured: z.boolean(),
    listed: isoDate,
    title: text.refine((value) => value.split('|').length <= 2 && value.split('|').every((part) => part.trim()), {
      message: 'a title is "Tenant" or "Tenant | Deal line": at most one "|", with words on both sides',
    }),
    location: text,
    address: text,
    type: z.enum(LISTING_TYPES),
    price: money.nullable(),
    pricePerSF: z.number().positive().nullable(),
    capRate: percent.nullable(),
    capRateProForma: percent.nullable(),
    noi: z.number().positive().nullable().optional(),
    gla: z.number().int().positive().nullable(),
    glaApprox: z.boolean(),
    landAreaSf: z.number().int().positive().nullable(),
    landAreaApprox: z.boolean(),
    yearBuilt: z.number().int().min(1800).max(2100).nullable(),
    yearBuiltNote: z.string().trim().min(1).max(40).optional(),
    leaseTerm: z.string(),
    leaseType: z.string().optional(),
    leaseEndDate: isoDate.nullable().optional(),
    renewalOptions: z.string().optional(),
    figures: z
      .array(figure)
      .length(3, 'three figures follow Price')
      .refine((list) => new Set(list.map(figureName)).size === 3, { message: 'each figure once' })
      .refine((list) => list.every((entry) => typeof entry === 'string' || !namesARegistryFigure(entry.label)), {
        message: 'a figure the site knows (Price, Cap Rate, GLA ...) is given by its key, not as a label and value',
      })
      .nullable(),
    highlights: z
      .array(text)
      .refine((lines) => lines.every((line) => !line.startsWith(HEADING) || line.slice(HEADING.length).trim()), {
        message: 'a "## " heading needs words',
      })
      .refine((lines) => lines.every((line, i) => !line.startsWith(HEADING) || (lines[i + 1] && !lines[i + 1].startsWith(HEADING))), {
        message: 'a "## " heading is followed by at least one highlight',
      })
      .refine((lines) => lines.every(boldIsBalanced), { message: 'bold is "**words**": the marks come in pairs' })
      .refine((lines) => lines.every((line) => !line.startsWith(HEADING) || !line.includes('**')), {
        message: 'a "## " heading is drawn as it is: no bold in it',
      })
      .refine(
        (lines) => {
          const heroes = splitHighlights(lines).heroes.length;
          return heroes >= MIN_HERO_HIGHLIGHTS && heroes <= MAX_HERO_HIGHLIGHTS;
        },
        {
          message: `${MIN_HERO_HIGHLIGHTS} to ${MAX_HERO_HIGHLIGHTS} hero highlights: the lines before the first "## " heading`,
        },
      ),
    description: z.string(),
    overview: text.optional(),
    seoTitle: text.optional(),
    agents: z
      .array(text.refine((name) => teamNames.has(name), { message: 'not on the team page (src/data/team.ts)' }))
      .min(1)
      .refine((list) => new Set(list).size === list.length, { message: 'each agent once' }),
    brokerOfRecord: text,
    photos: z
      .array(z.string().regex(PHOTO, 'a photo file name, such as 01.jpg'))
      .min(1)
      .refine((list) => new Set(list).size === list.length, { message: 'each photo once' }),
    pdf: z.strictObject({
      file: z.string().regex(PDF, 'offering-memorandum-<first 12 of sha256>.pdf'),
      date: isoDate,
    }),
    closed: z.strictObject({ date: isoDate, salePrice: money.nullable() }).optional(),
    withdrawn: z.strictObject({ date: isoDate, reason: z.string().trim().min(1).nullable() }).optional(),
  })
  .superRefine((file, ctx) => {
    for (const [i, entry] of (file.figures ?? []).entries()) {
      if (typeof entry !== 'string') continue;
      const value = file[FIGURE_REGISTRY[entry as FigureKey].field as keyof typeof file];
      if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) {
        ctx.addIssue({ code: 'custom', path: ['figures', i], message: `${entry} has no value on this listing, so it would not show` });
      }
    }
    if (file.status === 'Closed' && !file.closed) {
      ctx.addIssue({ code: 'custom', path: ['closed'], message: 'a Closed listing keeps its close date: "closed": { "date", "salePrice" }' });
    }
    if (file.status === 'Withdrawn' && !file.withdrawn) {
      ctx.addIssue({ code: 'custom', path: ['withdrawn'], message: 'a Withdrawn listing keeps its date: "withdrawn": { "date", "reason" }' });
    }
  });

export type ListingFile = z.infer<typeof listingFileSchema>;

export function parseListingFile(fileName: string, raw: unknown): ListingFile {
  const result = listingFileSchema.safeParse(raw);
  const problems = result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.') || '(file)'}: ${issue.message}`);
  if (result.success && fileName !== `${result.data.id}.json`) problems.push(`id: the file is named for its id, ${result.data.id}.json`);
  if (problems.length > 0 || !result.success) {
    throw new Error(`Listing file ${fileName} is not valid:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
}

export function listingFromFile(file: ListingFile, base?: string): Listing {
  const url = (key: string) => filesUrl(`listings/${file.id}/${key}`, base);
  const images = file.photos.map((name) => url(`photos/${name}`));
  return {
    id: file.id,
    title: file.title,
    status: file.status,
    featured: file.featured,
    listed: file.listed,
    location: file.location,
    address: file.address,
    type: file.type,
    price: file.price,
    pricePerSF: file.pricePerSF,
    capRate: file.capRate,
    capRateProForma: file.capRateProForma,
    gla: file.gla,
    glaApprox: file.glaApprox,
    landAreaSf: file.landAreaSf,
    landAreaApprox: file.landAreaApprox,
    yearBuilt: file.yearBuilt,
    yearBuiltNote: file.yearBuiltNote ?? null,
    leaseType: file.leaseType ?? '',
    leaseTerm: file.leaseTerm,
    leaseEndDate: file.leaseEndDate ?? null,
    renewalOptions: file.renewalOptions ?? '',
    headlineFigures: file.figures === null ? null : (['price', ...file.figures] as FigureEntry[]),
    highlights: file.highlights,
    description: file.description,
    overview: file.overview,
    seoTitle: file.seoTitle,
    agentNames: file.agents,
    brokerOfRecord: file.brokerOfRecord,
    image: images[0],
    images,
    pdfUrl: url(`om/${file.pdf.file}`),
  };
}

export function shownListingsFrom(files: Iterable<readonly [string, unknown]>, base?: string): Listing[] {
  return [...files]
    .map(([fileName, raw]) => listingFromFile(parseListingFile(fileName, raw), base))
    .filter((listing) => isShownStatus(listing.status))
    .sort(compareShown);
}

export function compareShown(a: Listing, b: Listing): number {
  const escrow = Number(a.status === 'In Escrow') - Number(b.status === 'In Escrow');
  if (escrow !== 0) return escrow;
  if (a.listed !== b.listed) return a.listed < b.listed ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
