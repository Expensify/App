import type {GetSelectableState} from './types';

const getSelectableState: GetSelectableState = (isSelected) => ({selected: isSelected});

// eslint-disable-next-line hosted/prefer-default-export
export {getSelectableState};
