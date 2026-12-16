import React from 'react';
import { Link } from 'react-router-dom';

import { DOOR_COPY } from './copy';

/**
 * "Do you live with one of these?" (canon/why/totality.md 8.3; framework C32,
 * awaiting Adrian's approval). One quiet line to the door, on a piece page and
 * the Atlas. With a work, the door opens with that piece already chosen.
 */
const DoorInvite: React.FC<{ workId?: string; className?: string }> = ({ workId, className = '' }) => (
  <p className={`v2-data text-v2-ink-muted ${className}`} data-door-invite>
    <Link to={workId ? `/door?piece=${encodeURIComponent(workId)}` : '/door'} className="underline underline-offset-4 hover:text-v2-ink">
      {DOOR_COPY.invite}
    </Link>
  </p>
);

export default DoorInvite;
