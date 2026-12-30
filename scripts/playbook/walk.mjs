#!/usr/bin/env node
/**
 * Walks the playbook's journeys on a practice copy of version 2 and takes their
 * pictures: a real screen for each step, and where each numbered mark sits on it
 * (read from the page, as a share of the screen).
 *
 *   node scripts/playbook/walk.mjs --out <folder>
 *     --only claim-piece,buy-piece   some journeys only; the other pictures stay
 *     --also <file>                  journeys kept outside this repository
 *   PLAYBOOK_REUSE=1 ...             walk again without building again
 *
 * A journey fails if a step does not lead to the next one, so this is also the check.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { REPO, letters, open, openStudio } from './practice.mjs';
import { SCREEN, phone } from './kit.mjs';
import { missing } from './pictures.mjs';

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null; };
const OUT = path.resolve(arg('out') || 'playbook-shots');
const HALLWAY = path.join(REPO, 'todo/plans/rebuild/revamp-art/UL-110.jpg');
const person = (name, city) => ({ name: `${name} Sample`, email: `${name.toLowerCase()}@practice.invalid`, city });

/** Each journey gets its own phones, the studio's hand, and pieces nobody else uses. */
/** A piece's page clears from dark: wait until its name is fully there. */
const clear = (page) => page.waitForFunction(() => {
  let node = [...document.querySelectorAll('h1')].find((one) => /doorways/i.test(one.textContent) && one.offsetParent);
  for (; node; node = node.parentElement) if (getComputedStyle(node).opacity < 1) return false;
  return true;
}, null, { timeout: 45000, polling: 500 });

const CALENDAR = new Set(['keeper-gone', 'studio-silence']);

const JOURNEYS = {
  'see-the-art': async ({ phone: get }) => {
    let { page, go, see, button, way, words } = await get();
    await go('/');
    await see('art-arrive', { 'The way in': way(/Explore the works/i), Commission: way(/Commission a piece/i) }, { settle: 3000 });
    await way(/Explore the works/i).click();
    await page.waitForURL(/\/creations/);
    const every = way(/Or see every work/i);
    await see('art-three', { Piece: page.locator('[data-three-way]').first() }, { settle: 3500 });
    await every.scrollIntoViewIfNeeded();
    await every.click();
    await page.waitForURL(/view=wander/);
    await see('art-all', { Filters: button('Colour: Every colour'), Families: button('Universal Language'), Made: way(/Most pieces can be made/i) }, { settle: 2000 });
    // The moving wall keeps a machine without a graphics card busy, so the piece opens on a fresh phone.
    await page.context().close();
    ({ page, go, see, button, way, words } = await get());
    await go('/creations/doorways-of-the-unknown-48');
    // The page clears slowly without a graphics card, so the picture waits until its name is fully there.
    await words('Doorways Of The Unknown').waitFor();
    await clear(page);
    await see('art-piece', { Name: words('Doorways Of The Unknown'), Back: page.getByText(/^all works$/i) }, { settle: 1500 });
    const detail = page.locator('[aria-label*="detail 1 of 3"]').filter({ visible: true }).first();
    await detail.click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await see('art-closer', { Closer: words(/Detail from the photograph/i) }, { settle: 1800 });
    const turn = (side) => page.locator(`[data-side-tab=${side}]`);
    await turn('made').click();
    await page.locator('[data-piece-back=made]').waitFor();
    await see('art-made', { Turn: turn('made'), Steps: words(/^layer by layer$/i) }, { settle: 3000 });
    await turn('card').click();
    await page.locator('[data-card-reading] p').first().waitFor();
    await see('art-card', { Turn: turn('card'), Reading: page.locator('[data-card-reading]') }, { settle: 1800 });
    await turn('piece').click();
    await page.locator('[data-on-your-wall]').filter({ visible: true }).first().click();
    await page.waitForURL(/\/room\/doorways-of-the-unknown-48/);
    await see('art-room', { Light: button(/^evening$/i), Size: words(/placed to scale/), Back: page.locator('.v2-place-back').filter({ visible: true }).first() }, { settle: 3000 });
    await page.locator('.v2-place-back').filter({ visible: true }).first().click();
    await page.waitForURL(/\/creations\/doorways/);
    // Not brought into view here: the page has to land on the sizes by itself.
    await see('art-sizes', { Sizes: button(/^90 cm/) }, { settle: 3000 });
  },
  'what-is-this': async ({ phone: get }) => {
    const { page, go, see, button, way, words } = await get();
    await go('/studio');
    await see('about-studio', { Making: way(/I start with silence/i) }, { settle: 2000 });
    await go('/about');
    const point = page.locator('p', { hasText: /The connection between people is the point/ }).filter({ visible: true }).last();
    await see('about-why', { 'In his words': point }, { settle: 1800, show: point });
    await go('/atlas');
    await see('about-globe', { Groups: button(/^legacy$/i), Dreams: words(/The dream board/i) }, { settle: 5000 });
    await button(/Read the words in/).click();
    await see('about-dream', { Words: words(/It was the first thing|A slower year|hold/i) }, { settle: 2500 });
  },
  'buy-piece': async ({ phone: get }) => {
    const { page, go, see, button, words, letterSaying } = await get();
    const buyer = person('Maya', 'Lisbon');
    await go('/creations/doorways-of-the-unknown-48');
    await button(/^90 cm/).click();
    await see('buy-size', { Sizes: button(/^90 cm/), Custom: button(/^Custom/) }, { settle: 1200, show: button(/^90 cm/) });
    const ask = page.locator('a[href*="/inquire?"]').filter({ visible: true }).first();
    await page.locator('[data-config-add]').filter({ visible: true }).first().click();
    await see('buy-extras', { Extras: button(/Add wood frame/), Ask: ask }, { show: button(/Illuminate this piece/) });
    await ask.click();
    await page.locator('#buy-name').fill(buyer.name);
    await page.locator('#buy-email').fill(buyer.email);
    await page.locator('#buy-place').fill('Lisbon, Portugal');
    const send = button(/Send purchase request/i);
    await see('buy-ask', { Who: page.locator('#buy-email'), Where: page.locator('#buy-place'), Send: send }, { show: page.locator('#buy-place') });
    await send.click();
    await words(/on its way to the studio/).waitFor();
    // Not brought into view here: the page has to do that itself.
    await see('buy-sent', { Sent: words(/on its way to the studio/), Next: words(/follow up/) }, { settle: 1500 });
    await letterSaying(buyer.email, /^Hello Maya Sample,\s+Thank you for asking about Doorways Of The Unknown\./);
  },
  'choose-for-me': async ({ phone: get, studio }) => {
    const { page, go, see, button, words } = await get();
    const piece = (code, name, recommended) => ({ id: `code-${code}`, code, name, description: 'Sample words about this piece.', recommended });
    const intention = 'a calm place to come home to';
    const { viewing } = await studio.send('/api/admin/viewings', {
      status: 'sent', recipientName: 'Noa', intention, chart: {},
      data: {
        recipientName: 'Noa', subtitle: 'A handful of pieces I chose with you in mind.', pieces: [piece(11, 'Sol Star', true), piece(19, 'Solection'), piece(44, "Sophia's Orchestra")],
        recommendation: { intention, picks: [{ pieceId: 'code-11', reason: 'A sample reason, written for this person.' }], closing: 'Pick these up together, or one at a time.', signature: 'Adrian' },
      },
    });
    await go(viewing.publicUrlPath);
    await see('view-open', { 'For you': words('For Noa'), Pieces: page.locator('a[href="#piece-11"]') }, { settle: 2500 });
    const card = page.locator('#piece-11');
    const pick = card.getByRole('button', { name: 'Select' });
    await see('view-pick', { Select: pick }, { settle: 1500, show: pick });
    await pick.click();
    const why = words(/What I'd choose for you/);
    await see('view-ask', { Why: why, Chosen: button(/1 piece selected/), Ask: button(/Request these pieces/) }, { settle: 1500, show: why });
    await button(/Request these pieces/).click();
    await see('view-asked', { Received: button(/Request received/) }, { settle: 1200 });
  },
  'pay-for-piece': async ({ phone: get, register, studio }) => {
    const buyer = person('Noa', 'Lisbon');
    const work = await register('UL-114');
    const { preset } = await studio.send('/api/admin/payment-presets', { label: 'Bank transfer', method: 'bank', currency: 'USD', instructions: 'Sample instructions. Use the invoice number as the reference.', details: 'Sample account name\nSample account number', url: '', isDefault: true, isActive: true });
    const bill = {
      status: 'draft', clientName: buyer.name, clientEmail: buyer.email, clientLocation: 'Lisbon, Portugal', jobTitle: 'Sol Star', jobDescription: 'Universal Language 11, 58 cm. Sample price.', currency: 'USD',
      lineItems: [{ description: 'Sol Star', terms: '', amountCents: 110000 }, { description: 'Shipping', terms: '', amountCents: 10000 }],
      paymentSchedule: [{ label: 'Full payment', description: 'Due to begin the work.', dueTiming: 'Due today', amountCents: 120000 }],
      currentStepIndex: 0, shippingText: 'To Lisbon, Portugal', paymentPresetIds: [preset.id], paymentPresetId: preset.id, totalCents: 120000, dueTodayCents: 120000, notes: '', offerPaymentChoice: true,
    };
    const { invoice } = await studio.send('/api/admin/invoices', bill);
    const at = `/api/admin/invoices/${invoice.id}`;
    const { publicUrlPath } = await studio.send(`${at}/send`, {});
    // The studio notes each transfer when it reaches the bank. The site moves no money.
    const reached = (key) => studio.send(`${at}/mark-paid`, { paidCents: 60000, idempotencyKey: `playbook-${key}`, expectedCurrency: 'USD', expectedTotalCents: 120000 });
    const { page, go, see, button, field, words, sixNumbers } = await get();
    await go(publicUrlPath);
    await see('pay-open', { Piece: page.getByRole('heading', { name: 'Sol Star' }), Total: words('$1,200') }, { settle: 1500 });
    const due = words(/^Due today$/);
    const two = button('2 payments');
    const kept = page.waitForResponse((answer) => answer.url().endsWith('/plan') && answer.ok());
    await two.click();
    await kept;
    await page.reload(); // the choice has to hold when the link is opened again
    await see('pay-half', { Choose: page.getByRole('group', { name: 'Payment plan' }), Now: words(/Step 1/), Later: words(/Step 2/), Due: due }, { settle: 1500, show: words(/Step 2/) });
    const way = page.getByRole('heading', { name: 'Bank transfer' });
    await see('pay-how', { Way: way, Details: page.locator('.pay-details') }, { show: way });
    await reached('first-half');
    await page.reload();
    const balance = words('Balance due');
    await see('pay-waiting', { Paid: page.getByText('Paid', { exact: true }), Balance: balance }, { settle: 1500, show: balance });
    const { invoice: agreed } = await studio.read(at);
    await studio.send(at, { ...agreed, currentStepIndex: 1, dueTodayCents: 60000 }, 'put');
    await page.reload();
    await see('pay-rest', { Now: words(/Step 2/), Due: due, Way: way }, { settle: 1500, show: due });
    await reached('second-half');
    await page.reload();
    const paidInFull = page.getByRole('heading', { name: 'Paid in full' });
    await see('pay-done', { Paid: paidInFull, Next: words(/When it is on its way/) }, { settle: 1500, show: paidInFull });
    await studio.send(`${at}/delivery`, { carrier: 'Sample shipping company', trackingNumber: 'SAMPLE-0001', trackingUrl: 'https://example.com/track', insurance: 'insured', onItsWay: true });
    await page.reload();
    const home = button('It arrived');
    const hurt = button('It arrived damaged');
    await see('pay-arrives', { Where: words('See where it is'), Arrived: home }, { settle: 1500, show: home });
    await hurt.click();
    await page.getByLabel('What happened to it?').fill('Sample: one corner of the frame is cracked.');
    await see('pay-hurt', { What: page.getByLabel('What happened to it?'), Tell: button('Tell Adrian') }, { show: button('Tell Adrian') });
    await button('Back').click();
    await home.click();
    await page.getByRole('heading', { name: 'Arrived', exact: true }).waitFor();
    // The studio ties the paid invoice to its piece, and that makes the buyer's own link.
    const sale = `/api/admin/collector-sales/invoices/${invoice.id}`;
    const { invoice: paid } = await studio.read(sale);
    const { result } = await studio.send(sale, { revision: paid.revision, artworkId: 'UL-114', singleArtwork: true, edition: { kind: 'unique' }, saleDate: paid.paidDate, artworkPriceCents: 110000 });
    if (!result.invitation?.token) throw new Error(`no invitation for the buyer: ${JSON.stringify(result.invitation)}`);
    await go(`/qr/${work.publicCode}#invitation=${result.invitation.token}`);
    const accept = button(/Accept the invitation/i);
    await see('pay-invited', { Accept: accept }, { settle: 2000 });
    await accept.click();
    await page.getByLabel(/^Email/i).filter({ visible: true }).last().fill(buyer.email);
    await button(/Send code/i).click();
    const number = await sixNumbers(buyer.email);
    await page.waitForTimeout(800);
    await page.locator('input:visible').last().fill(number);
    await page.keyboard.press('Enter');
    await words(/^(tap|click) to go on$/i).waitFor();
    for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows']) {
      await words(head).waitFor({ timeout: 30000 });
      await button(/Continue/).click();
    }
    await button('Begin').click();
    await field('City').fill(buyer.city);
    await button(/^Continue$/i).click();
    await see('pay-yours', { Light: words(/You are Light/), Later: button('Later') }, { settle: 3000 });
  },
  commission: async ({ phone: get }) => {
    const { page, go, see, words, letterSaying } = await get();
    const pick = (text) => page.locator('button', { hasText: text }).filter({ visible: true }).first();
    await go('/commission');
    const path = page.getByText(/Select this path/i).last();
    await see('ask-two-ways', { Home: words(/Something for your home/), Choose: path }, { settle: 1500, show: path });
    await go('/commission/personal');
    await page.locator('textarea').first().fill('A quiet piece for the room where I sit in the morning.');
    await see('ask-dream', { Words: page.locator('textarea').first() }, { settle: 1500 });
    for (const one of ['Medium', 'Layered', 'Natural']) await pick(one).click();
    await see('ask-range', { Size: pick('Medium'), Detail: pick('Layered'), Finish: pick('Natural') }, { show: pick('Layered') });
    await page.locator('#q-name').fill('Maya Sample');
    await page.locator('#q-email').fill('maya@practice.invalid');
    await see('ask-you', { You: page.locator('#q-email'), Send: pick(/start the conversation/i) }, { show: page.locator('#q-email') });
    await pick(/start the conversation/i).click();
    await words(/conversation has begun/i).waitFor();
    // Not brought into view here: the page has to do that itself.
    await see('ask-sent', { Begun: words(/conversation has begun/i) }, { settle: 1500 });
    await letterSaying('maya@practice.invalid', /^Hello Maya Sample,\s+Your note has reached me/);
  },
  'writing-to-piece': async ({ phone: get }) => {
    const { page, go, see, words } = await get();
    await go('/writings/the-universal-language');
    await see('story-read', { Title: page.locator('h1').first() }, { settle: 2500 });
    const work = page.locator('main a[href^="/creations/doorways"]').filter({ visible: true }).first();
    await see('story-works', { Work: work }, { settle: 2000, show: work });
    await work.click();
    await page.waitForURL(/\/creations\/doorways/);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await clear(page);
    await see('story-piece', { Name: words('Doorways Of The Unknown') }, { settle: 1500 });
  },
  'for-my-place': async ({ phone: get }) => {
    const { page, go, see, button, way, words, letterSaying } = await get();
    await go('/commission');
    const path = page.locator('a[href$="/commission/spaces"]').filter({ visible: true }).first();
    await see('place-choose', { Place: path }, { settle: 1500, show: path });
    await go('/commission/spaces');
    await page.locator('#q-space').fill('A tea house by the river');
    await page.locator('#q-wall').fill('Six metres');
    await see('place-space', { Space: page.locator('#q-space'), Wall: page.locator('#q-wall') }, { show: page.locator('#q-space') });
    await page.locator('#q-name').fill('Mara Sample');
    await page.locator('#q-email').fill('mara@practice.invalid');
    const send = button(/start the conversation/i);
    await see('place-you', { You: page.locator('#q-email'), Send: send }, { show: page.locator('#q-email') });
    await send.click();
    await words(/conversation has begun/i).waitFor();
    await see('place-sent', { Begun: words(/conversation has begun/i) }, { settle: 1500 });
    await letterSaying('mara@practice.invalid', /^Hello Mara Sample,\s+Your note has reached me/);
  },
  'coming-back': async ({ phone: get, register }) => {
    const piece = await register('UL-109');
    const { page, go, see, keep, words } = await get();
    await keep(piece, person('Ivo', 'Lisbon'));
    await go('/account');
    const mine = page.locator('[data-your-piece]').filter({ visible: true }).first();
    await see('back-account', { Piece: mine }, { settle: 2500, show: mine });
    await mine.click();
    const lit = words(/a light in the Resonant Grid/);
    await lit.waitFor();
    await see('back-piece', { Light: lit, Add: words('Add to your piece') }, { settle: 3000 });
  },
  'nobody-handed-it': async ({ phone: get, register }) => {
    const piece = await register('UL-108');
    const first = await get();
    await first.keep(piece, person('Ada', 'Lisbon'));
    const next = await get();
    await next.underside(piece);
    const ask = next.button('Ask them');
    await ask.waitFor();
    await next.field('Your name').fill('Bo Sample');
    await next.field('Your email').fill('bo@practice.invalid');
    await next.see('alone-ask', { You: next.field('Your email'), Ask: ask }, { settle: 1500, show: ask });
    await ask.click();
    await next.field('The six numbers').waitFor();
    await next.field('The six numbers').fill(await next.sixNumbers('bo@practice.invalid'));
    await next.words(/We have written/).waitFor();
    await next.see('alone-wait', { Asked: next.words(/We have written/), Days: next.words(/thirty days/) }, { settle: 1500 });
  },
  // Sixty silent days: nobody answers for the keeper, and nobody else answers either.
  'keeper-gone': async ({ phone: get, register, studio, letters }) => {
    const piece = await register('UL-110');
    const parent = await get();
    await parent.keep(piece, person('Ruth', 'Lisbon'));
    await parent.keepWords('I put this where the morning finds it. Whoever has it next, sit with it before the house wakes.');
    const child = await get();
    await child.underside(piece);
    const ask = child.button('Ask them');
    await ask.waitFor();
    await child.field('Your name').fill('Theo Sample');
    await child.field('Your email').fill('theo@practice.invalid');
    await child.see('gone-ask', { You: child.field('Your email'), Ask: ask }, { settle: 1500, show: ask });
    await ask.click();
    await child.field('The six numbers').fill(await child.sixNumbers('theo@practice.invalid'));
    await child.words(/We have written/).waitFor();
    await studio.days(1, 31);
    await child.read(await child.letterSaying('theo@practice.invalid', /has not answered/));
    await child.see('gone-asking', { Asking: child.words(/We are still asking/), Day: child.words(/If nobody says no by/) });
    await studio.days(32, 63);
    const later = await get({ days: 63 });
    await later.read(await later.letterSaying('theo@practice.invalid', /You are the keeper of/));
    const open = later.way('Open the piece');
    await later.see('gone-yours', { Yours: later.words(/You are the keeper of/), Open: open }, { show: open });
    const link = new URL(await open.getAttribute('href'));
    await later.go(link.href.slice(link.origin.length));
    const email = later.field('Email');
    await email.fill('theo@practice.invalid');
    await later.see('gone-enter', { Email: email, Send: later.button('Send code') });
    const before = letters.filter((one) => one.to === 'theo@practice.invalid').length;
    await later.button('Send code').click();
    const numbers = await later.sixNumbers('theo@practice.invalid', before);
    await later.page.locator('input:visible').first().fill(numbers);
    await later.button('Sign in').click();
    const passed = later.button(/Passed to you with the piece/);
    await later.see('gone-open', { Passed: passed, Tend: later.button(/Add to your piece/) }, { settle: 2500, show: passed });
    await passed.click();
    await later.page.locator('[data-passed-words]').first().click();
    await later.see('gone-read', { Words: later.words(/Whoever has it next/) }, { settle: 2500 });
  },
  // The last step opens Lightweaver, which walks its own side (docs/playbook.md in that repository).
  'its-lights': async ({ phone: get, register, studio }) => {
    const piece = await register('UL-112');
    const keeper = await get();
    await keeper.keep(piece, person('Ines', 'Porto'));
    studio.lit(piece, 'Slow Ember', ['#ffb45c', '#c4532d', '#5b2a4e']);
    await keeper.page.reload();
    const door = keeper.page.getByTestId('piece-lights');
    const out = keeper.page.getByTestId('piece-light-out');
    await keeper.see('glow-open', { Door: door, Out: out }, { settle: 2500, show: door });
    const guest = await get();
    await guest.go(`/qr/${piece.publicCode}`);
    const help = guest.page.getByTestId('piece-light-out');
    await guest.see('glow-out', { Out: help }, { settle: 2500, show: help });
    for (const [link, start] of [[door, '#screen=pieces&'], [out, '#screen=help&'], [help, '#screen=help&']]) {
      const to = new URL(await link.getAttribute('href'));
      if (to.origin !== 'https://led.mandalacodes.com' || !to.hash.startsWith(start) || !to.hash.includes(piece.publicCode)) throw new Error(`a door to the lights leads to ${to.href}`);
      console.log(`leads to ${to.href}`);
    }
  },
  'claim-piece': async ({ phone: get, register }) => {
    const { page, go, see, button, field, words, whoAndWhere, sixNumbers, underside, bare } = await get();
    const writing = () => page.locator('textarea:visible').first();
    const keeper = person('Maya', 'Lisbon');
    const piece = await register('UL-102');
    await go(`/qr/${piece.publicCode}`);
    await see('scan-front', { 'The piece': words(/Doorways Of The Unknown/i), Begin: button('Begin') }, { settle: 2500 });
    await button('Begin').click();
    await field('The code').fill(bare(piece.ownershipCode));
    await see('enter-code', { 'The code': field('The code'), Unlock: button('Unlock') });
    await button('Unlock').click();
    await field('Your name').waitFor();
    await whoAndWhere(keeper);
    await see('who-and-where', { Name: field('Your name'), Email: field('Your email'), City: field('The city it lives in'), 'Light it': button('Light it'), Gift: button('This is a gift for someone') });
    await button('Light it').click();
    await see('six-numbers', { Numbers: field('The six numbers'), Again: button('Send them again') });
    await field('The six numbers').fill(await sixNumbers(keeper.email));
    for (const [id, head] of [['pull', 'You felt the pull'], ['grid', 'The resonant grid'], ['love', 'When you focus your love, it grows']]) {
      await see(id, { Words: words(head), 'Go on': words(/^(tap|click) to go on$/i) }, { settle: 5200 });
      await button(/Continue/).click();
    }
    await see('carries', { Words: words('It carries on'), Begin: button('Begin') }, { settle: 2200 });
    await button('Begin').click();
    await see('light', { Number: words(/You are Light/), Later: button('Later'), 'First words': button('Leave the first words') }, { settle: 3500 });
    await button('Leave the first words').click();
    await writing().fill('That this house stays a place people arrive at unannounced.');
    await see('first-words', { Words: writing(), 'Place it': button('Place it') });
    await button('Place it').click();
    await button('Place it, truly').click();
    await field(/date/i).fill('14 / 03 / 1984');
    await see('first-words-birth', { Birth: field(/date/i), 'Place it': button('Place it, truly') });
    await field(/time/i).fill('06:20');
    await field(/place/i).fill('Lisbon');
    await button('Place it, truly').click();
    await see('backup-email', { 'Backup email': field('Backup email'), Protect: button('Protect my piece'), Later: button('Later') });
    await button('Later').click();
    await see('its-page', { 'The piece': words(/Doorways Of The Unknown/i), 'Its light': button(/Add to your piece/), Add: button(/Add to your piece\s*Open/i), Words: words(/stays a place people arrive at/) }, { settle: 3000 });
    // The shortcut: a square on the underside carries the code, so the code screen is never seen.
    const other = await get();
    await other.underside(await register('UL-103'));
    await other.field('Your name').waitFor();
    console.log('walked  the underside square opens straight on name, email and city');
  },
  'pass-on': async ({ phone: get, register }) => {
    const piece = await register('UL-104');
    const giver = await get();
    await giver.keep(piece, person('Noor', 'Lisbon'));
    await giver.see('pass-open', { Pass: giver.button(/Passing it on/) }, { settle: 2000 });
    await giver.button(/Passing it on/).click();
    await giver.see('pass-together', { Private: giver.words('Destroy my private words'), Together: giver.button('We are together'), Later: giver.button('Not now') }, { settle: 1500 });
    await giver.button('We are together').click();
    await giver.see('pass-give', { 'Half an hour': giver.words(/next half hour/), Stop: giver.button('Stop, it is still mine') }, { settle: 1500 });
    const next = await get();
    await next.underside(piece);
    await next.field('Your name').waitFor();
    await next.whoAndWhere(person('Leo', 'Porto'));
    await next.see('pass-receive', { Given: next.words(/keeper is giving you/), Who: next.field('Your name'), 'Light it': next.button('Light it') });
    await next.button('Light it').click();
    await next.field('The six numbers').fill(await next.sixNumbers('leo@practice.invalid'));
    await next.fourScreens();
    await next.see('pass-theirs', { Number: next.words(/You are Light/) }, { settle: 3500 });
  },
  gift: async ({ phone: get, register }) => {
    const piece = await register('UL-105');
    const giver = await get();
    await giver.underside(piece);
    await giver.see('gift-choose', { Gift: giver.button('This is a gift for someone') });
    await giver.button('This is a gift for someone').click();
    await giver.page.locator('textarea').fill('I saw this and thought of your kitchen. Love, Ana.');
    await giver.see('gift-wishes', { Wishes: giver.page.locator('textarea'), Seal: giver.button('Seal your wishes') });
    await giver.button('Seal your wishes').click();
    await giver.see('gift-sealed', { Sealed: giver.words('Your wishes are sealed') }, { settle: 1500 });
    const next = await get();
    await next.underside(piece);
    await next.lightIt(person('Tom', 'Porto'));
    await next.see('gift-found', { Left: next.words(/Something was/), Open: next.button(/open them/i) }, { settle: 2200 });
    await next.button(/open them/i).click();
    await next.see('gift-read', { Words: next.words(/thought of your kitchen/) }, { settle: 2200 });
  },
  'join-again': async ({ phone: get, register, studio }) => {
    const { page, go, see, button, field, words, sixNumbers } = await get();
    const on = () => button(/^Continue$/i).click();
    await go('/door');
    await see('door-start', { On: button(/Continue|Begin/i) }, { settle: 1800 });
    for (let i = 0; i < 4; i += 1) { await button(/Continue|Begin/i).click(); await page.waitForTimeout(700); }
    await page.locator('input[type=file]').first().setInputFiles(HALLWAY);
    await see('door-photo', { On: button(/^Continue$/i) }, { settle: 1500 });
    await on();
    await field(/Its name/i).fill('The one in the hallway');
    await field(/Its size/i).fill('About 60 cm');
    await see('door-name', { Name: field(/Its name/i), Size: field(/Its size/i) });
    await on();
    await field(/^When/i).fill('2016');
    await field(/^Where/i).fill('A market in Ubud');
    await see('door-when', { When: field(/^When/i), Where: field(/^Where/i) });
    await on();
    await field(/City/i).fill('Lisbon');
    await see('door-city', { City: field(/City/i) });
    await on();
    await page.locator('textarea:visible').first().fill('It was the first thing we hung in the house.');
    await see('door-story', { Story: page.locator('textarea') });
    await on();
    await field(/Your name/i).fill('Sam Sample');
    await field(/Email/i).fill('sam@practice.invalid');
    await see('door-you', { Name: field(/Your name/i), Email: field(/Email/i) });
    await on();
    await see('door-send', { Show: words(/Show my photograph/), Send: button(/Send to Adrian/i) }, { show: button(/Send to Adrian/i) });
    await button(/Send to Adrian/i).click();
    await see('door-thanks', { Next: words(/link in his letter/) }, { settle: 2500 });
    // The studio's half, done here without its screens: a piece, and its letter.
    const piece = await register('UL-106');
    await studio.send('/api/admin/invitations', { keeperPieceId: piece.keeperPieceId, intendedRecipientEmail: 'sam@practice.invalid', expiresAt: new Date(Date.now() + 864e6).toISOString(), idempotencyKey: `playbook-${piece.publicCode}`, sendLetter: true, legacy: true });
    const letter = letters.filter((one) => one.to === 'sam@practice.invalid').at(-1);
    const link = /http:\/\/localhost[^\s"<]+/.exec(letter?.text ?? '')?.[0];
    if (!link) throw new Error('no invitation letter arrived');
    await page.goto(link);
    const accept = button(/Accept the invitation/i);
    await see('join-invited', { Accept: accept, 'Not mine': button(/not my piece/i) }, { settle: 2000 });
    await accept.click();
    const email = page.getByLabel(/^Email/i).filter({ visible: true }).last();
    await email.fill('sam@practice.invalid');
    await see('join-sign-in', { Email: email, Send: button(/Send code/i) }, { settle: 1200 });
    await button(/Send code/i).click();
    const number = await sixNumbers('sam@practice.invalid');
    await page.waitForTimeout(800);
    await page.locator('input:visible').last().fill(number);
    await page.keyboard.press('Enter');
    // The account arrives and that one yes is enough: the same short way as a scan.
    await see('join-true', { On: words(/^(tap|click) to go on$/i) }, { settle: 5200 });
    for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows']) {
      await words(head).waitFor({ timeout: 30000 });
      await button(/Continue/).click();
    }
    await button('Begin').click();
    await field('City').fill('Lisbon');
    await see('join-city', { City: field('City'), On: button(/^Continue$/i) });
    await button(/^Continue$/i).click();
    await see('join-light', { Light: words(/You are (Light|Legacy)/), Words: button(/Leave the first words/i), Later: button('Later') }, { settle: 3000 });
  },
  'guest-words': async ({ phone: get, register }) => {
    const piece = await register('UL-107');
    const keeper = await get();
    await keeper.keep(piece, person('Ola', 'Lisbon'));
    await keeper.openFire(piece);
    const before = await get();
    await before.guestWas(piece, 'Tom', 'It was raining, and this kept me company.');
    const { page, go, see, button, field, words, toTheFire, holdToGive } = await get();
    await go(`/wall/${piece.publicCode}?here`);
    await see('guest-found', { On: words(/^(tap|click) to go on$/i), Skip: words(/Skip to its fire/i) }, { settle: 1500 });
    await toTheFire(piece);
    const reply = page.locator('#found-answer');
    await reply.fill('It kept me company too.');
    await see('guest-answer', { Before: words(/It was raining/), Reply: reply, Send: page.locator('[data-found-answer-send]') }, { settle: 1500 });
    await page.locator('[data-found-answer-send]').click();
    const text = page.locator('#found-words');
    await text.fill('It stopped me in the hallway. I stayed a while.');
    await see('guest-write', { Words: text, On: page.locator('[data-found-next]') }, { settle: 1200 });
    await page.locator('[data-found-next]').click();
    await field(/first name/).fill('Ines');
    await see('guest-sign', { Name: field(/first name/), Shown: words(/shown with this piece/), Give: button(/Give them to the piece/i) });
    await button(/Give them to the piece/i).click();
    await see('guest-hold', { Hold: words(/Hold to give it/i) }, { settle: 2500 });
    await holdToGive();
    await page.waitForTimeout(6000);
    await see('guest-given', { Words: words(/It stopped me in the hallway/) });
  },
  'words-from-anywhere': async ({ phone: get }) => {
    const side = '/creations/doorways-of-the-unknown-48?side=words';
    const leave = async ({ page }, said, name) => {
      await page.locator('[data-words-field]').fill(said);
      await page.locator('[data-words-name]').fill(name);
      await page.locator('[data-words-form] button[type=submit]').click();
      await page.locator('[data-words-form] [role=status]').waitFor();
    };
    const before = await get();
    await before.go(side);
    await leave(before, 'I keep coming back to this one.', 'Tom');
    const me = await get();
    const { page, go, see } = me;
    await go(side.split('?')[0]);
    const tab = page.getByRole('tab', { name: 'Its words' });
    await see('any-open', { Tab: tab }, { settle: 3500, show: tab });
    await tab.click();
    const field = page.locator('[data-words-field]');
    await field.waitFor();
    await page.locator('[data-words-pick=anywhere]').click();
    await see('any-read', { Layers: page.locator('.v2-words-pick'), Theirs: page.locator('[data-words-layer=anywhere] [data-words-post]').first() }, { settle: 2000, show: page.locator('.v2-words-pick') });
    await field.fill('So do I. It is the light in the middle.');
    await page.locator('[data-words-name]').fill('Ines');
    const send = page.locator('[data-words-form] button[type=submit]');
    await see('any-answer', { To: page.locator('[data-words-to]'), Reply: field, Send: send }, { settle: 1200, show: field });
    await send.click();
    await page.locator('[data-words-form=own]').waitFor();
    await leave(me, 'I want my home to feel like this.', 'Ines');
    const mine = page.locator('[data-words-layer=anywhere]').getByText('I want my home to feel like this.');
    await see('any-left', { Yours: mine }, { settle: 2000, show: mine });
  },
  'behind-my-card': async ({ phone: get }) => {
    const { page, go, see, words } = await get();
    await go('/creations/doorways-of-the-unknown-48?from=mandalacodes&card=48');
    await see('card-piece', { 'The piece': words('Doorways Of The Unknown'), Back: words('Your reading') }, { settle: 2500 });
    await page.locator('[data-side-tab=card]').click();
    const home = page.locator('[data-card-link=return]');
    await home.waitFor();
    await see('card-return', { Turn: page.locator('[data-side-tab=card]'), Return: home }, { settle: 1800, show: home });
  },
};

mkdirSync(OUT, { recursive: true });
const also = arg('also') ? (await import(pathToFileURL(path.resolve(arg('also'))).href)).default : {};
const all = { ...JOURNEYS, ...also };
const wanted = arg('only')?.split(',') ?? Object.keys(all);
const site = await open();
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const walked = {};
let failed = 0;
try {
  const studio = await openStudio(browser);
  // One piece at a time: the registry writes a chain.
  let line = Promise.resolve();
  const register = (id) => { const next = line.then(() => studio.register(id)); line = next.catch(() => {}); return next; };
  const walk = async (id) => {
    const steps = [];
    const phones = [];
    const errors = new Set();
    try {
      await all[id]({
        studio, register, letters, person, hallway: HALLWAY,
        phone: async (options) => {
          const one = await phone(browser, OUT, steps, options);
          one.page.on('pageerror', (error) => errors.add(error.message));
          phones.push(one);
          return one;
        },
      });
      walked[id] = { walked: new Date().toISOString().slice(0, 10), steps };
      console.log(`DONE    ${id}${errors.size ? `, page errors: ${[...errors].join(' | ')}` : ''}`);
    } catch (error) {
      failed += 1;
      const at = phones.at(-1)?.page;
      await at?.screenshot({ path: path.join(OUT, `stopped-${id}.jpg`), type: 'jpeg' }).catch(() => {});
      console.error(`STOPPED ${id} after ${steps.at(-1)?.id}: ${error.message.split('\n').slice(0, 3).join(' ')}\n        ${(await at?.locator('body').innerText().catch(() => '') ?? '').replace(/\s*\n\s*/g, ' / ').slice(0, 500)}`);
    } finally {
      for (const one of phones) await one.context.close();
    }
  };
  // A walk that moves the calendar goes last, so its daily run writes no letters into the others.
  const later = wanted.filter((id) => CALENDAR.has(id));
  const queue = wanted.filter((id) => !CALENDAR.has(id));
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await walk(queue.shift()); }));
  for (const id of later) await walk(id);
} finally {
  await browser.close();
  site.close();
}
const file = path.join(OUT, 'steps.json');
const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).journeys ?? {} : {};
writeFileSync(file, `${JSON.stringify({ screen: SCREEN, journeys: { ...before, ...walked } }, null, 2)}\n`);
if (missing.size) console.log(`pictures this repository does not hold: ${[...missing].join(', ')}`);
process.exitCode = failed ? 1 : 0;
