/**
 * /api/copies/*  what the safe-copies job takes away (scripts/copies/run.mjs).
 *
 *   GET  database                      the whole database, locked
 *   GET  files?bucket=&cursor=         what a bucket holds
 *   GET  file?bucket=&key=             one file (locked when it is private)
 *   GET  ledger                        registry-ledger.jsonl (holds no secrets)
 *   GET  open-ledger                   ledger.txt, the ledger anyone may read
 *   GET  records                       every public piece record, as a zip
 *   GET  words?kind=&after=            words left where everyone can read them, without names
 *   POST receipt                       the job says how it went
 *
 * Opened by COPIES_SERVICE_KEY in the X-Copies-Key header. That key is not
 * the key to the contents: someone who stole it would get locked files, the
 * public pictures and the public ledger. Without the setting this is a 404.
 */
import { constantTimeEqual, jsonResponse } from '../_lib/admin.js';
import { copiedFile, listFiles, lockedDatabase, saveReceipt } from '../_lib/safeCopies.js';
import { buildLedgerFile } from '../_lib/registryLedgerExport.js';
import { currentLedger } from '../_lib/plainLedger.js';
import { buildPieceRecordsArchive } from '../_lib/recordArchive.js';
import { readSharedWords } from '../_lib/sharedWords.js';

const STATUS = {
  copy_key_not_configured: 503, db_not_configured: 503, bucket_not_configured: 503, records_bucket_not_configured: 503,
  unknown_bucket: 400, unknown_words: 400, file_not_found: 404,
};

const send = (body, type, more = {}) => new Response(body, {
  headers: { ...more, 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

export async function onRequest({ request, env, params }) {
  const secret = env?.COPIES_SERVICE_KEY;
  if (typeof secret !== 'string' || secret.length < 32) return new Response('Not found', { status: 404 });
  if (!constantTimeEqual(request.headers.get('X-Copies-Key') || '', secret)) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  const what = `${request.method} ${[params?.path ?? []].flat().join('/')}`;
  const query = new URL(request.url).searchParams;
  try {
    switch (what) {
      case 'GET database': {
        const { bytes, contents } = await lockedDatabase(env);
        return send(bytes, 'application/octet-stream', { 'X-Copy-Contents': contents });
      }
      case 'GET files': return jsonResponse({ ok: true, ...await listFiles(env, query.get('bucket'), query.get('cursor')) });
      case 'GET file': return send(await copiedFile(env, query.get('bucket'), query.get('key') || ''), 'application/octet-stream');
      case 'GET ledger': return send((await buildLedgerFile(env)).body, 'application/x-ndjson; charset=utf-8');
      case 'GET open-ledger': return send(await currentLedger(env), 'text/plain; charset=utf-8');
      case 'GET records': return send((await buildPieceRecordsArchive(env)).bytes, 'application/zip');
      case 'GET words': return jsonResponse({ ok: true, ...await readSharedWords(env, { kind: query.get('kind'), after: query.get('after') }) });
      case 'POST receipt': return jsonResponse({ ok: true, receipt: await saveReceipt(env, await request.json().catch(() => null)) });
      default: return jsonResponse({ ok: false, error: 'not_found' }, 404);
    }
  } catch (error) {
    // The code only: a message could carry a row or a file name into a public job log.
    const code = String(error?.code || '').split(':')[0];
    return jsonResponse({ ok: false, error: /^[a-z_]+$/.test(code) ? code : 'copy_failed' }, STATUS[code] || 500);
  }
}
