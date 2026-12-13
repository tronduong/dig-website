import { DIG_STATS } from './digStats';

export interface TeamMember {
  name: string;
  role: string;
  image: string;
  photoWide?: string;
  photoSquare?: string;
  bio: string[];
  /** Search description for the profile page. Used instead of the first bio paragraph when set. */
  metaDescription?: string;
  phone?: string;
  phoneNote?: string;
  email?: string;
  license?: string;
  education?: string;
  specialties: string[];
  affiliations?: string[];
  history?: string[];
  achievements?: string[];
  accomplishments?: {
    label: string;
    value: string;
  }[];
  experience?: string[];
  stats?: {
    label: string;
    value: string;
  }[];
}

export const OFFICE_ADDRESS = ['19800 MacArthur Boulevard, Suite 150', 'Irvine, CA'];

export const team: TeamMember[] = [
  {
    name: "Ron Duong",
    metaDescription:
      "Ron Duong leads the Duong Investment Group at Marcus & Millichap in Irvine, CA, with over twenty years in retail and industrial investment sales.",
    role: "Senior Managing Director Investments\nSenior Director, National Retail Group",
    image: "/images/team/ron-duong.webp",
    photoWide: "/images/team/crops/ron-duong-4x3.webp",
    photoSquare: "/images/team/crops/ron-duong-square.webp",
    bio: [
      `Ron Duong leads the Duong Investment Group and ranks among the most active retail investment brokers in the country. Over a twenty-year career, he has personally listed and closed over $${DIG_STATS.careerVolumeBillions} billion in retail investment transactions, ranging from straightforward single-tenant net lease deals to multi-tenant centers with environmental, deferred maintenance, or tenant complications that other teams couldn't navigate.`,
      "Ron has been a top-ranked agent in Marcus & Millichap's Orange County office since 2008 and is a multiple-time recipient of the firm's Chairman's Club Award.",
      "His clients range from high-net-worth family offices and active developers to large institutions and endowments seeking to grow or preserve asset value. Ron is regularly quoted on retail investment trends in GlobeSt, CoStar, Bisnow, and Real Estate Weekly. Before commercial real estate, he was a portfolio accountant at The Capital Group Companies, working with university endowments and pension plans with $1 to $5 billion in assets.",
      "Ron holds a BA in Finance from California State University, Fullerton, with additional studies in real estate development from the University of Southern California. He is an active member of the International Council of Shopping Centers (ICSC).",
    ],
    phone: "(949) 350-5431",
    phoneNote: "Call / Text",
    email: "ron.duong@marcusmillichap.com",
    license: "CA 01438643",
    education: "California State University Fullerton - Business Administration, Finance",
    specialties: [
      "Anchored Neighborhood Shopping Centers",
      "Unanchored Shopping Strips",
      "Single Tenant NNN Leased Investments"
    ],
    affiliations: [
      "Member, International Council of Shopping Centers (Since 2004)",
      "Member, California State University Fullerton – Advisory Board for Real Estate",
    ],
    history: [
      "Vice President Investments (2013)",
      "Senior Director – National Retail Group (2015)",
      "Senior Vice President Investments (2017)"
    ],
    achievements: [
      "Sales Recognition Award 2008–2018, 2020–2025",
      "Top 10 Orange County Agent",
      "#1 Retail Agent in the Orange County Office",
      "National Achievement Award 2015–2017, 2020–2023, 2025",
      "Chairman’s Club Award 2016, 2017, 2021, 2022"
    ]
  },
  {
    name: "Craig Elster",
    metaDescription:
      "Craig Elster partners with Ron on retail and industrial investment sales nationwide and co-leads the team's single-tenant net lease practice.",
    role: "Senior Director Investments",
    image: "/images/team/craig-elster.webp",
    photoWide: "/images/team/crops/craig-elster-4x3.webp",
    photoSquare: "/images/team/crops/craig-elster-square.webp",
    bio: [
      "Craig Elster partners with Ron on retail and industrial investment sales nationwide. He brings a buyer's lens to every listing, drawing on direct relationships with private investors, family offices, and institutional capital sources to match the right asset with the right buyer profile.",
      "Craig works closely with sellers on pricing strategy, marketing positioning, and offer evaluation, and he has earned a reputation for finding paths through complex transactions where other brokers stall. He co-leads the team's national single-tenant net lease practice with Ron, where his combination of sharp underwriting and steady execution has produced record pricing on assets across the country.",
    ],
    phone: "(949) 514-5762",
    phoneNote: "Call / Text",
    email: "craig.elster@marcusmillichap.com",
    license: "CA 01958307",
    education: "California State University Fullerton - BA Business Administration, Finance",
    specialties: [
      "Single Tenant NNN Leased Investments",
      "Shopping Strips & Shopping Centers"
    ],
    affiliations: [
      "Net Leased Properties Group",
      "Member, International Council of Shopping Centers (Since 2014)"
    ],
    accomplishments: [
      { label: "Starbucks (Garden Grove, CA)", value: "3.58% Cap Rate" },
      { label: "Popeyes (Anaheim, CA)", value: "3.75% Cap Rate" },
      { label: "Wendy's (Dothan, AL)", value: "3.79% Cap Rate" },
      { label: "Wendy's (Greer, SC)", value: "5% Cap Rate" },
      { label: "Walgreens (Avon, CO)", value: "5% Cap Rate" },
      { label: "L&W Supply (Glendale, AZ)", value: "5.56% Cap Rate" }
    ],
    history: [
      "Promoted to Senior Associate (2019)",
      "Promoted to Vice President Investments (2022)",
      "Promoted to Senior Director Investments (2025)"
    ]
  },
  {
    name: "David Moon",
    metaDescription:
      "David Moon is an Associate with the Duong Investment Group, working with Ron Duong on retail investment sales in Southern California.",
    role: "Associate",
    image: "/images/team/david-moon.webp",
    photoWide: "/images/team/crops/david-moon-4x3.webp",
    photoSquare: "/images/team/crops/david-moon-square.webp",
    bio: [
      "David Moon is an Associate on the Duong Investment Group, working alongside Ron Duong on the acquisition and disposition of retail investment properties throughout Orange County and Southern California. A competitive, hard-working mindset and a genuine interest in building real relationships drew David to retail investment sales, and he's building his foundation in the business through market research, comparable sales analysis, and buyer and seller outreach.",
      "Originally born in Raleigh, North Carolina, David has called Orange County home since early childhood. He also played collegiate basketball at UC Santa Cruz, which shaped the competitive drive and discipline he brings to the job. David's goal is to grow into a top retail investment sales broker in the Orange County market.",
    ],
    phone: "(949) 419-3294",
    email: "david.moon@marcusmillichap.com",
    license: "CA 02442365",
    education: "University of California, Santa Cruz - Business Management Economics, Minor in Technology Information Management",
    specialties: [],
  },
  {
    name: "Mie Takenaka",
    metaDescription:
      "Mie Takenaka leads transaction management and marketing for the Duong Investment Group, from listing launch through escrow closing.",
    role: "Transaction Coordinator",
    image: "/images/team/mie-takenaka.webp",
    photoWide: "/images/team/crops/mie-takenaka-4x3.webp",
    photoSquare: "/images/team/crops/mie-takenaka-square.webp",
    bio: [
      "Mie Takenaka leads the team's transaction management and marketing operations. From the day a listing goes live to the day escrow closes, she keeps the deal moving: coordinating due diligence, managing escrow timelines, tracking deliverables across buyers, sellers, attorneys, and lenders, and making sure nothing falls through the cracks.",
      "She brings twenty-four years of operational experience from leading multi-billion-dollar construction and engineering firms, which translates directly to running multiple active escrows simultaneously without dropping a detail. Mie also directs the team's marketing efforts, working with M&M's graphic design and digital marketing platforms to give every listing the visibility it deserves.",
    ],
    phone: "(949) 419-3216",
    email: "mie.takenaka@marcusmillichap.com",
    license: "CA 02117460",
    education: "Business Administration, Emphasis in Marketing",
    specialties: [
      "Anchored Neighborhood Shopping Centers",
      "Unanchored Shopping Strips",
      "Net Leased Investments"
    ]
  }
];
