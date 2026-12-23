import type {GetItemRole} from './types';

const getItemRole: GetItemRole = (role, isSelectableOption) => (isSelectableOption ? 'option' : role);

// eslint-disable-next-line hosted/prefer-default-export
export {getItemRole};
