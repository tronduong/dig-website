// Draft Recent Sales records. Facts come only from DIG's older site
// (duonginvestmentgroup.com/recent-closings and its two sale pages) and Ron's
// December 2026 recommendation files. Sale prices are left out on purpose:
// the older site and the firm announcements report different prices, so Ron
// needs to confirm the right figure before any price is shown.
export interface RecentSale {
  name: string;
  address: string;
  location: string;
  type: string;
  photo: string;
}

export const RECENT_SALES: RecentSale[] = [
  {
    name: 'Warner Avenue Shopping Strip',
    address: '1417 W. Warner Avenue',
    location: 'Santa Ana, CA',
    type: '7-Eleven Anchored Multi-Tenant Retail',
    photo: '/images/recent-sales/santa-ana-warner-avenue.jpg',
  },
  {
    name: '2515 E Coast Highway',
    address: '2515 E Coast Highway',
    location: 'Corona del Mar, CA',
    type: 'Multi-Tenant Retail',
    photo: '/images/recent-sales/corona-del-mar-coast-highway.jpg',
  },
];
