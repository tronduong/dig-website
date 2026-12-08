import { describe, expect, it } from 'vitest';

import { staticListings } from '../data/listings';
import { team } from '../data/team';
import { listingAgentCards } from './listingAgents';
import type { Listing } from './listingTypes';

const listing = (fields: Partial<Listing>) => ({ agentNames: [], ...fields }) as Listing;

describe('the agents on a listing', () => {
  it('shows each agent in the order the listing names them, with their own details', () => {
    const cards = listingAgentCards(listing({ agentNames: ['Craig Elster', 'Ron Duong'] }));
    expect(cards.map((c) => c.name)).toEqual(['Craig Elster', 'Ron Duong']);
    expect(cards[0]).toMatchObject({
      phone: '(949) 514-5762',
      email: 'craig.elster@marcusmillichap.com',
      license: 'CA 01958307',
      image: '/images/team/crops/craig-elster-square.webp',
    });
    expect(cards[1]).toMatchObject({ phone: '(949) 350-5431', license: 'CA 01438643' });
  });

  it('a listing that names no agents shows Ron', () => {
    expect(listingAgentCards(listing({})).map((c) => c.name)).toEqual(['Ron Duong']);
  });

  it('every agent named on a listing file is on the team page', () => {
    const known = new Set(team.map((member) => member.name));
    for (const file of staticListings) {
      expect(file.agentNames?.length, file.id).toBeGreaterThan(0);
      for (const name of file.agentNames ?? []) expect(known.has(name), `${file.id}: ${name}`).toBe(true);
    }
  });
});

describe('the matched headshot crops', () => {
  it('every team member has a 4:3 and a square crop, and both files exist', async () => {
    const fs = await import('node:fs');
    for (const member of team) {
      expect(member.photoWide, member.name).toMatch(/^\/images\/team\/crops\/.+-4x3\.webp$/);
      expect(member.photoSquare, member.name).toMatch(/^\/images\/team\/crops\/.+-square\.webp$/);
      for (const file of [member.photoWide, member.photoSquare]) expect(fs.existsSync(`public${file}`), file).toBe(true);
    }
  });
});
