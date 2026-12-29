// Recent Sales records. Facts come from DIG's escrow timeline (close years), the
// offering memorandums and proposals in each deal folder, and Ron's December 2026
// decisions. Cards show city and state only, with no street address for new
// entries. Sale prices are left out on purpose.
// Each sentence uses only facts a file states. Order: retail centers, then net
// lease, then industrial, newest close first within each group.
export interface RecentSale {
  name: string;
  address?: string;
  location: string;
  type: string;
  sentence: string;
  photo: string;
}

export const RECENT_SALES: RecentSale[] = [
  {
    name: 'Warner Avenue Shopping Strip',
    address: '1417 W. Warner Avenue',
    location: 'Santa Ana, CA',
    type: '7-Eleven Anchored Multi-Tenant Retail',
    sentence: 'DIG closed this 7-Eleven anchored shopping center in Santa Ana, CA in 2026.',
    photo: '/images/recent-sales/santa-ana-warner-avenue.jpg',
  },
  {
    name: 'Standard Avenue Shopping Strip',
    location: 'Santa Ana, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this shopping strip in Santa Ana, CA in 2026.',
    photo: '/images/recent-sales/santa-ana-standard-avenue.jpg',
  },
  {
    name: '2515 E Coast Highway',
    address: '2515 E Coast Highway',
    location: 'Corona del Mar, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this multi-tenant retail property in Corona del Mar, CA in 2026.',
    photo: '/images/recent-sales/corona-del-mar-coast-highway.jpg',
  },
  {
    name: 'Riverside Drive Shopping Strip',
    location: 'Chino, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this shopping strip in Chino, CA in 2026.',
    photo: '/images/recent-sales/chino-riverside-drive.jpg',
  },
  {
    name: 'Santa Fe Crossroads',
    location: 'Vista, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this multi-tenant shopping center in Vista, CA in 2026.',
    photo: '/images/recent-sales/vista-santa-fe-crossroads.jpg',
  },
  {
    name: 'Harbor Square Center',
    location: 'Santa Ana, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this multi-tenant retail center in Santa Ana, CA in 2026.',
    photo: '/images/recent-sales/santa-ana-harbor-square.jpg',
  },
  {
    name: 'First Street Plaza',
    location: 'Santa Ana, CA',
    type: 'Multi-Tenant Retail',
    sentence: 'DIG closed this multi-tenant retail center in Santa Ana, CA in 2026.',
    photo: '/images/recent-sales/santa-ana-first-street-plaza.jpg',
  },
  {
    name: 'Warner-Euclid Plaza',
    location: 'Fountain Valley, CA',
    type: 'Stater Bros. Anchored Multi-Tenant Retail',
    sentence: 'DIG closed this Stater Bros. anchored shopping center in Fountain Valley, CA in 2025.',
    photo: '/images/recent-sales/fountain-valley-warner-euclid-plaza.jpg',
  },
  {
    name: 'Atlantic & Slauson Shopping Center',
    location: 'Maywood, CA',
    type: 'Denny\'s Anchored Multi-Tenant Retail',
    sentence: 'DIG closed this Denny\'s anchored shopping center in Maywood, CA in 2025.',
    photo: '/images/recent-sales/maywood-atlantic-slauson.jpg',
  },
  {
    name: 'Shoeteria',
    location: 'La Puente, CA',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Shoeteria net lease property in La Puente, CA in 2026.',
    photo: '/images/recent-sales/la-puente-shoeteria.jpg',
  },
  {
    name: 'Starbucks',
    location: 'Kalamazoo, MI',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Starbucks net lease property in Kalamazoo, MI in 2026.',
    photo: '/images/recent-sales/kalamazoo-starbucks.jpg',
  },
  {
    name: 'Bank OZK',
    location: 'McDonough, GA',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Bank OZK net lease property in McDonough, GA in 2026.',
    photo: '/images/recent-sales/mcdonough-bank-ozk.jpg',
  },
  {
    name: 'Chick-fil-A',
    location: 'Houston, TX',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Chick-fil-A net lease property in Houston, TX in 2026.',
    photo: '/images/recent-sales/houston-chick-fil-a.jpg',
  },
  {
    name: 'Solar Roast Coffee',
    location: 'Pueblo, CO',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Solar Roast Coffee net lease property in Pueblo, CO in 2026.',
    photo: '/images/recent-sales/pueblo-solar-roast-coffee.jpg',
  },
  {
    name: 'Tractor Supply Co.',
    location: 'Stanton, TX',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Tractor Supply net lease property in Stanton, TX in 2026.',
    photo: '/images/recent-sales/stanton-tractor-supply.jpg',
  },
  {
    name: 'Applebee\'s',
    location: 'Clovis, CA',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Applebee\'s net lease property in Clovis, CA in 2025.',
    photo: '/images/recent-sales/clovis-applebees.jpg',
  },
  {
    name: 'Chipotle',
    location: 'McDonough, GA',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Chipotle net lease property in McDonough, GA in 2025.',
    photo: '/images/recent-sales/mcdonough-chipotle.jpg',
  },
  {
    name: 'Wendy\'s',
    location: 'Jonesboro, AR',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Wendy\'s net lease property in Jonesboro, AR in 2025.',
    photo: '/images/recent-sales/jonesboro-wendys.jpg',
  },
  {
    name: 'Outback Steakhouse',
    location: 'Lawton, OK',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Outback Steakhouse net lease property in Lawton, OK in 2025.',
    photo: '/images/recent-sales/lawton-outback-steakhouse.jpg',
  },
  {
    name: 'Taco Bell',
    location: 'Sevierville, TN',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Taco Bell net lease property in Sevierville, TN in 2025.',
    photo: '/images/recent-sales/sevierville-taco-bell.jpg',
  },
  {
    name: 'Caliber Collision',
    location: 'Jeffersontown, KY',
    type: 'Single-Tenant Property',
    sentence: 'DIG closed this Caliber Collision single-tenant property in Jeffersontown, KY in 2024.',
    photo: '/images/recent-sales/jeffersontown-caliber-collision.jpg',
  },
  {
    name: 'Dollar General',
    location: 'Middleburg, FL',
    type: 'Single-Tenant Retail',
    sentence: 'DIG closed this Dollar General single-tenant retail property in Middleburg, FL in 2024.',
    photo: '/images/recent-sales/middleburg-dollar-general.jpg',
  },
  {
    name: 'Taco Bell',
    location: 'Macomb, IL',
    type: 'Single-Tenant Net Lease',
    sentence: 'DIG closed this Taco Bell net lease property in Macomb, IL in 2024.',
    photo: '/images/recent-sales/macomb-taco-bell.jpg',
  },
  {
    name: 'Insurance Auto Auctions',
    location: 'Ashland, VA',
    type: 'Industrial Outdoor Storage',
    sentence: 'DIG closed this Insurance Auto Auctions industrial outdoor storage site in Ashland, VA in 2026.',
    photo: '/images/recent-sales/ashland-insurance-auto-auctions.jpg',
  },
  {
    name: 'Infiltrator Water Technologies',
    location: 'Winchester, KY',
    type: 'Industrial',
    sentence: 'DIG closed this Infiltrator Water Technologies industrial property in Winchester, KY in 2024.',
    photo: '/images/recent-sales/winchester-infiltrator-water-technologies.jpg',
  },
];
