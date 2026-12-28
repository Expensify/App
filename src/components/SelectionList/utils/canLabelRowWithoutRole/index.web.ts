import type CanLabelRowWithoutRole from './types';

// ARIA doesn't allow a name on an element with no role, so a row without a role is read from its text
const canLabelRowWithoutRole: CanLabelRowWithoutRole = () => false;

export default canLabelRowWithoutRole;
