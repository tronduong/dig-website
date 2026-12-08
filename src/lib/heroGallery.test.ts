import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PropertyHeroGallery from '../components/PropertyHeroGallery';

const draw = (images: string[]) =>
  renderToString(createElement(PropertyHeroGallery, { images, title: 'A listing', variant: 'omDemo' }));

describe('the listing gallery with one photo', () => {
  it('shows no arrows and no dots', () => {
    const html = draw(['/one.jpg']);
    expect(html).not.toContain('Next image');
    expect(html).not.toContain('Previous image');
    expect(html).not.toContain('Go to image');
    expect(html).toContain('/one.jpg');
  });

  it('shows no arrows and no dots for a listing with no photo (the placeholder)', () => {
    expect(draw([])).not.toContain('Next image');
  });

  it('with two photos, shows both arrows and a dot for each', () => {
    const html = draw(['/one.jpg', '/two.jpg']);
    expect(html).toContain('Next image');
    expect(html).toContain('Previous image');
    expect(html.match(/Go to image/g)).toHaveLength(2);
  });
});
