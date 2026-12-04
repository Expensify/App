import type GetEntrustLanguage from './types';

import mapLocaleToEntrustLanguage from './mapLocaleToEntrustLanguage';

// The Android SDK names Simplified Chinese by region. Web doesn't use the Entrust SDK, so it shares this variant.
const SIMPLIFIED_CHINESE_LANGUAGE = 'zh_CN';

const getEntrustLanguage: GetEntrustLanguage = (locale) => mapLocaleToEntrustLanguage(locale, SIMPLIFIED_CHINESE_LANGUAGE);

export default getEntrustLanguage;
