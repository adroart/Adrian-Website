/**
 * The handover file: the small private part that lets someone carry the
 * registry on after Adrian (canon/rulings.md H18). With it keepers can sign in
 * and pass their pieces on. It opens with the cards (utils/cards.ts).
 *
 * It is the whole copy with most of it taken out, so the same code rebuilds a
 * site from either. Unlike the whole copy, a table is only in here when it is
 * named: this one is given to other people, so anything new stays out until
 * someone decides. tests/handover.test.ts fails until they do.
 */
import type { CopyValue, WholeCopy } from './wholeCopy';

type Emptied = Readonly<Record<string, string>>;

/** What goes in. `without` names columns that arrive empty, and why. `blank` is the same for a column that may not be null. */
export const HANDED_ON: Readonly<Record<string, { without?: Emptied; blank?: Emptied }>> = Object.freeze({
  // People and how they sign in.
  user: {},
  account: {
    without: Object.fromEntries(['accessToken', 'refreshToken', 'idToken'].map((c) => [c, 'A key to someone\'s Google account.'])),
  },
  users: { without: { stripe_customer_id: 'Belongs to payments.' } },
  // What each keeper chose to show or keep private. Without these their choices would be lost.
  collector_person_privacy: {}, collector_piece_privacy: {}, collector_consent_history: {}, collector_curated_cities: {},
  collector_person_links: {}, collector_person_link_sharing: {}, personal_data_erasures: {},
  // The pieces.
  registry_artworks: {}, registry_catalog_membership: {}, artwork_catalog_snapshots: {}, atlas_piece_content: {},
  keeper_pieces: {
    without: {
      ownership_code_ciphertext: 'The Ownership Code, sealed. The code under the piece still works without it.',
      ownership_code_nonce: 'Belongs to the sealed Ownership Code.',
      current_display_location: 'A keeper\'s private note of where the piece hangs.',
    },
  },
  physical_originals: { blank: { note: 'A studio note.' } }, piece_records: {}, piece_lights: {}, piece_fires: {}, piece_fulfillments: {},
  short_links: {}, short_link_changes: {},
  certificate_templates: {}, certificate_assignment_operations: {}, certificate_artwork_assignments: {},
  certificate_artwork_overrides: {}, certificate_override_history: {},
  artwork_identity_recovery_qualifications: {}, registry_recovery_qualifications: {},
  // Their history, and every passing.
  artwork_lineage_events: {}, artwork_provenance_entries: {}, collector_claim_ordinals: {},
  artwork_transfer_intents: {}, artwork_transfer_parties: {}, artwork_transfer_receipts: {},
  caretaker_passing_requests: { without: { declared_value_raw: 'What a piece was sold for.' } },
  registry_maintenance_events: {},
  atlas_source_chains: {}, atlas_source_chain_events: {}, atlas_source_cities: {},
  // Ways in that are still open: invitations, claims, people who share a piece.
  artwork_invitations: {}, artwork_invitation_letters: {}, artwork_invitation_redemptions: {}, artwork_invitation_redemption_completions: {},
  artwork_claim_requests: { without: { note: 'A private message.' } },
  claim_silence_windows: { without: { refusal_note: 'A private message.' } }, claim_silence_reminders: {}, claim_silence_deliveries: {},
  artwork_contributor_invitations: {}, artwork_contributor_invitation_acceptances: {}, artwork_contributor_access_grants: {},
  artwork_contributor_revocations: {},
});

const MONEY = 'Money, and who paid it.';
const LETTERS = 'Letters and questions people sent to Adrian.';
const WORDS = 'What people wrote or placed in their pieces. They have not been asked whether it may be handed on.';
const VISITOR = 'A visitor\'s own lists and details. Nothing a piece needs.';
const STUDIO = 'Adrian\'s own notes and drafts.';
const HOUSEKEEPING = 'Housekeeping of the old site.';

/** What stays behind, in the whole copy only, and why. */
export const STAYS_BEHIND: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries([
    'invoices', 'invoice_payment_events', 'paid_invoice_sales', 'payment_presets', 'pricing_config', 'pricing_quotes',
    'orders', 'order_items', 'atlas_sale_events', 'artwork_acquisitions', 'artist_verified_sales', 'artist_verified_sale_items',
    'artist_verified_sale_events', 'artist_artwork_price_entries', 'artist_artwork_records', 'artist_artwork_record_events',
    'artist_artwork_ledger_entries', 'artist_artwork_media',
  ].map((t) => [t, MONEY])),
  ...Object.fromEntries([
    'inquiries', 'viewings', 'artist_messages', 'artist_message_reveals', 'artist_reconnection_cases', 'artist_reconnection_events',
    'caretaker_door_requests', 'caretaker_door_request_details', 'caretaker_door_welcomes', 'collector_letters',
  ].map((t) => [t, LETTERS])),
  ...Object.fromEntries([
    'keeper_intentions', 'atlas_inscriptions', 'collector_dreams', 'collector_dream_markers', 'collector_dream_mutations',
    'collector_dream_rituals', 'collector_dream_tier_changes', 'collector_historical_dream_publications', 'collector_garden_answers',
    'collector_garden_shine_removals', 'collector_shine_removals', 'collector_reflections', 'collector_place_milestones',
    'piece_wall_posts', 'piece_wall_guests', 'piece_wall_flags', 'piece_wall_keeper_removals', 'piece_media',
  ].map((t) => [t, WORDS])),
  ...Object.fromEntries(['profiles', 'cart_items', 'collections', 'collection_items'].map((t) => [t, VISITOR])),
  ...Object.fromEntries([
    'oracle_reflection_sessions', 'oracle_reflection_segments', 'oracle_invocation_drafts', 'oracle_invocation_blocks',
    'oracle_invocation_versions', 'oracle_invocation_live', 'succession_settings',
  ].map((t) => [t, STUDIO])),
  ...Object.fromEntries(['ownership_code_audit', 'artwork_claim_evidence', 'artwork_contributor_invite_reservations'].map((t) => [t, HOUSEKEEPING])),
  staff_members: 'Who worked in the old studio. Whoever carries it on chooses their own people.',
});

/** The shape of every table comes along, so the site works. Only the named tables have rows. */
export function handoverOf(copy: WholeCopy): WholeCopy {
  const tables: WholeCopy['tables'] = {};
  const leftOut = [...copy.leftOut];
  for (const [name, table] of Object.entries(copy.tables)) {
    const rule = Object.hasOwn(HANDED_ON, name) ? HANDED_ON[name] : null;
    if (name === 'sqlite_sequence') tables[name] = table;
    else if (!rule) leftOut.push({ table: name, reason: STAYS_BEHIND[name] ?? 'Nobody has decided yet whether this may be handed on.' });
    else {
      const kept = (column: string, value: CopyValue) => (Object.hasOwn(rule.without ?? {}, column) ? null : Object.hasOwn(rule.blank ?? {}, column) ? '' : value);
      tables[name] = { columns: table.columns, rows: table.rows.map((row) => row.map((value, i) => kept(table.columns[i], value))) };
    }
  }
  return { ...copy, leftOut, tables };
}
