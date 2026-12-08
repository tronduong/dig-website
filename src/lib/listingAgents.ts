import { team as defaultTeam, type TeamMember } from '../data/team';
import type { Listing } from './listingTypes';

export interface AgentCard {
  name: string;
  role: string;
  image: string;
  phone: string;
  email: string;
  license?: string;
}

const TEAM_PHONE = '(949) 350-5431';

export function listingAgentCards(listing: Pick<Listing, 'agentNames'>, team: TeamMember[] = defaultTeam): AgentCard[] {
  const names = listing.agentNames?.length ? listing.agentNames : ['Ron Duong'];
  return names.flatMap((name) => {
    const member = team.find((candidate) => candidate.name === name);
    if (!member) return [];
    return [{
      name: member.name,
      role: member.role.split('\n')[0],
      image: member.photoSquare ?? member.image,
      phone: member.phone ?? TEAM_PHONE,
      email: member.email ?? `${member.name.toLowerCase().replace(/\s+/g, '.')}@marcusmillichap.com`,
      license: member.license,
    }];
  });
}
