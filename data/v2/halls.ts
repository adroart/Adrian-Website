/**
 * The first hall (spaces.md section 6). Adrian chooses up to twelve works and
 * their order (creation list C04). Until he does, the hall hangs the five hero
 * pieces and seven more Universal Language works, in catalogue order.
 */
export interface Hall {
  id: string;
  name: string;
  workIds: string[];
  /** False until Adrian has chosen the works (C04). */
  chosenByAdrian: boolean;
}

export const FIRST_HALL: Hall = {
  id: 'first',
  name: 'The Hall',
  workIds: ['UL-102', 'LC-100', 'MAN-004', 'SIG-107', 'UL-100', 'UL-101', 'UL-103', 'UL-104', 'UL-105', 'UL-106', 'UL-107', 'UL-108'],
  chosenByAdrian: false,
};
