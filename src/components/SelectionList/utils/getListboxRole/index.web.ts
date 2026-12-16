import CONST from '@src/CONST';

import type {Role} from 'react-native';

import type {GetListboxRole} from './types';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Native's Role union omits 'listbox', which react-native-web renders on the DOM element
const getListboxRole: GetListboxRole = (canSelectMultiple) => (!canSelectMultiple ? (CONST.ROLE.LISTBOX as Role) : undefined);

// eslint-disable-next-line import/prefer-default-export
export {getListboxRole};
