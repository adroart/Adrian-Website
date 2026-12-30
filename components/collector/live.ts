/**
 * The shapes the wired journey threads through the demo surfaces.
 *
 * Every screen in components/collector/ renders demo content when no `live`
 * object is passed — that keeps CollectorShell's demo mode (Adrian's review
 * vehicle) byte-for-byte what it was. When `wired.tsx` passes one of these,
 * the same screens render real registry data instead.
 *
 * Types only. No fetching here — all network access stays in api.ts, and all
 * orchestration stays in wired.tsx.
 */

import type { PublicPlateIdentity } from '../../utils/publicRegistry';
import type {
  CertificateContent,
  CollectorDreamState,
  CollectorGardenState,
  CollectorLetter,
  CollectorRitualEligibility,
  CurrentKeeperPriceEntry,
  DreamTier,
  LineageOutcome,
  PieceRole,
} from './api';

/** A network-backed value with the quiet loading/failure presentation. */
export type Quiet<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'failed'; retry: () => void };

/**
 * How a placement resolved.
 *   landed  everything asked for is now in the registry
 *   held    the quiet failure: nothing is lost, the same brass tries again
 *   locked  the server's yearly gate answered: the words settle until the
 *           birthday window opens. A state, never an error.
 *   unready the server refused for a reason the caretaker can resolve, and
 *           retrying alone never will. Distinct from `held` because the
 *           honest thing is to say what is missing and open the door to it,
 *           not to report a reachable server as unreachable.
 */
export type GardenPlaceOutcome = 'landed' | 'held' | 'locked' | 'unready';

/** What the wired garden can do. All writes go through api.ts in wired.tsx. */
export type GardenLive = {
  /** a second keeper: the piece's one dream is the main keeper's, so the garden leaves it out */
  withoutDream?: boolean;
  /** the piece's dream state, for the index */
  dreams: Quiet<CollectorDreamState | null>;
  /**
   * Whether the yearly window is open for editing the standing words. First
   * placement is never gated, and neither are tier moves — only a body edit
   * on the existing dream waits for the birthday. Unknown eligibility reads
   * as open: the server is the real gate either way, and `place` answers
   * 'locked' when it refuses.
   */
  editWindowOpen: boolean;
  /**
   * Place words in the piece at a tier (§6 "Three tiers, and what outlives
   * you"): create the dream, or version-checked update of the standing one,
   * then the tier move the choice asks for. The allowed moves mirror the
   * backend's matrix — keep→shine, keep→seal, seal→shine; shine is
   * permanent and keep is never a destination once the dream stands.
   * Un-shining does not exist anywhere.
   */
  place: (
    body: string,
    tier: DreamTier,
    /**
     * "The ones who come after may share this," meaningful only on the FIRST
     * placement (the create call carries it; no wire exists to change it on
     * a standing dream). Omitted, the server default (ON) stands.
     */
    heirsMayShare?: boolean,
  ) => Promise<GardenPlaceOutcome>;
  /** Original writer's one-way publication of an exact archived seal. */
  publishHistorical: (dreamId: string) => Promise<boolean>;
  /**
   * The garden's many answers (migration 056). Absent, loading, failed or
   * null: the registry has no answers table yet, and every question routes
   * through the dream exactly as before.
   */
  answers?: Quiet<CollectorGardenState | null>;
  /**
   * Place one more answer under the garden's slot: slot N (from 1) is the Nth
   * question of askedGardenQuestions() (utils/gardenQuestions.ts), slot -1 the
   * caretaker's own question. Slot 0 is the dream, placed through `place`.
   * Each answer is its own placing; nothing it answered before is replaced.
   */
  placeAnswer?: (
    questionIndex: number,
    body: string,
    tier: DreamTier,
    heirsMayShare?: boolean,
    /** only for the caretaker's own question (index -1): the question itself */
    ownQuestion?: string,
  ) => Promise<GardenPlaceOutcome>;
  /**
   * The birth day, time and place, asked at the moment words need them: the
   * short claim (canon/rulings.md G72) leaves the birthday for the piece's own
   * page. 'unreadable' means a field needs correcting; 'held' means try again.
   */
  giveBirthday?: (date: string, time: string, place: string) => Promise<'saved' | 'unreadable' | 'held'>;
};

/**
 * One person on the piece: an active contributor, or an invitation still
 * waiting for its answer. Email and status are ALL the registry holds —
 * utils/artworkContributors.ts's verified wire shape has no name, relation,
 * or words model, and no screen may pretend otherwise.
 */
export type FamilyPerson =
  | { kind: 'contributor'; accessId: string; email: string; grantedAt: string; name?: string | null; role?: PieceRole }
  | { kind: 'invited'; invitationId: string; email: string; invitedAt: string; expiresAt?: string; role?: PieceRole };

/**
 * What the wired household room reads. The WRITES (invite, the grave
 * two-press removal) live on the walked screens, orchestrated by wired.tsx
 * through api.ts — the room itself only lists and opens.
 */
export type FamilyLive = {
  /** everyone on the piece, quiet-presented; an empty list is an absence */
  people: Quiet<FamilyPerson[]>;
  /** open one person's screen (wired.tsx holds the selection) */
  open: (person: FamilyPerson) => void;
};

/** One shining garden answer, as the public read carries it. */
export type ShiningAnswer = { id: string; question: string | null; body: string; sharedAt: string };

/** Everything the live piece page and its rooms read. */
/** Words an earlier keeper wrote and left with the piece (canon/rulings.md G76). */
export type PassedWords = {
  id: string;
  writtenAt: string;
  /** the garden question it answered; null for a page of their journal */
  question: string | null;
  body: string;
  /** what its writer added later, oldest first */
  added: string[];
  home: 'keep' | 'shine';
};

export type PieceLive = {
  /** what earlier keepers left, only in the hands of whoever looks after the piece now */
  passed?: PassedWords[];
  /** let one kept answer shine, for good; resolves to null when it does, or why it does not */
  letPassedShine?: (answerId: string) => Promise<string | null>;
  /** the person here is the piece's second keeper, so what is the main keeper's alone is left out */
  second?: boolean;
  /** someone who may place words in the piece, through its history */
  mayWrite?: boolean;
  /** the keeper's backup email; absent while its switch is off or it cannot be read */
  backup?: { email: string; confirmed: boolean } | null;
  identity: PublicPlateIdentity;
  /** the shared public dream, when the piece lets one shine */
  dream: Quiet<{ body: string; attribution: string | null } | null>;
  /**
   * Every garden answer that shines from the piece, oldest first, words with
   * no name (migration 056). Optional: absent before the wire exists.
   */
  shining?: Quiet<ShiningAnswer[]>;
  certificate: Quiet<CertificateContent | null>;
  lineage: Quiet<LineageOutcome>;
  /** the real claim ordinal (Light N), when the atlas has projected it */
  ordinal: number | null;
  /**
   * The light's glow from the public atlas, the same value the shared globe
   * draws: how much the piece has been fed (utils/resonantGrid.ts). Null
   * until the atlas has a registered light for this piece. Optional so the
   * demo and tour data need not carry it.
   */
  glow?: number | null;
  /**
   * The caretaker's story text for the piece, from the catalog record.
   * `commissioned` is the commissioner's own paragraph, why they asked for
   * the piece — TODO(server): no wire supplies it yet; it is a future field
   * on the catalog/registry record, typed now so the story room can render
   * it the day it lands.
   */
  story: { lead: string | null; paragraphs: string[]; commissioned?: string | null } | null;
  /** caretaker-only extras */
  displayLocation: string | null;
  /**
   * What was paid, from the keeper certificate ledger. Non-null ONLY when
   * the piece is yours — guests and past keepers never fetch or carry it.
   * The room renders the latest entry masked until the caretaker reveals it.
   */
  priceHistory: Quiet<CurrentKeeperPriceEntry[]> | null;
  accountEmail: string | null;
  ritual: CollectorRitualEligibility | null;
  garden: GardenLive | null;
  /** the household, when the piece is yours */
  family: FamilyLive | null;
  /** what the piece has written, read-only, when the piece is yours */
  letters: Quiet<CollectorLetter[]> | null;
  /**
   * Move the light: PUT the display location through api.ts. Resolves true
   * when it landed; the caller keeps the typed value either way.
   */
  setDisplayLocation: ((value: string) => Promise<boolean>) | null;
  /** the light inside the piece, when the piece is yours and has one */
  light?: { name: string; colors: string[]; updatedAt: number; hidden: boolean } | null;
  /** the one quiet door to the lights, only for the piece's caretaker and only when its light is not hidden */
  lightsHref?: string | null;
  /** help for whoever finds the piece dark, keeper or guest; needs no account */
  lightOutHref?: string | null;
  /** hide or show that light on the public record; resolves true when it landed */
  setLightHidden?: ((hidden: boolean) => Promise<boolean>) | null;
};
