import type { PropertyListingCardModel } from '../lib/propertyListingCardModel';

export interface PropertyListingCardViewProps {
  listing: PropertyListingCardModel;
  eager?: boolean;
  priority?: boolean;
}

export default function PropertyListingCardView({ listing, eager = false, priority = false }: PropertyListingCardViewProps) {
  return (
    <a href={listing.detailHref} className="property-listing-card group" title={listing.title}>
      <div className="property-listing-card-image-frame">
        <img
          src={listing.image}
          alt={listing.title}
          className="property-listing-card-image"
          referrerPolicy="no-referrer"
          loading={eager || priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
        {listing.inEscrow && <span className="dig-escrow-tag">In Escrow</span>}
      </div>
      <div className="property-listing-card-body">
        <span className="property-listing-card-location">{listing.location}</span>
        <h3 className="property-listing-card-title">{listing.title}</h3>
        {(listing.price || listing.capRate) && (
          <div className="property-listing-card-metrics">
            {listing.price && <span className="property-listing-card-price">{listing.price}</span>}
            {listing.capRate && <span className="property-listing-card-cap">{listing.capRate} CAP</span>}
          </div>
        )}
      </div>
    </a>
  );
}
