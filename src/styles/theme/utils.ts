import {getObjectKeys, hasOwnKey} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type Theme = ValueOf<typeof CONST.THEME>;
type BaseTheme = typeof CONST.THEME.LIGHT | typeof CONST.THEME.DARK | typeof CONST.THEME.SYSTEM;

const CONTRAST_TO_BASE = {
    [CONST.THEME.LIGHT_CONTRAST]: CONST.THEME.LIGHT,
    [CONST.THEME.DARK_CONTRAST]: CONST.THEME.DARK,
    [CONST.THEME.SYSTEM_CONTRAST]: CONST.THEME.SYSTEM,
} as const satisfies Record<Exclude<Theme, BaseTheme>, BaseTheme>;

const CONTRAST_THEMES = getObjectKeys(CONTRAST_TO_BASE);
const BASE_TO_CONTRAST = new Map<string, Theme>(CONTRAST_THEMES.map((contrast) => [CONTRAST_TO_BASE[contrast], contrast]));
const HIGH_CONTRAST_THEMES = new Set<string>(CONTRAST_THEMES);

function getBaseTheme(theme: Theme): BaseTheme {
    return hasOwnKey(CONTRAST_TO_BASE, theme) ? CONTRAST_TO_BASE[theme] : theme;
}

function getContrastTheme(theme: Theme): Theme {
    return BASE_TO_CONTRAST.get(theme) ?? theme;
}

function isHighContrastTheme(theme: Theme): boolean {
    return HIGH_CONTRAST_THEMES.has(theme);
}

export {getBaseTheme, getContrastTheme, isHighContrastTheme};
