/** The program inside open-the-private-records.html. It never uses the network. */
import { openCustodyEnvelope } from '../../utils/custodyEnvelope';
import { lockedHeader, openDatabase, openFile, type CopyKey } from '../../utils/wholeCopy';
import { $, button, make, save, say, showDatabase } from './opener-shared';

$<HTMLInputElement>('show').addEventListener('change', (event) => {
  $<HTMLInputElement>('words').type = (event.target as HTMLInputElement).checked ? 'text' : 'password';
});

$<HTMLFormElement>('open').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('found').replaceChildren();
  if (!globalThis.crypto?.subtle) { say('This browser cannot open locked files from a folder. Try Chrome or Firefox.'); return; }
  say('Opening. This takes a few seconds.');
  let key: CopyKey;
  try {
    const envelope = JSON.parse(await $<HTMLInputElement>('envelope').files![0].text());
    const typed = $<HTMLInputElement>('words').value.trim();
    // As typed first; then without the capitals and double spaces a hand or a phone adds.
    const keys = await openCustodyEnvelope({ passphrase: typed, envelope })
      .catch(() => openCustodyEnvelope({ passphrase: typed.toLowerCase().split(/\s+/).join(' '), envelope }));
    key = { key: keys.registryRecoveryExportKeyB64, keyId: keys.registryRecoveryExportKeyId };
  } catch {
    say('The envelope did not open. Check each word against the paper, and that the file is custody-envelope.json.');
    return;
  }
  let opened = 0;
  const failed: string[] = [];
  for (const file of $<HTMLInputElement>('locked').files!) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (lockedHeader(bytes).header.what === 'database') showDatabase(await openDatabase(bytes, key));
      else {
        const inside = await openFile(bytes, key);
        const line = make('p', `${inside.key} `);
        line.style.overflowWrap = 'anywhere';
        line.append(button('Save', () => save(inside.key.split('/').pop() || 'file', inside.bytes as unknown as BlobPart, inside.type)));
        $('found').append(line);
      }
      opened += 1;
    } catch (error) {
      failed.push((error as Error).message === 'copy_other_key'
        ? `${file.name} was locked with a different key. Look for another custody-envelope.json, made around the same time.`
        : (error as Error).message === 'not_a_locked_copy' ? `${file.name} is not one of the locked files.` : `${file.name} is damaged. Try the one from the day before.`);
    }
  }
  say([opened ? `Opened ${opened} ${opened === 1 ? 'file' : 'files'}.` : '', ...failed].filter(Boolean).join(' '));
});
