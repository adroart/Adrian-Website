import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { MAKING_PATH } from '../../../data/v2/making';

/**
 * The making is not a page for every piece (P33): it is one process he lets
 * people see into, at /making. A piece's old making address goes there, at the
 * same step.
 */
const PieceMakingPage: React.FC = () => {
  const location = useLocation();
  return <Navigate to={`${MAKING_PATH}${location.hash}`} replace />;
};

export default PieceMakingPage;
