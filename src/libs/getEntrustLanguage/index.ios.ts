import type GetEntrustLanguage from './types';

import mapLocaleToEntrustLanguage from './mapLocaleToEntrustLanguage';

// The iOS SDK names Simplified Chinese by script, not by region like Android
const SIMPLIFIED_CHINESE_LANGUAGE = 'zh_Hans';

const getEntrustLanguage: GetEntrustLanguage = (locale) => mapLocaleToEntrustLanguage(locale, SIMPLIFIED_CHINESE_LANGUAGE);

export default getEntrustLanguage;
