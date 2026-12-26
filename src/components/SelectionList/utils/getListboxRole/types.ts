import type CONST from '@src/CONST';

type GetListboxRole = (canSelectMultiple: boolean) => typeof CONST.ROLE.LISTBOX | undefined;

// eslint-disable-next-line import/prefer-default-export
export type {GetListboxRole};
