import { statesPlusText, statesText } from './digStats';
import { LayoutGrid, Target, Warehouse, Zap, LucideIcon } from 'lucide-react';

export interface Service {
  id: string;
  audience: string;
  title: string;
  slug: string;
  icon: LucideIcon;
  desc: string;
  hook?: string;
  heroImage: string;
  longDesc: string;
  introHeading?: string;
  introText?: string;
  heroLede?: string;
  deepDive?: {
    heading: string;
    photo: string;
    focalPosition?: string;
    mobilePhotoFit?: 'cover' | 'zoom';
  };
  sections?: {
    numberLabel?: string;
    heading: string;
    body: string;
    bullets?: string[];
    closingText?: string;
  }[];
  features: string[];
  featuresSectionTitle?: string;
  stats?: { label: string; value: string }[];
  homeCarousel?: {
    eyebrow: string;
    headline: string;
    body: string;
    features: string[];
    ctaLabel: string;
  };
}

const MT_LONG = `The hardest part of selling a multi-tenant property is not finding a buyer—it is defending a price. Cap rates compress and decompress, tenant mixes shift, and recent comps do not always exist for the asset in front of you. Our team focuses on building the price from defensible fundamentals: in-place income underwritten line by line the way an institutional buyer will, pro forma upside framed separately from stabilized cash flow, and cap rate context at the submarket and corridor level—not a county average.

Every multi-tenant transaction has inflection points where the deal almost dies: a tenant in default, a CAM dispute, an environmental flag, a roof issue at the eleventh hour, assumption financing friction, or a 1031 buyer running out of clock. We have worked through these scenarios many times and know which issues are deal-killers versus negotiating points that can be solved with the right buyer and the right documentation.

We organize the data room and diligence narrative before the listing goes live so buyers pay closer to list when the story is clean—and so re-trades are less likely because the listing broker anticipated what a buyer will find. That is the standard we hold ourselves to: the signed deal and the closing table should look like the same transaction.

Our practice is national in scope: we run buyer processes that reach qualified capital inside and outside the local market, coordinated with the Marcus & Millichap platform where it strengthens distribution—while keeping senior DIG leadership on the assignment from pricing through close.`;

const STNL_LONG = `Net lease pricing is more than a cap rate against in-place rent. The buyer who pays the most is often the buyer who sees the asset most clearly—and that is a function of how the broker frames tenant credit, lease structure, and site context. We weight investment-grade versus franchisee structures, guarantee stacks, escalations, recovery mechanics, and option positions so the narrative matches how capital actually underwrites.

Net lease buyers are everywhere; the challenge is reaching the right buyers at the right time. We combine institutional marketing channels available through our franchise affiliation with the buyer relationships we have built over years of repeat execution—including active exchange buyers and private capital—so listings are not dependent on a single narrow list.

Where timing matters—especially for exchange-driven demand—we focus early on alignment between seller objectives and buyer pools that can move with certainty. The goal is not noise; it is the smallest set of credible buyers most likely to clear diligence and close.

From underwriting through PSA and escrow, we keep the file organized and the answers ready so the transaction momentum stays with the seller.`;

const INDUSTRIAL_LONG = `Industrial net lease pricing starts with the tenant and the lease. We underwrite both before the asset reaches the market: tenant credit researched rather than assumed, lease structure read clause by clause, rent measured against the submarket, and residual risk accounted for up front.

The same underwriting applies on the buy side. Private capital, family offices, and 1031 exchange buyers get acquisition targets identified and underwritten against their return thresholds, on-market and off-market, with the same rigor we bring to every DIG assignment.`;

const EX1031_LONG = `Every exchange runs on the same two dates. After hundreds of them, we work backward from those dates and move at the speed they require.`;

export const services: Service[] = [
  {
    id: 'multi-tenant-investment-sales',
    audience: 'FOR MULTI-TENANT OWNERS & BUYERS',
    title: 'Multi-Tenant Investment Sales',
    slug: 'retail-investment-sales',
    icon: LayoutGrid,
    desc: 'We handle dispositions and acquisitions for multi-tenant retail and industrial assets: strip centers, power centers, mixed-use properties. Every assignment gets the same senior-level analysis from an experienced team, from the first walkthrough through closing.',
    hook: 'Strip centers, power centers, and mixed-use retail: the multi-tenant side of the market.',
    heroImage: 'images/services/retail-investment-sales.webp',
    longDesc: MT_LONG,
    introHeading: '20+ Years of Multi-Tenant Investment Experience',
    heroLede:
      'We handle dispositions and acquisitions for multi-tenant retail and industrial assets: strip centers, power centers, mixed-use properties.',
    deepDive: {
      heading: '20+ Years of Multi-Tenant Investment Experience',
      photo: '/images/services/stat-band/multi-tenant-deep-dive.webp',
      mobilePhotoFit: 'zoom',
    },
    sections: [
      {
        numberLabel: '01',
        heading: 'The Expertise Behind Hundreds of Closings',
        body: 'No two multi-tenant properties are the same. Neither is our approach.',
        bullets: [
          'Every asset gets its own deep analysis. Tenant mix, lease structure, market position, and upside potential, weighed together.',
          'In-place income, defended line by line. Every NOI assumption, expense reimbursement, and recovery calculation underwritten like an institutional buyer.',
          "Pro forma upside, assessed independently. We separate what's stabilized from what's projected, so both sides work from the same numbers.",
          'Submarket-level cap rate intelligence. The real range within the specific blocks your asset competes in, not a countywide average.',
          'On-the-ground site visits. We walk every property and drive the trade area, noting traffic patterns, competing centers, and tenant draw.',
        ],
      },
      {
        numberLabel: '02',
        heading: "We've Closed the Deals Other Brokers Couldn't",
        body: "Over 20 years in this market means we've encountered nearly every obstacle a multi-tenant deal can throw.",
        bullets: [
          'Problematic tenants. Late rent, holdovers, percentage rent disputes, unauthorized subleases, co-tenancy violations.',
          'Environmental flags. Phase I and Phase II findings, dry cleaner or service station use, vapor intrusion concerns.',
          "Property and asset management complexity. CAM reconciliations that don't tie out, deferred maintenance, deferred capital, owner-paid utilities.",
          "Structural deal complications. Loan assumptions, ground lease subordinations, multi-parcel splits, easement disputes, ROFRs. We've seen it all.",
        ],
      },
      {
        numberLabel: '03',
        heading: 'Representation on the Buy Side',
        body: 'Sourcing the right multi-tenant asset takes the same rigor as pricing one correctly.',
        bullets: [
          'We work with private investors, family offices, and institutional buyers. To identify and underwrite acquisition opportunities, on-market and off-market, matching return targets and risk tolerance.',
          'Off-market and pre-market access. Our seller-side relationships surface opportunities before they hit the open market.',
          'Buy-side underwriting support. Institutional-grade analysis covering in-place income, pro forma upside, and submarket cap rate context, applied to acquisitions.',
          "1031 exchange coordination. Fast sourcing and underwriting so identification and closing deadlines don't dictate a worse deal.",
        ],
      },
      {
        numberLabel: '04',
        heading: 'What This Means for Your Deal',
        body: 'What that experience actually gets you:',
        bullets: [
          'A track record that backs it up. 2.7M SF of multi-tenant centers sold, across strip, power, mixed-use, and grocery-anchored.',
          'Prepared from the start. We anticipate buyer questions, organize critical documentation, and address potential issues early, creating a smoother process and protecting the value of your property.',
          "A closing price that matches your listing price. The standard senior representation should be held to, and the one we hold ourselves to.",
        ],
      },
    ],
    featuresSectionTitle: 'WHAT YOU GET',
    features: [
      'Buyer-Ready Underwriting',
      'National + Local Buyer Reach',
      'Unique Strategic Marketing Plan',
      'Property-Specific Value Identified',
    ],
    stats: [
      { label: 'Multi-Tenant Sales Volume', value: '$600M' },
      { label: 'of Multi-Tenant Retail Sold', value: '2.7M SF' },
    ],
    homeCarousel: {
      eyebrow: 'Multi-Tenant Retail Investment Sales',
      headline: '20+ Years, $600M Multi-Tenant Assets Sold.',
      body:
        'Strip centers, power centers, mixed-use, grocery-anchored. No two properties are the same, so no two strategies are either.',
      features: [
        'National + Local Buyer Reach',
        'Unique Strategic Marketing Plan',
        'Property-Specific Value Identified',
      ],
      ctaLabel: 'See how we work',
    },
  },
  {
    id: 'stnl-sales',
    audience: 'FOR SINGLE-TENANT OWNERS & BUYERS',
    title: 'Single-Tenant / Net Lease',
    slug: 'stnl-sales',
    icon: Target,
    desc: `NNN and net lease transactions across ${statesPlusText}. We know what each buyer in our pool will pay, and why: we work with them every week.`,
    hook: 'Single-tenant retail and net lease sales nationwide: NNN retail, QSR, credit-tenant, and owner-user assets.',
    heroImage: 'images/services/stnl-sales.webp',
    longDesc: STNL_LONG,
    introHeading: 'The reach of Marcus & Millichap.\nThe execution of a top tier team.',
    heroLede:
      `NNN and net lease transactions across ${statesPlusText}, backed by a deep, active buyer pool and national reach.`,
    deepDive: {
      heading: 'Over Two Decades of Buyer Relationships in Net Lease',
      photo: '/images/services/stat-band/stnl-deep-dive.webp',
      focalPosition: 'center center',
    },
    sections: [
      {
        numberLabel: '01',
        heading: 'Expert Underwriting on Every Deal',
        body: 'Net lease pricing is more than a cap rate against in-place rent.',
        bullets: [
          'Investment-grade versus franchisee, parent guarantee versus subsidiary. Experience that spans QSR to pharmacy to auto service, and everything between.',
          'Lease structure, dollar by dollar. Escalations, absolute NNN structuring, percentage rent. Every clause modeled against buyer IRR before it ever reaches the market.',
          'Submarket and site-specific factors. Ingress/egress, signage, traffic counts, daytime population. The difference between two comparable assets commanding different prices.',
          'Off-market reach, built on relationships. Owners call us before they decide to sell, which is where a quiet listing starts.',
        ],
      },
      {
        numberLabel: '02',
        heading: 'Access to One of the Largest Buyer Pools in the Country',
        body: "Net lease buyers are everywhere. The challenge is reaching the right ones at the right time.",
        bullets: [
          'Buyer access that never goes stale. 1,670+ M&M agents refreshing the pool nationally, paired with our own extensive buyer relationships.',
          "Marketing reach no boutique can match. Backed by M&M's national platform, and a marketing plan built specifically for each property, not a copy-paste template.",
          'A 20+ year internal buyer database. Active 1031 buyers, family offices, syndicators, and net lease funds, with notes on what each one will pay.',
          "We know our buyers, not just their names. Years of transaction history tell us who follows through and who doesn't.",
        ],
      },
      {
        numberLabel: '03',
        heading: 'Backed by the Platform of a National Leader and Decades of Buyer Relationships',
        body:
          'Over 60% of M&M transactions involve a 1031 exchange, the single biggest source of demand for net lease assets.',
        bullets: [
          "Active 1031 buyers in the market now. The clock doesn't wait. We source active, vetted buyers, ready to move.",
          "Pre-1031 buyers, identified through technology. Our own buyer database, combined with M&M's data analytics, flags probable exchange buyers before they enter the market.",
          'National pipeline visibility. A property in Texas might fit a buyer in California. We have line of sight into that match.',
          'Underwriting that moves at exchange speed. Full diligence completed inside the 45- and 180-day windows, so the deadline never forces a shortcut.',
          'Escrow built to protect your exchange. Qualified intermediary coordination from day one, so a technical misstep never costs you the deferral.',
        ],
      },
      {
        numberLabel: '04',
        heading: 'Deep Tenant-Specific Knowledge, Applied to Every Deal',
        body: "Buyers don't price tenants by category. They price them by name, by guarantee, by trajectory.",
        bullets: [
          'Tenant credit, properly priced. Weighted by guarantee structure and financial trajectory, not just category.',
          "Every kind of net lease deal. QSR to auto, sale-leaseback to ground lease, we've closed across nearly all of them.",
          'A portfolio that spans every category. Coffee and breakfast, auto service, pharmacy and medical, big box and junior anchor, restaurant and casual dining, specialty retail and service.',
        ],
      },
      {
        numberLabel: '05',
        heading: 'Representation on the Buy Side',
        body: 'The discipline that prices a listing right also finds the right acquisition.',
        bullets: [
          'Buyers get direct representation too. We identify and underwrite net lease acquisitions for private investors, family offices, and institutional buyers.',
          "The same underwriting rigor, applied to what you're buying. Tenant credit, lease structure, and site-specific factors, evaluated for acquisition, not just disposition.",
          "Negotiation and offer strategy. Actively negotiating price and terms on a buyer's behalf, not just identifying and underwriting the deal.",
          "Off-market sourcing specifically for buyers. Proactively searching off-market inventory to fill a buyer's specific acquisition criteria.",
        ],
      },
    ],
    featuresSectionTitle: 'WHAT YOU GET',
    features: [
      'Every Tenant Category, QSR to Auto Service',
      'National 1031 Buyer Reach',
      'Credit-Level Underwriting',
      'Tailored Marketing Plan',
    ],
    stats: [
      { label: 'Single-Tenant Assets Sold', value: '1.1M SF' },
      { label: 'Single-Tenant Sales Volume', value: '$500M' },
    ],
    homeCarousel: {
      eyebrow: 'Single-Tenant Net Lease',
      headline: 'Every tenant is different. So is our approach.',
      body:
        'Franchisee, corporate guarantee, or owner-user. We dig into the tenant, lease, and the location together to find where the value peaks.',
      features: [
        'National + Local 1031 Buyer Reach',
        'Credit-Level Underwriting',
        'Tailored Marketing Plan',
      ],
      ctaLabel: 'See how we work',
    },
  },
  {
    id: 'industrial-investment-sales',
    audience: 'FOR INDUSTRIAL OWNERS & BUYERS',
    title: 'Industrial Investment Sales',
    slug: 'industrial-investment-sales',
    icon: Warehouse,
    desc: 'Warehouse, distribution, manufacturing, and flex assets, on both the sell side and the buy side. Senior brokers underwrite the tenant and the lease themselves, then stay with the assignment through closing.',
    hook: 'Warehouse, distribution, manufacturing, and flex space across the industrial market.',
    heroImage: 'images/services/industrial-investment-sales.webp',
    longDesc: INDUSTRIAL_LONG,
    heroLede:
      'Warehouse, distribution, manufacturing, and flex assets, on both the sell side and the buy side. Senior brokers underwrite the tenant and the lease themselves, then stay with the assignment through closing.',
    deepDive: {
      heading: 'National Reach, Built on 20+ Years of Buyer Relationships',
      photo: '/images/services/stat-band/industrial-deep-dive.webp',
      focalPosition: 'center center',
    },
    sections: [
      {
        numberLabel: '01',
        heading: 'Credit and Lease Structure, Underwritten Independently',
        body: 'Industrial net lease pricing starts with the tenant and the lease. We underwrite both before the asset reaches the market.',
        bullets: [
          'Tenant credit, researched rather than assumed. Public filings, private credit indicators, parent guaranty structure, and the operating health of the specific location.',
          'Lease structure, read in full. Rent escalations, renewal options, landlord obligations, assignment rights, and every clause that shifts cost back to ownership.',
          'Rent measured against the market. In-place rent tested against comparable industrial rents in the submarket, because above-market rent prices differently than durable rent.',
          'Residual risk. Re-tenanting cost, downtime, and the depth of replacement demand in that specific market.',
          'Guaranty strength, verified. We trace the obligation to the entity actually bound by the lease, then underwrite what its financials support.',
        ],
      },
      {
        numberLabel: '02',
        heading: 'Acquisitions and Buy-Side Support',
        body: 'Sourcing industrial correctly takes the same underwriting we apply on the sell side.',
        bullets: [
          'Private capital, family offices, and 1031 buyers. Acquisition targets identified and underwritten against stated return thresholds and risk tolerance, on-market and off-market.',
          'Off-market access through seller relationships. Our sell-side work surfaces industrial product before it reaches the open market.',
          'Underwriting applied before you commit. The same credit and lease analysis we run for sellers, run for you during the acquisition window.',
          "1031 exchange facilitation. Identification and closing deadlines drive bad decisions. We source and underwrite fast enough that they don't.",
        ],
      },
      {
        numberLabel: '03',
        heading: 'What This Means at Closing',
        body: 'What the underwriting actually gets you:',
        bullets: [
          'A price the lease can support. Value built on the tenant and the lease behind it, not a cap rate borrowed from the nearest comparable sale.',
          "Fewer re-trades. Most escrow price cuts happen when a broker misses what a buyer's inspection finds.",
          'Cleaner due diligence. Buyers move faster and pay closer to asking when the lease abstract and property records are ready before they ask.',
          "The same senior team, start to finish. Every assignment gets the brokers who underwrote it, with Marcus & Millichap's national buyer network behind the marketing.",
        ],
      },
    ],
    featuresSectionTitle: 'WHAT YOU GET',
    features: [
      'Tenant Credit Verified Directly',
      'Full Lease Structure Review',
      'Buy-Side Underwriting Support',
      '1031 Exchange Coordination',
    ],
    stats: [
      { label: 'With Industrial Closings', value: '20 States' },
      { label: 'Industrial Assets Sold', value: '8.4M SF' },
    ],
    homeCarousel: {
      eyebrow: 'Industrial Investment Sales',
      headline: 'Underwritten at lease level. Marketed at national scale.',
      body:
        'Warehouse, distribution, manufacturing, and flex. The price comes from what the tenant and the lease actually support, set by the broker who answers for it at closing.',
      features: [
        'Asset-Specific Marketing Strategy',
        'Full Lease Structure Review',
        '1031 Exchange Coordination',
      ],
      ctaLabel: 'See how we work',
    },
  },
  {
    id: '1031-exchange-buyer-services',
    audience: 'FOR 1031 EXCHANGE BUYERS',
    title: '1031 Exchange Services',
    slug: '1031-exchange-buyer-services',
    icon: Zap,
    desc: "The 45- and 180-day clocks don't care about your search criteria. We move on a compressed timeline, with on- and off-market deal flow to keep your exchange on schedule.",
    hook: 'Replacement property against the 45- and 180-day clock, sourced on- and off-market.',
    heroImage: 'images/services/1031-exchange-buyer-services.webp',
    longDesc: EX1031_LONG,
    heroLede:
      'Exchange Buyer Representation in Retail and Industrial.',
    deepDive: {
      heading: 'A Proven Process for Every Exchange',
      photo: '/images/services/1031-exchange-buyer-services.webp',
    },
    sections: [
      {
        numberLabel: '01',
        heading: 'A Process Built Around the Deadline',
        body: 'Every exchange runs on the same two dates. After hundreds of them, we work backward from those dates and move at the speed they require.',
        bullets: [
          'Pre-exchange consultation. We define criteria, run preliminary underwriting, and start scanning inventory before your sale closes.',
          'Live inventory, on and off market. We keep a current list of what is actually available and tradeable right now, not what was.',
          'Underwriting on exchange time. Tenant credit, lease abstracts, rent comps, and expense analysis, sequenced to your clock rather than ours.',
          'Negotiation that neutralizes the clock. Sellers price exchange urgency into their terms. We negotiate PSAs that protect your timing without giving up price.',
          'A coordinated close. We work in step with your QI, counsel, and lender, backed by the bench that comes with M&M.',
        ],
      },
      {
        numberLabel: '02',
        heading: 'Replacement Property Access Through Marcus & Millichap',
        body: 'The hardest part of an exchange is finding the right replacement property. The platform widens what you can see.',
        bullets: [
          'One of the largest active retail inventories in the country. M&M is the top retail investment sales firm by transaction count, which puts thousands of active listings in view.',
          'Off-market and pre-market opportunities. 1,670+ M&M agents work their own pipelines, and that deal flow reaches exchange buyers before listings go public.',
          `National geographic reach. Exchange buyers are rarely limited to one market. We have placed investors into properties across ${statesPlusText}.`,
        ],
      },
      {
        numberLabel: '03',
        heading: 'The Right Relationships, Lined Up Before You Need Them',
        body: 'An exchange runs on more than the broker. Timing depends on the whole group around the deal moving together.',
        bullets: [
          'Advisors on call. Qualified intermediaries, tax counsel, real estate attorneys, and title officers we have worked alongside for years.',
          'We talk to this market every day. Private investors, institutional developers, and brokers nationwide. That daily contact is why our property list stays deep and current.',
          'Financing and capital sources. Lenders we work with regularly, plus Marcus & Millichap Capital, for replacement property financing.',
        ],
      },
      {
        numberLabel: '04',
        heading: 'Simple Swaps and Complex Structures Alike',
        body: 'Most exchanges follow the standard path. Some do not. We have run both.',
        bullets: [
          'A wide variety of exchanges. Twenty years of exchange work covering the straightforward ones and the ones that need untangling first.',
          'Multiple properties, multiple closings. One sale into several replacements, or several sales into one. The coordination load goes up, and we carry it.',
          'Partnership and ownership structures. TIC interests, partnership splits, and related-party situations, where the ownership question comes before the property question.',
        ],
      },
    ],
    featuresSectionTitle: 'WHAT YOU GET',
    features: [
      'Pre-Market Inventory Access',
      '45-Day Identification Strategy',
      'Specialist Network at the Ready',
      'A Senior Advisor Through Closing',
    ],
    stats: [
      { label: 'of Exchanges Completed', value: 'Hundreds' },
      { label: 'With Exchanges Closed', value: statesText },
    ],
    homeCarousel: {
      eyebrow: '1031 Exchange Services',
      headline: "The clock doesn't wait. Neither do we.",
      body:
        "On- and off-market deal flow, so you're not stuck with stale listings, backed by a specialist network of QI, tax counsel, and lender, in place from day one.",
      features: [
        'Pre-Market Inventory Access',
        '45-Day Identification Strategy',
        'Specialist Network at the Ready',
      ],
      ctaLabel: 'See how we work',
    },
  },
];
