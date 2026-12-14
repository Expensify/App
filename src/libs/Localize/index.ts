import Log from '@libs/Log';
import memoize from '@libs/memoize';
import type {MessageElementBase, MessageTextElement} from '@libs/MessageElement';
import {isRecord} from '@libs/ObjectUtils';

import Config from '@src/CONFIG';
import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {PluralForm, TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {Locale} from '@src/types/onyx';

import * as RNLocalize from 'react-native-localize';

// Note: these Intl instances are created lazily, per locale, rather than at the top level of the file. Two reasons:
// Intl is polyfilled, so touching it upon import would run before the polyfill is installed and barf; and an Intl
// instance resolves its locale at construction, so one built before that locale's polyfill data has loaded is stuck
// formatting in English for the lifetime of the app. Going through IntlStore.getCurrentLocale() avoids that, because
// IntlStore only sets the current locale once every loader for it (translations, date-fns, Intl data) has resolved.
const createConjunctionListFormat = (locale: Locale): Intl.ListFormat => new Intl.ListFormat(locale, {style: 'long', type: 'conjunction'});
const memoizedCreateConjunctionListFormat = memoize(createConjunctionListFormat);

const createPluralRules = (locale: Locale): Intl.PluralRules => new Intl.PluralRules(locale);
const memoizedCreatePluralRules = memoize(createPluralRules);

/**
 * Helper function to get the translated string for given
 * locale and phrase. This function is used to avoid
 * duplicate code in getTranslatedPhrase and translate functions.
 *
 * This function first checks if the phrase is already translated
 * and in the cache, it returns the translated value from the cache.
 *
 * If the phrase is not translated, it checks if the phrase is
 * available in the given locale. If it is, it translates the
 * phrase and stores the translated value in the cache and returns
 * the translated value.
 */
function getTranslatedPhrase<TKey extends TranslationPaths>(language: Locale, phraseKey: TKey, ...parameters: TranslationParameters<TKey>): string | null {
    const translatedPhrase = IntlStore.get(phraseKey, language);

    if (translatedPhrase) {
        if (typeof translatedPhrase === 'function') {
            /**
             * If the result of `translatedPhrase` is an object, check if it contains the 'count' parameter
             * to handle pluralization logic.
             * Alternatively, before evaluating the translated result, we can check if the 'count' parameter
             * exists in the passed parameters.
             */
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- TypeScript cannot match the translation function of a generic key to that key's parameters
            const translateFunction = translatedPhrase as unknown as (...parameters: TranslationParameters<TKey>) => string | PluralForm;
            const translateResult = translateFunction(...parameters);

            if (typeof translateResult === 'string') {
                return translateResult;
            }

            const phraseObject: unknown = parameters[0];
            const count = isRecord(phraseObject) ? phraseObject.count : undefined;
            if (typeof count !== 'number') {
                throw new Error(`Invalid plural form for '${phraseKey}'`);
            }

            const pluralRule = memoizedCreatePluralRules(language).select(count);

            const pluralResult = translateResult[pluralRule];
            if (pluralResult) {
                if (typeof pluralResult === 'string') {
                    return pluralResult;
                }

                return pluralResult(count);
            }

            if (typeof translateResult.other === 'string') {
                return translateResult.other;
            }

            return translateResult.other(count);
        }

        return translatedPhrase;
    }

    Log.alert(`${phraseKey} was not found in the ${language} locale`);
    return null;
}

const memoizedGetTranslatedPhrase = memoize(getTranslatedPhrase, {
    maxArgs: 2,
    equality: 'shallow',

    skipCache: (params) => params.length > 2,
});

/**
 * Return translated string for given locale and phrase
 *
 * @param [locale] eg 'en', 'es'
 * @param [parameters] Parameters to supply if the phrase is a template literal.
 */
function translate<TPath extends TranslationPaths>(locale: Locale | undefined, path: TPath, ...parameters: TranslationParameters<TPath>): string {
    if (!locale) {
        // If no language is provided, return the path as is
        return Array.isArray(path) ? path.join('.') : path;
    }

    const translatedPhrase = memoizedGetTranslatedPhrase(locale, path, ...parameters);
    if (translatedPhrase !== null && translatedPhrase !== undefined) {
        return translatedPhrase;
    }

    // Phrase is not found in default language, on production and staging log an alert to server
    // on development throw an error
    if (Config.IS_IN_PRODUCTION || Config.IS_IN_STAGING) {
        const phraseString = Array.isArray(path) ? path.join('.') : path;
        Log.alert(`${phraseString} was not found in the ${locale} locale`);
        return phraseString;
    }
    throw new Error(`${path} was not found in the ${locale} locale`);
}

/**
 * Uses the locale in this file updated by the Onyx subscriber.
 * @deprecated This function uses imperative Onyx data access patterns, similar to `Onyx.connect`. Use `useLocalize` hook instead for reactive data access in React components.
 */

function translateLocal<TPath extends TranslationPaths>(phrase: TPath, ...parameters: TranslationParameters<TPath>) {
    const currentLocale = IntlStore.getCurrentLocale();
    return translate(currentLocale, phrase, ...parameters);
}

function getPreferredListFormat(): Intl.ListFormat {
    return memoizedCreateConjunctionListFormat(IntlStore.getCurrentLocale() ?? CONST.LOCALES.DEFAULT);
}

/**
 * Format an array into a string with comma and "and" ("a dog, a cat and a chicken")
 */
function formatList(components: string[]) {
    const listFormat = getPreferredListFormat();
    return listFormat.format(components);
}

function formatMessageElementList<E extends MessageElementBase>(elements: readonly E[]): ReadonlyArray<E | MessageTextElement> {
    const listFormat = getPreferredListFormat();
    const parts = listFormat.formatToParts(elements.map((e) => e.content));
    const resultElements: Array<E | MessageTextElement> = [];

    let nextElementIndex = 0;
    for (const part of parts) {
        if (part.type === 'element') {
            /**
             * The standard guarantees that all input elements will be present in the constructed parts, each exactly
             * once, and without any modifications: https://tc39.es/ecma402/#sec-createpartsfromlist
             */
            const element = elements[nextElementIndex++];

            resultElements.push(element);
        } else {
            const literalElement: MessageTextElement = {
                kind: 'text',
                content: part.value,
            };

            resultElements.push(literalElement);
        }
    }

    return resultElements;
}

/**
 * Translates a path built at runtime (from a route, a URL or saved data) when it names a plain-text phrase in the current locale.
 * Any other path is returned as is, which is the text translate() shows in production for a missing phrase.
 */
function translatePlainTextOrKey(path: string, localeTranslate: (phrase: TranslationPaths) => string): string {
    if (!IntlStore.hasTranslation(path) || typeof IntlStore.get(path) !== 'string') {
        return path;
    }
    return localeTranslate(path);
}

/**
 * Returns the user device's preferred language.
 */
function getDevicePreferredLocale(): Locale {
    return RNLocalize.findBestLanguageTag(Object.values(CONST.LOCALES))?.languageTag ?? CONST.LOCALES.DEFAULT;
}

export {translate, translateLocal, formatList, formatMessageElementList, getDevicePreferredLocale, translatePlainTextOrKey};
