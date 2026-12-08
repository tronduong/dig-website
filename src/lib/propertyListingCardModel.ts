import { STAT_FORMATS, formatStat, type Listing } from './listingTypes';
import { displayListingTitle } from './listingTitle';

export interface PropertyListingCardModel {
  detailHref: string;
  title: string;
  image: string;
  location: string;
  price: string;
  capRate: string;
  inEscrow: boolean;
}

export function propertyListingCardFromProperty(property: Listing): PropertyListingCardModel {
  return {
    detailHref: `/properties/${property.id}`,
    title: displayListingTitle(property.title),
    image: property.image,
    location: property.location,
    price: formatStat(property.price, STAT_FORMATS.price),
    capRate: formatStat(property.capRate, STAT_FORMATS.capRate),
    inEscrow: property.status === 'In Escrow',
  };
}
