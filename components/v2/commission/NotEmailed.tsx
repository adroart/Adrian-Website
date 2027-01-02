import React from 'react';

/** Said instead of "on its way" when a request is kept but its email did not go out. The live page's own words (components/Inquire.tsx). */
const NotEmailed: React.FC<{ mailto: string }> = ({ mailto }) => (
  <p className="v2c-read" data-not-emailed>
    Your request is saved, but the email to the studio did not go through.{' '}
    <a href={mailto} className="v2-link">Please send it by email too</a>, so it is seen.
  </p>
);

export default NotEmailed;
