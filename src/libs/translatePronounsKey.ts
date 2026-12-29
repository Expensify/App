import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import IntlStore from '@src/languages/IntlStore';

/**
 * Translates a saved pronouns key (the saved value without CONST.PRONOUNS.PREFIX).
 * A key with no translation shows its path, like translate() does for a missing phrase in production.
 */
function translatePronounsKey(translate: LocalizedTranslate, pronounsKey: string): string {
    const pronounsTranslationPath = `pronouns.${pronounsKey}`;
    return IntlStore.hasTranslation(pronounsTranslationPath) ? translate(pronounsTranslationPath) : pronounsTranslationPath;
}

export default translatePronounsKey;
