import type CONST from '@src/CONST';

type GetListboxRole = (canSelectMultiple: boolean) => typeof CONST.ROLE.LISTBOX | undefined;

// eslint-disable-next-line hosted/prefer-default-export
export type {GetListboxRole};
