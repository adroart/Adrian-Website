/**
 * The words that head each series page (/creations/multidimensional-art/:slug).
 * One copy, read by the page itself (components/SubcategoryPage.tsx) and by the
 * build that writes each page's head (scripts/prerender-meta.ts), so a shared
 * link and the open page say the same thing.
 */
export const SERIES_PAGES = {
    'universal-language': {
        title: 'Universal Language',
        description: 'Sixty-four works. Each connected to a hexagram from the I Ching and a corresponding Gene Key. A complete symbolic language encoded in layered wood.',
    },
    'mandala': {
        title: 'Mandala',
        description: 'Sacred geometry forms. Maps of the inner and outer cosmos. Each layer a ring of the palace, moving inward toward the bindu.',
    },
    'light-codes': {
        title: 'Light Codes',
        description: 'Frequencies anchored in matter. Three groups of works engraved in wood, each encoding a different dimension of resonance.',
    },
    'signature-pieces': {
        title: 'Signature Pieces',
        description: 'Works outside any series. An animal. A scene. A world compressed into layers of wood and light. Each arrives with its own reason for existing.',
    },
} as const;
