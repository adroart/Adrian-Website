import React from 'react';

import { CREATION_ITEMS, type CreationItem } from './creationList';
import { isPreview } from './isPreview';

/**
 * A part that waits for content. On the v2 preview it is a thin outline that
 * says what goes here and which creation list item unlocks it. Anywhere else it
 * renders nothing: a part with no content is absent, never an empty box.
 */
const Placeholder: React.FC<{
  items: CreationItem[];
  what: string;
  className?: string;
  /** Height of the outline, as a Tailwind class. */
  size?: string;
  children?: React.ReactNode;
}> = ({ items, what, className = '', size = 'min-h-40', children }) => {
  if (!isPreview()) return null;
  return (
    <div
      className={`v2-placeholder flex flex-col items-center justify-center gap-2 p-5 text-center ${size} ${className}`}
      data-placeholder={items.join(' ')}
      role="note"
    >
      <p className="v2-data">Preview placeholder · {items.join(', ')}</p>
      <p className="font-body text-sm max-w-[40ch]">{what}</p>
      <p className="font-body text-xs">
        Waiting for {items.map((id) => `${id} ${CREATION_ITEMS[id].toLowerCase()}`).join(' and ')}
      </p>
      {children}
    </div>
  );
};

export default Placeholder;
