import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StaffList from './StaffList';
import InquiriesList from './InquiriesList';
import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * People and pieces (/admin/people): read only. Who keeps which plate, how
 * many intentions and dreams they have written, and for every plate whether a
 * light is recorded and whether its keeper has hidden it. Reads
 * functions/api/admin/people.js. The staff list below them is its own
 * component (StaffList), reading functions/api/admin/staff.js.
 */

interface PersonPiece { publicCode: string; artworkId: string; title: string }
interface Person {
  id: string;
  name: string | null;
  email: string | null;
  pieces: PersonPiece[];
  intentions: number;
  dreams: number;
}
interface PieceRow {
  publicCode: string;
  artworkId: string;
  editionNumber: number;
  title: string;
  keeper: { id: string; name: string | null; email: string | null } | null;
  light: { name: string; hidden: boolean } | null;
}
interface Payload {
  ok: boolean;
  people?: Person[];
  pieces?: PieceRow[];
  truncated?: { people: boolean; pieces: boolean };
  limits?: { people: number; pieces: number };
}

const personName = (p: { name: string | null; email: string | null }) => p.name || p.email || 'Unnamed';

const PeopleAndPieces: React.FC = () => {
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [data, setData] = useState<Payload | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/people', { cache: 'no-store' })
      .then(async (response) => {
        const body = (await response.json()) as Payload;
        if (!active) return;
        if (response.ok && body.ok) {
          setData(body);
          setState('ready');
        } else setState('failed');
      })
      .catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, []);

  const people = data?.people ?? [];
  const pieces = data?.pieces ?? [];

  return (
    <AdminPage width="wide">
      <AdminPageHeader
        title="People and pieces"
        description="Who keeps which piece, and what light each one holds."
      />
      <StaffList />
      <InquiriesList />
      {state === 'loading' && <p className="font-body text-sm text-[#b3aa9d]" role="status">Loading.</p>}
      {state === 'failed' && <AdminAlert tone="error">This could not be read right now.</AdminAlert>}
      {state === 'ready' && (
        <>
          <AdminSection title="People">
            {data?.truncated?.people && (
              <p className="font-body text-sm text-[#b3aa9d]">Showing the first {data.limits?.people}.</p>
            )}
            {people.length === 0 ? (
              <AdminEmptyState title="No one yet" description="No one keeps a piece or has written to one." />
            ) : (
              <ul className="divide-y divide-wood-200" data-testid="admin-people">
                {people.map((person) => (
                  <li key={person.id} className="py-3">
                    <p className="font-body text-base font-semibold text-[#e6ded2]">
                      {personName(person)}
                      {person.name && person.email && (
                        <span className="font-normal text-[#b3aa9d]"> · {person.email}</span>
                      )}
                    </p>
                    <p className="font-body text-sm text-[#b3aa9d]">
                      {person.pieces.length === 0 ? 'No piece kept' : (
                        person.pieces.map((piece, index) => (
                          <React.Fragment key={piece.publicCode}>
                            {index > 0 && ', '}
                            <Link className="text-[#c9a46a] underline" to={`/admin/artworks/${encodeURIComponent(piece.artworkId)}`}>
                              {piece.title}
                            </Link>
                            {' '}<span className="font-tabular">{piece.publicCode}</span>
                          </React.Fragment>
                        ))
                      )}
                      {' · '}{person.intentions} {person.intentions === 1 ? 'intention' : 'intentions'}
                      {' · '}{person.dreams} {person.dreams === 1 ? 'dream' : 'dreams'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
          <AdminSection title="Pieces">
            {data?.truncated?.pieces && (
              <p className="font-body text-sm text-[#b3aa9d]">Showing the first {data.limits?.pieces}.</p>
            )}
            {pieces.length === 0 ? (
              <AdminEmptyState title="No pieces yet" description="No plate has been issued." />
            ) : (
              <ul className="divide-y divide-wood-200" data-testid="admin-pieces">
                {pieces.map((piece) => (
                  <li key={piece.publicCode} className="grid gap-1 py-3 sm:grid-cols-[minmax(10rem,1fr)_1fr_1fr] sm:gap-4">
                    <p className="font-body text-base text-[#e6ded2]">
                      <Link className="text-[#c9a46a] underline" to={`/admin/artworks/${encodeURIComponent(piece.artworkId)}`}>
                        {piece.title}
                      </Link>
                      <span className="block font-tabular text-sm text-[#b3aa9d]">{piece.publicCode}</span>
                    </p>
                    <p className="font-body text-sm text-[#d0c7ba]">
                      {piece.keeper ? personName(piece.keeper) : 'At the studio'}
                    </p>
                    <p className="font-body text-sm text-[#d0c7ba]">
                      {piece.light
                        ? `${piece.light.name}${piece.light.hidden ? ' · hidden by its keeper' : ''}`
                        : 'No light recorded'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </>
      )}
    </AdminPage>
  );
};

export default PeopleAndPieces;
