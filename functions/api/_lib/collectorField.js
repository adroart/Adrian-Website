import { TRUSTED_ATLAS_PLACES } from '../../../data/atlasPlaces.ts';
import { FULL_ARCHIVE } from '../../../data/mockData.ts';
import {
  GRID_EMBER_GLOW,
  GRID_NEUTRAL_SIZE,
  feedingActs,
  feedingGlow,
  markerSizeFor,
  pieceSizing,
  unclaimedWarmth,
} from '../../../utils/resonantGrid.ts';

export const COLLECTOR_FIELD_SCHEMA_VERSION = 3;
export const COLLECTOR_FIELD_DIM_BRIGHTNESS = GRID_EMBER_GLOW;
export const COLLECTOR_FIELD_NEUTRAL_MARKER_SIZE = GRID_NEUTRAL_SIZE;

const trustedPlaces = new Map(TRUSTED_ATLAS_PLACES.map((place) => [place.id, place]));
const catalogueById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

/*
 * The Resonant Grid, as Adrian ruled it (canon/system/grid.md): the dot's
 * SIZE is the piece, its physical size and its public catalogue price; its
 * GLOW is how much its caretaker has fed it (the dream placed and shared,
 * the yearly rituals, each question answered in the garden; never letters, which the registry writes). Both are computed in
 * utils/resonantGrid.ts. Nothing a caretaker paid is ever read here: the
 * only price is the catalogue's.
 */
function markerSizeForPiece(artworkId, editionNumber) {
  return markerSizeFor(pieceSizing(catalogueById.get(artworkId), editionNumber));
}

function nonNegativeCount(value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

function glowForRow(row, feeding) {
  return feedingGlow(feedingActs({
    dreamPlaced: Boolean(feeding?.dreamPlaced),
    dreamShared: Boolean(feeding?.dreamShared),
    rituals: nonNegativeCount(feeding?.rituals),
    gardenQuestions: nonNegativeCount(feeding?.gardenQuestions),
    guests: nonNegativeCount(feeding?.guests),
  }));
}

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function cleanText(value) {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned ? cleaned : null;
}

function numericYear(value) {
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return Number.isSafeInteger(year) ? year : null;
}

function publicCity(row) {
  if (!row?.city_id || !row?.city_label) return null;
  const trusted = trustedPlaces.get(row.city_id);
  if (!trusted) return null;
  return {
    id: row.city_id,
    label: [trusted.city, trusted.region, trusted.country].filter(Boolean).join(', '),
    country: trusted.country,
    lat: trusted.lat,
    lng: trusted.lng,
  };
}

function editionLabel(editionNumber) {
  const edition = Number(editionNumber ?? 0);
  return edition > 0 ? `Edition ${edition}` : 'Original';
}

function sourceMeta(events) {
  const genesis = events?.find((event) => event.type === 'created');
  return {
    series: cleanText(genesis?.series),
  };
}

function sourceIdentityIsPublic(events) {
  let visible = true;
  let retired = false;
  for (const event of events) {
    if (event.type === 'withdrawn') visible = false;
    if (event.type === 'revealed') visible = true;
    if (event.type === 'retired') retired = true;
  }
  return visible && !retired;
}

function identityProjection(row, consent, light, feeding, { claim, commission, came, people }) {
  const ordinal = Number.isSafeInteger(Number(row.claim_ordinal)) && Number(row.claim_ordinal) > 0
    ? Number(row.claim_ordinal)
    : null;
  const isRegistered = row.registration_status === 'registered' && ordinal !== null;
  const city = isRegistered ? publicCity(consent) : null;
  let status = 'unregistered';
  if (isRegistered) status = city ? 'registered' : 'private';
  return {
    publicCode: cleanText(row.public_code),
    editionLabel: editionLabel(row.edition_number),
    status,
    ordinal,
    city,
    ...(city && cleanText(consent?.placed_by) ? { placedBy: cleanText(consent.placed_by).slice(0, 200) } : {}),
    ...(light ? { light } : {}),
    ...(isRegistered && claim?.legacy ? { legacy: true } : {}),
    ...(isRegistered && claim && claim.number !== ordinal ? { number: claim.number } : {}),
    ...(commission ? { commission: true } : {}),
    ...(isRegistered && came ? { came } : {}),
    ...(isRegistered ? {} : warmthKey(people)),
    brightness: isRegistered
      ? glowForRow(row, feeding)
      : COLLECTOR_FIELD_DIM_BRIGHTNESS,
    markerSize: markerSizeForPiece(row.piece_id, row.edition_number),
    _sort: `${String(Number(row.edition_number ?? 0)).padStart(12, '0')}:${row.public_code || ''}:${row.id}`,
  };
}

/** A work nobody holds yet, warmed by the people who left words with it (G84). Its brightness stays an ember's. */
function warmthKey(people) {
  const warmth = unclaimedWarmth(people);
  return warmth === null ? {} : { warmth };
}

function syntheticCatalogIdentity(artworkId, people) {
  return {
    publicCode: null,
    editionLabel: null,
    status: 'unregistered',
    ordinal: null,
    city: null,
    ...warmthKey(people),
    brightness: COLLECTOR_FIELD_DIM_BRIGHTNESS,
    markerSize: markerSizeForPiece(artworkId, 0),
    _sort: '',
  };
}

function stripInternalIdentity(identity) {
  const { _sort: _sort, ...safe } = identity;
  return safe;
}

export function projectCollectorField({
  generatedAt,
  catalogRows,
  identityRows,
  consentRows,
  metadataByArtworkId,
  sourceEventsByPiece,
  lightsByCode = new Map(),
  feedingByIdentity = new Map(),
  numbersByIdentity = new Map(),
  commissioned = new Set(),
  cameByIdentity = new Map(),
  peopleByWork = new Map(),
}) {
  const catalogById = new Map(catalogRows.map((row) => [row.artwork_id, row]));
  const consentByIdentity = new Map(consentRows.map((row) => [row.keeper_piece_id, row]));
  const identitiesByArtwork = new Map();
  const rowsByArtwork = new Map();
  const chainTips = {};

  for (const row of identityRows) {
    const artworkRows = rowsByArtwork.get(row.piece_id) || [];
    artworkRows.push(row);
    rowsByArtwork.set(row.piece_id, artworkRows);
    const sourceEvents = sourceEventsByPiece.get(row.id) || [];
    const hasSource = sourceEvents.length > 0;
    if (row.registration_status !== 'registered' && !hasSource) continue;
    if (row.registration_status !== 'registered' && !sourceIdentityIsPublic(sourceEvents)) continue;
    const projected = identityProjection(
      row,
      consentByIdentity.get(row.id),
      row.public_code ? lightsByCode.get(row.public_code) : undefined,
      feedingByIdentity.get(row.id),
      {
        claim: numbersByIdentity.get(row.id),
        commission: commissioned.has(row.id),
        came: cameByIdentity.get(row.id),
        people: peopleByWork.get(row.piece_id),
      },
    );
    const list = identitiesByArtwork.get(row.piece_id) || [];
    list.push(projected);
    identitiesByArtwork.set(row.piece_id, list);
    const tipKey = `${row.piece_id}:${Number(row.edition_number ?? 0)}`;
    const nativeTip = cleanText(row.lineage_head_hash);
    if (nativeTip) chainTips[`${tipKey}:native`] = nativeTip;
    const sourceTip = sourceEvents.at(-1)?.hash;
    if (sourceTip) chainTips[tipKey] = sourceTip;
  }

  const artworkIds = new Set([
    ...catalogById.keys(),
    ...identitiesByArtwork.keys(),
  ]);
  const lights = [...artworkIds].sort(compareText).map((artworkId) => {
    const catalog = catalogById.get(artworkId);
    const metadata = metadataByArtworkId.get(artworkId);
    const rowsForArtwork = rowsByArtwork.get(artworkId) || [];
    const source = rowsForArtwork
      .map((row) => sourceMeta(sourceEventsByPiece.get(row.id)))
      .find((candidate) => candidate.series);
    const identities = identitiesByArtwork.get(artworkId) || [syntheticCatalogIdentity(artworkId, peopleByWork.get(artworkId))];
    identities.sort((a, b) => compareText(a._sort, b._sort));
    return {
      artworkId,
      title: cleanText(metadata?.title) || artworkId,
      series: cleanText(catalog?.series) || cleanText(metadata?.series) || source?.series || null,
      year: numericYear(metadata?.year),
      identity: identities.map(stripInternalIdentity),
    };
  });

  const series = [...new Set(lights.map((artwork) => artwork.series).filter(Boolean))]
    .sort(compareText);
  const years = [...new Set(lights.map((artwork) => artwork.year).filter(Number.isSafeInteger))]
    .sort((a, b) => a - b);
  const placeMap = new Map();
  for (const artwork of lights) {
    for (const identity of artwork.identity) {
      if (identity.city) {
        placeMap.set(identity.city.id, {
          id: identity.city.id,
          label: identity.city.label,
        });
      }
    }
  }
  const places = [...placeMap.values()]
    .sort((a, b) => compareText(a.label, b.label) || compareText(a.id, b.id));

  return {
    generatedAt,
    schemaVersion: COLLECTOR_FIELD_SCHEMA_VERSION,
    lights,
    facets: { series, years, places },
    chainTips: Object.fromEntries(
      Object.entries(chainTips).sort(([a], [b]) => compareText(a, b)),
    ),
  };
}
