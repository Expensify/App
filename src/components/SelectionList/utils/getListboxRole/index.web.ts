import CONST from '@src/CONST';

import type {GetListboxRole} from './types';

// React Native's Role type has no 'listbox', so the lists pass this value to accessibilityRole on web
const getListboxRole: GetListboxRole = (canSelectMultiple) => (!canSelectMultiple ? CONST.ROLE.LISTBOX : undefined);

// eslint-disable-next-line import/prefer-default-export
export {getListboxRole};
