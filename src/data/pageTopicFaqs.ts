export type PageFAQItem = { q: string; a: string };

const PAGE_FAQ_PREVIEW_COUNT = 2;
export const previewFaqs = (items: PageFAQItem[]): PageFAQItem[] =>
  items.slice(0, PAGE_FAQ_PREVIEW_COUNT);

export const servicesIndexFaqs: PageFAQItem[] = [
  {
    q: 'Do all services include Marcus & Millichap platform support?',
    a: 'Where platform distribution strengthens buyer reach, we coordinate it, while keeping DIG seniors accountable on underwriting and execution.',
  },
  {
    q: 'Where should institutional sellers start?',
    a: 'Request a confidential BOV and share your governance constraints (board approvals, internal IRR hurdles). We will tailor process design to those requirements.',
  },
  {
    q: 'How do engagement economics differ between single-tenant, multi-tenant, and advisory mandates?',
    a: 'Scope drives effort: data room depth, tour cadence, and buyer count vary by product. We align fees to assignment complexity and success milestones so economics match the work required.',
  },
  {
    q: 'What property types do you sell?',
    a: 'We focus on retail and industrial investment sales, including single-tenant net lease, multi-tenant centers, and industrial income properties, alongside 1031 exchange and advisory work where it supports the assignment.',
  },
  {
    q: 'Can you help with 1031 exchange requirements?',
    a: 'Yes, we assist exchangers in identifying replacement properties that meet strict IRS timeframes and criteria, with compressed underwriting where the clock demands it.',
  },
];

const retailInvestmentSalesFaqs: PageFAQItem[] = [
  {
    q: 'What kills multi-tenant deals in diligence most often?',
    a: 'Unresolved CAM histories, environmental surprises, and weak rent-roll documentation. We front-load those files before the story goes wide.',
  },
  {
    q: 'What should owners prepare before listing?',
    a: 'T-12, rent roll with lease abstracts, CAM reconciliations, capex log, and any default or deferment correspondence. Buyers will ask regardless.',
  },
  {
    q: 'How do you handle partial vacancies or shadow anchors?',
    a: 'We separate stabilized cash flow from credible lease-up paths, then match the thesis to buyers who pay for that risk, not buyers seeking passive yield only.',
  },
  {
    q: 'When should a seller commission Phase II environmental work before listing?',
    a: 'When Phase I triggers are material and likely to surface in every buyer’s report anyway. We line up timing so findings support pricing instead of freezing the process mid-flight.',
  },
];

const stnlSalesFaqs: PageFAQItem[] = [
  {
    q: 'How do franchisee versus corporate guarantees affect value?',
    a: 'Guarantee strength shifts the credit stack and can move pricing materially. We document the structure clearly so buyers do not re-trade on ambiguity.',
  },
  {
    q: 'What diligence surprises most often hit single-tenant deals?',
    a: 'Title exceptions, environmental Phase I flags, and lender-required reserves. We line up responses before buyers commission their own reports.',
  },
  {
    q: 'Can you coordinate sale-leaseback or build-to-suit structures?',
    a: 'When the assignment requires it, we work with tax and real estate counsel to keep structure aligned with investor underwriting and timeline.',
  },
];

const shoppingCenterFaqs: PageFAQItem[] = [
  {
    q: 'How do you pick the “ right story ” for a shopping center?',
    a: 'We inventory leasing upside, expense leakage, credit durability, and capital needs—then choose the narrative a credible buyer universe will actually pay for.',
  },
  {
    q: 'What if vacancy is the thesis?',
    a: 'We underwrite achievable rents and leasing timeline separately from in-place cash flow so buyers can price risk and upside without blended confusion.',
  },
  {
    q: 'How do stabilized centers trade differently from value-add?',
    a: 'Stabilized assets compete on durability and scarcity; value-add trades on credible business plans. Buyer pools and cap ranges diverge accordingly.',
  },
  {
    q: 'What marketing materials matter most for centers?',
    a: 'Rent roll clarity, tenant sales context where available, CAM history, and a capital plan narrative—plus merchandising maps buyers can diligence quickly.',
  },
  {
    q: 'How do you run competing offers without damaging tenant relationships?',
    a: 'We control messaging and site access, coordinate landlord communications, and sequence tours so operations stay stable while competition intensifies.',
  },
  {
    q: 'When should owners engage leasing brokers alongside the sale?',
    a: 'When leasing momentum supports the underwriting path—or when pre-sale leasing can de-risk rollover. We align broker workstreams with the sale calendar.',
  },
  {
    q: 'How do you treat shadow-anchor risk versus true co-tenancy clauses?',
    a: 'We document traffic drivers and contractual remedies separately—buyers pay for enforceable co-tenancy protections differently than for informal traffic symbiosis.',
  },
  {
    q: 'What is the right data package for a value-add center versus a stabilized trophy?',
    a: 'Value-add needs leasing pipeline, capex schedule, and achievable rent evidence; trophies need durability metrics, rollover ladder, and scarcity framing. We right-size the room so buyers do not over-index the wrong risks.',
  },
];

const exchange1031Faqs: PageFAQItem[] = [
  {
    q: 'What are the 45- and 180-day deadlines?',
    a: 'Both clocks start the day your relinquished property closes, and they run at the same time. You identify replacement property in writing by day 45. You close by day 180.',
  },
  {
    q: 'Is 180 days always 180 days?',
    a: 'No. It is the earlier of 180 days or your tax return due date for the year of the sale. A fourth-quarter sale can run short unless you extend your return, which is a conversation to have with your CPA before you list.',
  },
  {
    q: 'Can the deadlines be extended?',
    a: 'Only through IRS disaster relief. When the IRS issues a relief notice for a federally declared disaster, Rev. Proc. 2018-58 can postpone both deadlines for affected exchanges. There is no extension for a weekend, a holiday, or a deal that dies on day 44.',
  },
  {
    q: 'What counts as like-kind?',
    a: 'Almost any U.S. real property held for investment or business use. You can sell an apartment building and buy net lease retail, or sell a shopping center and buy industrial. The categories do not have to match.',
  },
  {
    q: 'Do I have to reinvest everything, or just the gain?',
    a: 'To defer the full tax you replace the entire net sales price and the debt you paid off, not just the gain. Debt can be replaced with new financing, outside cash, or both. What you keep is boot, and boot is taxable.',
  },
  {
    q: 'Is the 1031 exchange going away?',
    a: 'No. Section 1031 remains intact for real property held for investment or business use. The One Big Beautiful Bill Act, signed in July 2025, left it unchanged.',
  },
  {
    q: 'Can DIG advise me on the tax side?',
    a: 'No. We are brokers. We source, underwrite, and negotiate replacement property and coordinate with the qualified intermediary, CPA, and counsel you choose. The tax positions belong to your advisors.',
  },
];

const industrialFaqs: PageFAQItem[] = [
  {
    q: 'What actually moves the cap rate on an industrial net lease?',
    a: 'Tenant credit, remaining term, rent relative to market, and how easily the building re-tenants if the lease ends. We model each the way industrial buyers bid rather than pricing off a headline comp.',
  },
  {
    q: 'How do you underwrite an industrial tenant with no credit rating?',
    a: 'Most industrial tenants are private operators, so ratings rarely exist. We work from financials where the tenant will share them, operating history at that location, position in their industry, and what relocating would actually cost them.',
  },
  {
    q: 'What diligence surprises most often hit industrial deals?',
    a: 'Environmental findings tied to prior use, roof and structural condition, dock equipment nobody has serviced in years, and power service that does not match what the tenant needs. We pull those files before buyers commission their own reports.',
  },
  {
    q: 'What should an industrial owner prepare before listing?',
    a: 'Lease with all amendments, tenant estoppel, site plan, building specifications, environmental history, and roof and HVAC service records. Buyers request all of it regardless of how clean the file looks.',
  },
  {
    q: 'Can you run a sale-leaseback on a building we occupy?',
    a: 'Yes, and it is one of the more common industrial assignments we see. The lease we write with you becomes the asset a buyer prices, so we set term, rent, escalations, and options before going to market rather than after.',
  },
];

const serviceFaqMap: Record<string, PageFAQItem[]> = {
  'retail-investment-sales': retailInvestmentSalesFaqs,
  'stnl-sales': stnlSalesFaqs,
  'shopping-center-dispositions': shoppingCenterFaqs,
  '1031-exchange-buyer-services': exchange1031Faqs,
  'industrial-investment-sales': industrialFaqs,
};

export function getServiceDetailFaqs(canonicalSlug: string): PageFAQItem[] {
  return serviceFaqMap[canonicalSlug] ?? [];
}

export const valuationPageFaqs: PageFAQItem[] = [
  {
    q: 'What is included in a broker opinion of value?',
    a: 'Buyer-demand context, comparable evidence, lease and recovery underwriting, and a clear range tied to how institutional capital will model the file.',
  },
  {
    q: 'How fast will I hear back after submitting this intake?',
    a: 'We begin reviewing every request as soon as it arrives. After a thorough assessment of the asset and your objectives, a senior advisor contacts you directly.',
  },
  {
    q: 'Is the BOV confidential?',
    a: 'Yes. Treat submissions and outputs as confidential advisory materials, not offers to sell or solicit where prohibited.',
  },
  {
    q: 'What files shorten your turnaround the most?',
    a: 'Rent roll, T-12, major leases, recent environmental reports, and any lender correspondence. Missing pieces slow underwriting more than long narratives.',
  },
  {
    q: 'Will this form bind me to list with DIG?',
    a: 'No. The intake supports analysis and conversation. Any engagement letter for brokerage is separate and explicit.',
  },
  {
    q: 'Can you BOV a property that is already under contract with another broker?',
    a: 'We need clarity on any exclusive agreement and who controls the data room. If conflicts exist, we explain options before spending your time or ours.',
  },
];

export const contactPageFaqs: PageFAQItem[] = [
  {
    q: 'Do you work outside Southern California?',
    a: 'Yes. We work nationally. Our buyer relationships and the Marcus & Millichap broker network give every assignment national reach.',
  },
  {
    q: 'Do you work with institutional buyers?',
    a: 'We represent and work with both private high-net-worth investors and institutional entities depending on the asset profile and seller objectives.',
  },
  {
    q: 'How do I start a conversation about my property?',
    a: 'Request a broker opinion of value or use our contact form and a senior advisor will follow up for a confidential strategy conversation.',
  },
];
