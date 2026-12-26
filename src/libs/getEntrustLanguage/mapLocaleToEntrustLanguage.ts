/**
 * Maps the user's Expensify locale to a language code the Entrust identity verification SDK accepts. Without one, the SDK
 * uses the device language, so a user who picked a different language in Expensify would see the verification flow in another language.
 * The codes come from Entrust's list of supported languages: https://documentation.identity.entrust.com/sdk/sdk-customization/
 */
import CONST from '@src/CONST';
import type {Locale} from '@src/CONST/LOCALES';

/**
 * @param simplifiedChineseLanguage - Entrust's code for Simplified Chinese, which is different on iOS and Android
 */
function mapLocaleToEntrustLanguage(locale: Locale | undefined, simplifiedChineseLanguage: string): string {
    const entrustLanguages: Record<Locale, string> = {
        // Entrust has no plain `en`, and `en_US` is the language it falls back to
        [CONST.LOCALES.EN]: 'en_US',
        // Plain `es` is Spain Spanish, matching the `es_ES` the web Onfido SDK gets
        [CONST.LOCALES.ES]: 'es',
        [CONST.LOCALES.FR]: 'fr',
        [CONST.LOCALES.DE]: 'de',
        [CONST.LOCALES.EL]: 'el',
        [CONST.LOCALES.IT]: 'it',
        [CONST.LOCALES.JA]: 'ja',
        [CONST.LOCALES.NL]: 'nl',
        [CONST.LOCALES.PL]: 'pl',
        [CONST.LOCALES.PT_BR]: 'pt_BR',
        [CONST.LOCALES.ZH_HANS]: simplifiedChineseLanguage,
    };

    return entrustLanguages[locale ?? CONST.LOCALES.DEFAULT];
}

export default mapLocaleToEntrustLanguage;
