/**
 * A pretend registry for the walkable copy of "The piece is the key". It
 * answers the same addresses with the same shapes as functions/api, for one
 * piece and two people, in memory. Nothing leaves the page and no letter is sent.
 */
import { LAUNCH_FLAGS } from '../../launchFlags';

LAUNCH_FLAGS.livingLegacy = true;
LAUNCH_FLAGS.pieceIsKey = true;

export const PIECE = 'UL-027';
export const PUBLIC_CODE = 'AR-7KQ9M2WX';
export const UNDERSIDE = 'K7QM9XTR2PHVN4WB';
export const TITLE = 'Earth’s Breath';

export type Phone = 'first' | 'next';
export type Letter = {
  id: number; phone: Phone | 'adrian'; to: string; head: string; body: string;
  open?: { label: string; token?: string; join?: string };
};
type Purpose = 'confirm' | 'refuse' | 'recover' | 'claim' | 'settle';
type Person = { id: string; name: string; email: string };

const NUMBER = '314159';
export const world = {
  phone: 'first' as Phone,
  signedIn: { first: null, next: null } as Record<Phone, Person | null>,
  keeper: null as Phone | null,
  city: null as string | null,
  wishes: null as string | null,
  backup: null as { email: string; confirmed: boolean } | null,
  /** `adrian` once the keeper has been silent for thirty days */
  asking: null as { phone: Phone; at: string; adrian?: boolean } | null,
  handing: false,
  letters: [] as Letter[],
  /** who was asked onto the piece, and whether they said yes */
  asked: null as { token: string; email: string; role: 'family' | 'second'; at: string; joined: boolean } | null,
  tokens: {} as Record<string, Purpose>,
};

let changed = () => {};
export const onChange = (listener: () => void) => { changed = listener; };

const write = (phone: Letter['phone'], to: string, head: string, body: string, open?: Letter['open']) => {
  world.letters.unshift({ id: Date.now() + Math.random(), phone, to, head, body, open });
};
const link = (purpose: Purpose) => {
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  world.tokens[token] = purpose;
  return token;
};
const other = (phone: Phone): Phone => (phone === 'first' ? 'next' : 'first');
const mailOf = (phone: Phone) => world.signedIn[phone]?.email ?? '';

const HOW_IT_PASSES = 'When you pass it on one day, the next person scans the underside and we write to you. One tap says yes, and it is theirs.';

function moveTo(phone: Phone, told = `You let ${TITLE} go. It now rests with the person holding it, and everything you placed in it stays with it.`) {
  const before = world.keeper;
  if (before) {
    write(before, mailOf(before), `${TITLE} has a new keeper`, told);
    if (world.backup?.confirmed) write(before, world.backup.email, `${TITLE} has a new keeper`, 'If this was not you, write to Adrian and it can be put right.');
  }
  world.keeper = phone;
  world.city = null;
  world.backup = null;
  world.asking = null;
  world.asked = null;
  world.handing = false;
}

const inThirtyDays = () => new Date(Date.now() + 30 * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function askKeeper(last: string) {
  write(world.keeper!, mailOf(world.keeper!), `Did ${TITLE} change hands?`,
    `We are writing because you are the keeper of ${TITLE}. Someone used the code on its underside and asked to become its keeper. Nothing has moved. If you sold it or gave it to them, say yes and it is theirs. If it is still with you, say so and it stays yours. ${last}`,
    { label: 'Answer with one tap', token: link('claim') });
}

/** The practice clock: nobody answers for thirty days (canon G75). */
export function thirtyDaysPass() {
  const { asking } = world;
  if (!asking || !world.keeper) return;
  if (asking.adrian) {
    moveTo(asking.phone, `We wrote to you several times and did not hear from you, and Adrian did not answer either. ${TITLE} has passed to the person holding it.`);
    write(asking.phone, mailOf(asking.phone), `You are the keeper of ${TITLE} now`, `Its keeper did not answer, so ${TITLE} has passed to you. It is now yours to carry. ${HOW_IT_PASSES}`);
  } else {
    asking.adrian = true;
    askKeeper(`We have not heard from you, so Adrian has been asked too. If neither of you answers by ${inThirtyDays()}, it passes to them.`);
    write(asking.phone, mailOf(asking.phone), `We are still asking about ${TITLE}`, `Its keeper has not answered, so Adrian has been asked. If nobody says no by ${inThirtyDays()}, it passes to you.`);
    write('adrian', 'Adrian', `Should ${TITLE} go to a new keeper?`, `${mailOf(asking.phone)} used the code on the underside of ${TITLE} and asked to become its keeper. We wrote to its keeper, ${mailOf(world.keeper)}, several times and heard nothing. If you do not answer by ${inThirtyDays()}, it passes to them by itself.`, { label: 'Answer with one tap', token: link('settle') });
  }
  changed();
}

function sayYes(told?: string) {
  if (!world.asking) return;
  const { phone } = world.asking;
  moveTo(phone, told);
  write(phone, mailOf(phone), `You are the keeper of ${TITLE} now`, `${told ? 'Its keeper did not answer, so' : 'Its keeper has let'} ${TITLE} ${told ? 'has passed' : 'go'} to you. It is now yours to carry. ${HOW_IT_PASSES}`, { label: 'Open the piece' });
}

function sayNo(byAdrian = false) {
  if (!world.asking) return false;
  write(world.asking.phone, mailOf(world.asking.phone), 'It stays with its keeper', byAdrian ? `Its keeper did not answer, so we asked Adrian, who has decided that ${TITLE} stays with its keeper. Nothing has moved.` : `We asked the keeper of ${TITLE} to let it go to you, and they said it is still theirs. Nothing has moved.`);
  world.asking = null;
  return true;
}

function answer(path: string, method: string, body: any): [number, unknown] {
  const me = world.signedIn[world.phone];
  const mine = Boolean(me) && world.keeper === world.phone;
  const joined = Boolean(me) && !mine && world.asked?.joined ? world.asked.role : null;
  switch (path) {
    case '/api/auth/get-session':
      return [200, me ? { user: { ...me, emailVerified: true }, session: { id: me.id, userId: me.id } } : null];
    case '/api/auth/email-otp/send-verification-otp':
      write(world.phone, body.email, 'Your six numbers', NUMBER);
      return [200, { success: true }];
    case '/api/auth/sign-in/email-otp': {
      if (body.otp !== NUMBER) return [400, { code: 'INVALID_OTP', message: 'Invalid OTP' }];
      world.signedIn[world.phone] = { id: world.phone, name: body.name || '', email: body.email };
      return [200, { token: 'practice', user: world.signedIn[world.phone] }];
    }
    case '/api/auth/sign-out':
      world.signedIn[world.phone] = null;
      return [200, { success: true }];
    case `/api/registry/${PUBLIC_CODE}`:
      return [200, { ok: true, identity: {
        artworkId: PIECE, title: TITLE, series: 'Universal Language', publicCode: PUBLIC_CODE,
        edition: { kind: 'numbered', number: 3, size: 64, label: 'Edition 3 of 64' },
        artistName: 'Adrian Rasmussen', plateStatus: 'active', publicProvenance: [], creatorHistory: [],
      } }];
    case '/api/keeper/underside':
      if (body.ownershipCode !== UNDERSIDE) return [403, { ok: false, error: 'code_mismatch' }];
      if (body.words === undefined) return [200, { ok: true, kept: world.keeper !== null, handed: world.handing }];
      world.wishes = String(body.words).trim();
      return [200, { ok: true, sealed: true }];
    case '/api/keeper/bind':
      if (mine) return [200, { ok: true, keeper: { pieceId: PIECE, editionNumber: 3, claimedAt: new Date().toISOString() } }];
      if (!world.keeper || world.handing) {
        moveTo(world.phone);
        return [200, { ok: true, keeper: { pieceId: PIECE, editionNumber: 3, claimedAt: new Date().toISOString() } }];
      }
      if (!world.asking) {
        world.asking = { phone: world.phone, at: new Date().toISOString() };
        askKeeper('If we do not hear from you for thirty days, we ask Adrian. If Adrian does not answer for thirty more, it passes to them.');
        if (world.backup?.confirmed) write(world.keeper, world.backup.email, `Is ${TITLE} still yours?`, 'Someone used the code on its underside and asked to become its keeper. If it is still yours, one tap says no.', { label: 'It is still mine', token: link('refuse') });
      }
      return [202, { ok: true, status: 'claim_requested', message: '', claim: { outcome: 'opened' } }];
    case '/api/keeper/piece':
      if (method === 'PUT') { world.city = body.currentDisplayLocation; return [200, { ok: true, currentDisplayLocation: world.city }]; }
      return [200, {
        ok: true, kept: world.keeper !== null, byYou: mine, contributor: joined !== null,
        ...(joined === 'second' ? { second: true } : {}),
        ...(mine || joined === 'second' ? {
          keeperPieceId: 'kp-practice', currentDisplayLocation: world.city, stewardHistory: [],
          ...(world.asking && world.asking.phone !== world.phone ? { pendingClaim: { openedAt: world.asking.at, deadline: new Date(Date.now() + 30 * 86_400_000).toISOString(), remindersSent: 0 } } : {}),
        } : {}),
      }];
    case '/api/keeper/people': {
      const { asked } = world;
      if (method === 'GET') {
        return mine ? [200, {
          ok: true,
          people: asked?.joined ? [{ id: asked.token, role: asked.role, email: asked.email, name: world.signedIn[other(world.phone)]?.name || null, since: asked.at }] : [],
          invitations: asked && !asked.joined ? [{ id: asked.token, role: asked.role, email: asked.email, sentAt: asked.at, expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() }] : [],
        }] : [403, { ok: false, error: 'not_keeper' }];
      }
      if (body.action !== 'invite') { world.asked = null; return [200, { ok: true }]; }
      if (!/^\S+@\S+\.\S{2,}$/.test(body.email)) return [400, { ok: false, error: 'invalid_email' }];
      const token = 'a'.repeat(60) + String(Math.floor(1000 + Math.random() * 9000));
      const from = me?.name || 'Someone';
      world.asked = { token, email: body.email.toLowerCase(), role: body.role, at: new Date().toISOString(), joined: false };
      const second = body.role === 'second';
      write(other(world.phone), body.email, second ? `Keep ${TITLE} together` : 'A piece has asked for you', second
        ? `${from} keeps ${TITLE}, a piece by Adrian Rasmussen, and asks you to look after it with them, as its second keeper.`
        : `${from} keeps ${TITLE}, a piece by Adrian Rasmussen, and asks you to place your love in it. The piece stays with them; what you put in it is yours.`,
      { label: 'Open it', join: token });
      return [201, { ok: true }];
    }
    case '/api/keeper/join': {
      const { asked } = world;
      if (!asked || asked.joined || asked.token !== body.token) return [404, { ok: false, error: 'link_over' }];
      if (body.answer) asked.joined = true;
      return [200, { ok: true, role: asked.role, email: asked.email, from: world.keeper ? world.signedIn[world.keeper]?.name || null : null, title: TITLE, artworkId: PIECE, publicCode: PUBLIC_CODE }];
    }
    case '/api/keeper/hand-over':
      world.handing = method === 'POST';
      return [200, { ok: true, closesAt: new Date(Date.now() + 1_800_000).toISOString() }];
    case '/api/keeper/claim-refusal':
      return sayNo() ? [200, { ok: true, refused: { publicCode: PUBLIC_CODE } }] : [404, { ok: false, error: 'no_open_claim' }];
    case '/api/keeper/claim-letting-go':
      if (!world.asking) return [404, { ok: false, error: 'no_open_claim' }];
      sayYes();
      return [200, { ok: true, letGo: { publicCode: PUBLIC_CODE } }];
    case '/api/keeper/message': {
      const wishes = world.wishes;
      world.wishes = null;
      return [200, { ok: true, message: null, ...(wishes ? { wishes: { body: wishes } } : {}) }];
    }
    case '/api/keeper/backup-email':
      if (method === 'PUT') {
        if (body.email.trim().toLowerCase() === me?.email.toLowerCase()) return [400, { ok: false, error: 'same_as_main' }];
        world.backup = { email: body.email.trim(), confirmed: false };
        write(world.phone, world.backup.email, 'Protect a piece with this email?', 'Someone asked us to write here if anyone ever tries to take their piece.', { label: 'Yes, protect it', token: link('confirm') });
        return [200, { ok: true, backup: { ...world.backup, sent: true } }];
      }
      if (method === 'DELETE') world.backup = null;
      return [200, { ok: true, backup: mine ? world.backup : null }];
    case '/api/keeper/backup-answer': {
      if (body.email) {
        if (world.backup?.confirmed && body.email.trim().toLowerCase() === world.backup.email.toLowerCase()) {
          write(world.phone, world.backup.email, 'Come back in', 'Make this your main email, and sign in with it from now on.', { label: 'Make this my email', token: link('recover') });
        }
        return [200, { ok: true }];
      }
      const purpose = world.tokens[body.token];
      const about = purpose === 'refuse' || purpose === 'claim' || purpose === 'settle';
      if (!purpose || (about && !world.asking) || (purpose === 'settle' && !world.asking?.adrian)) return [404, { ok: false, error: 'link_over' }];
      if (body.answer) {
        if (purpose === 'confirm' && world.backup) world.backup.confirmed = true;
        if (purpose === 'refuse' || (about && body.answer === 'no')) sayNo(purpose === 'settle');
        if (about && body.answer === 'yes') sayYes(purpose === 'settle' ? `We wrote to you several times and did not hear from you, so Adrian answered. ${TITLE} has passed to the person holding it.` : undefined);
        if (purpose === 'recover' && world.backup) {
          const person = world.signedIn[world.phone];
          if (person) person.email = world.backup.email;
          world.signedIn[world.phone] = null;
          world.backup = null;
        }
        delete world.tokens[body.token];
      }
      return [200, { ok: true, purpose, ...(about ? { title: TITLE } : {}), ...(body.answer ? { done: true } : {}) }];
    }
    case '/api/atlas':
      return [200, { ok: true, state: { lights: world.keeper ? [{ identity: [{ publicCode: PUBLIC_CODE, ordinal: 47 }] }] : [] } }];
    case `/api/lineage/${PUBLIC_CODE}`:
      return [200, { ok: true, artwork: { pieceId: PIECE, editionNumber: 3, publicCode: PUBLIC_CODE }, events: [] }];
    default:
      // Rooms this copy does not reach answer as they do before anything is there.
      return method === 'GET' ? [404, { ok: false, error: 'not_found' }] : [200, { ok: true }];
  }
}

window.fetch = async (input, init) => {
  const request = input instanceof Request ? input : null;
  const url = new URL(request ? request.url : String(input), 'https://practice.invalid');
  const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
  const text = typeof init?.body === 'string' ? init.body : request && method !== 'GET' ? await request.text() : '';
  await new Promise(done => setTimeout(done, 250));
  const [status, body] = answer(url.pathname, method, text ? JSON.parse(text) : {});
  changed();
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};
