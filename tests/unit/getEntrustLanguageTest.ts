import getEntrustLanguage from '@libs/getEntrustLanguage';
import mapLocaleToEntrustLanguage from '@libs/getEntrustLanguage/mapLocaleToEntrustLanguage';

import CONST from '@src/CONST';
import type {Locale} from '@src/CONST/LOCALES';

const SIMPLIFIED_CHINESE_LANGUAGE = 'zh_test';

describe('mapLocaleToEntrustLanguage', () => {
    it.each<[Locale, string]>([
        [CONST.LOCALES.EN, 'en_US'],
        [CONST.LOCALES.ES, 'es'],
        [CONST.LOCALES.FR, 'fr'],
        [CONST.LOCALES.DE, 'de'],
        [CONST.LOCALES.EL, 'el'],
        [CONST.LOCALES.IT, 'it'],
        [CONST.LOCALES.JA, 'ja'],
        [CONST.LOCALES.NL, 'nl'],
        [CONST.LOCALES.PL, 'pl'],
        [CONST.LOCALES.PT_BR, 'pt_BR'],
    ])('maps %s to the Entrust language %s', (locale, expectedLanguage) => {
        // Given a locale the user picked in Expensify, which the SDK must show instead of the device language
        // When it is converted for the Entrust SDK
        const language = mapLocaleToEntrustLanguage(locale, SIMPLIFIED_CHINESE_LANGUAGE);

        // Then the SDK gets a code from Entrust's supported list, so it doesn't fall back to English
        expect(language).toBe(expectedLanguage);
    });

    it('uses the code the platform passes for Simplified Chinese', () => {
        // Given the Simplified Chinese locale, whose Entrust code is different on iOS and Android
        // When it is converted with a platform's code
        const language = mapLocaleToEntrustLanguage(CONST.LOCALES.ZH_HANS, SIMPLIFIED_CHINESE_LANGUAGE);

        // Then that platform's code is used
        expect(language).toBe(SIMPLIFIED_CHINESE_LANGUAGE);
    });

    it('uses English when the locale has not loaded yet', () => {
        // Given no preferred locale, which happens before the locale NVP has loaded
        // When it is converted for the Entrust SDK
        const language = mapLocaleToEntrustLanguage(undefined, SIMPLIFIED_CHINESE_LANGUAGE);

        // Then the SDK gets English, the app's default, rather than following the device language
        expect(language).toBe('en_US');
    });
});

describe('getEntrustLanguage (iOS)', () => {
    it('names Simplified Chinese by script', () => {
        // Given the Simplified Chinese locale on iOS, which Jest resolves by default
        // When it is converted for the Entrust SDK
        const language = getEntrustLanguage(CONST.LOCALES.ZH_HANS);

        // Then the iOS SDK gets the script-based code it recognizes, not Android's region-based one
        expect(language).toBe('zh_Hans');
    });
});
