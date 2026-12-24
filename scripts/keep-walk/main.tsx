/**
 * The walkable copy of keeping a piece, asking someone onto it, and passing it
 * on (canon G71 to G74):
 * the site's own screens over a pretend registry, with a strip at the foot
 * that stands in for the scan, the inbox and the second person's phone.
 *
 *   node scripts/build-collector-prototype.mjs keep-walk.html --from=keep-walk
 */
import { onChange, PUBLIC_CODE, thirtyDaysPass, UNDERSIDE, world, type Letter, type Phone } from './registry';
import React, { useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource/cormorant-garamond/latin-300.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/lora/latin-400.css';
import '@fontsource/karla/latin-400.css';
import '@fontsource/karla/latin-700.css';

import { captureKeepArrival } from '../../components/collector/keepIt/arrival';
import KeepAnswerPage from '../../components/collector/keepIt/KeepAnswerPage';
import { CollectorStyles } from '../../components/collector/styles';
import { WiredByCode } from '../../components/collector/wired';
import { AccountProvider } from '../../lib/account/AccountProvider';
import { authClient } from '../../lib/account/authClient';

const arrive = (hash: string, search = '') => captureKeepArrival(
  { hash, search, pathname: '/' }, { state: null, replaceState: () => {} },
);
const PHONES: [Phone, string][] = [['first', 'Your phone'], ['next', 'Someone else’s phone']];

const Walk: React.FC = () => {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  onChange(redraw);
  const [page, setPage] = useState({ key: 0, answer: false });
  const [reading, setReading] = useState(false);
  const show = (answer = false) => {
    setPage(({ key }) => ({ key: key + 1, answer }));
    setReading(false);
  };
  const letters = world.letters.filter(letter => letter.phone === world.phone || letter.phone === 'adrian');
  const open = (letter: Letter) => {
    const { token, join } = letter.open ?? {};
    if (token) arrive(`#answer=${token}`);
    if (join) arrive(`#join=${join}`);
    show(Boolean(token || join));
  };

  return (
    <>
      <main id="stage">
        <CollectorStyles />
        <div className="collector-root" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} {...(reading ? { inert: '' } : {})}>
          {page.answer ? <KeepAnswerPage key={page.key} /> : <WiredByCode key={page.key} publicCode={PUBLIC_CODE} />}
        </div>
        {reading && (
          <section id="letters" aria-label="Letters">
            <h1>Letters</h1>
            {letters.length === 0 && <p>Nothing has come to this phone yet.</p>}
            {letters.map(letter => (
              <article className="letter" key={letter.id}>
                <small>To {letter.to}</small>
                <h2>{letter.head}</h2>
                <p>{letter.body}</p>
                {letter.open && <button type="button" onClick={() => open(letter)}>{letter.open.label}</button>}
              </article>
            ))}
          </section>
        )}
      </main>
      <nav id="strip" aria-label="Practice controls">
        <div>
          {PHONES.map(([phone, label]) => (
            <button key={phone} type="button" aria-pressed={world.phone === phone} onClick={() => {
              world.phone = phone;
              authClient.$store.notify('$sessionSignal');
              show();
            }}>{label}</button>
          ))}
        </div>
        <div>
          <button type="button" onClick={() => show()}>Scan the front</button>
          <button type="button" onClick={() => { arrive(`#${UNDERSIDE}`, `?instance=${PUBLIC_CODE}`); show(); }}>Scan underside</button>
          {world.asking && <button type="button" onClick={thirtyDaysPass}>30 days pass</button>}
          <button type="button" aria-pressed={reading} onClick={() => setReading(now => !now)}>
            {reading ? 'Close' : `Letters (${letters.length})`}
          </button>
        </div>
      </nav>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<AccountProvider><Walk /></AccountProvider>);
