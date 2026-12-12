import emojis, {importEmojiLocale, localeEmojis} from '@assets/emojis';
import type {Emoji} from '@assets/emojis/types';

import CONST from '@src/CONST';
import {FULLY_SUPPORTED_LOCALES, isFullySupportedLocale} from '@src/CONST/LOCALES';
import type {FullySupportedLocale} from '@src/CONST/LOCALES';
import type {Locale} from '@src/types/onyx';

import Log from './Log';
import StringUtils from './StringUtils';
import {endSpan, startSpan} from './telemetry/activeSpans';
import Trie from './Trie';

type EmojiMetaData = {
    suggestions?: Emoji[];
    code?: string;
    types?: readonly string[];
    name?: string;
    hexcode?: string;
};

type EmojiTrieForLocale = Partial<Record<FullySupportedLocale, Trie<EmojiMetaData>>>;

/**
 *
 * @param trie The Trie object.
 * @param keywords An array containing the keywords.
 * @param item An object containing the properties of the emoji.
 * @param name The localized name of the emoji.
 * @param shouldPrependKeyword Prepend the keyword (instead of append) to the suggestions
 */
function addKeywordsToTrie(trie: Trie<EmojiMetaData>, keywords: string[], item: Emoji, name: string, shouldPrependKeyword = false) {
    const suggestion = {code: item.code, types: item.types, name, hexcode: item.hexcode};
    for (const keyword of keywords) {
        const {node, isNew} = trie.getOrCreate(keyword);
        if (isNew) {
            node.metaData = {suggestions: [suggestion]};
        } else if (shouldPrependKeyword) {
            (node.metaData.suggestions ??= []).unshift(suggestion);
        } else {
            (node.metaData.suggestions ??= []).push(suggestion);
        }

        const normalizedKeyword = StringUtils.normalizeForMatch(keyword);
        if (normalizedKeyword !== keyword) {
            const {node: normNode} = trie.getOrCreate(normalizedKeyword);
            normNode.metaData = node.metaData;
        }
    }
}

/**
 * Allows searching based on parts of the name. This turns 'white_large_square' into ['white_large_square', 'large_square', 'square'].
 *
 * @param name The emoji name
 * @returns An array containing the name parts
 */
function getNameParts(name: string): string[] {
    const parts: string[] = [name];
    let idx = name.indexOf('_');
    while (idx !== -1) {
        parts.push(name.slice(idx + 1));
        idx = name.indexOf('_', idx + 1);
    }
    return parts;
}

function createTrie(lang: FullySupportedLocale = CONST.LOCALES.DEFAULT): Trie<EmojiMetaData> {
    const trie = new Trie<EmojiMetaData>();
    const langEmojis = localeEmojis[lang];
    const defaultLangEmojis = localeEmojis[CONST.LOCALES.DEFAULT];
    const isDefaultLocale = lang === CONST.LOCALES.DEFAULT;

    for (const pickerEmoji of emojis) {
        if ('header' in pickerEmoji) {
            continue;
        }

        const emoji = pickerEmoji;

        const englishName = emoji.name;
        const localeName = langEmojis?.[emoji.code]?.name ?? englishName;
        const normalizedName = StringUtils.normalizeForMatch(localeName);

        const {node, isNew} = trie.getOrCreate(localeName);
        if (isNew) {
            node.metaData = {code: emoji.code, types: emoji.types, name: localeName, hexcode: emoji.hexcode, suggestions: []};
        } else {
            node.metaData = {suggestions: [...(node.metaData.suggestions ?? [])], code: emoji.code, types: emoji.types, name: localeName, hexcode: emoji.hexcode};
        }
        if (normalizedName !== localeName) {
            const {node: normNode} = trie.getOrCreate(normalizedName);
            normNode.metaData = node.metaData;
        }

        const nameParts = getNameParts(localeName).slice(1); // We remove the first part because we already index the full name.
        addKeywordsToTrie(trie, nameParts, emoji, localeName);

        for (const alias of emoji.aliases ?? []) {
            const {node: aliasNode, isNew: aliasIsNew} = trie.getOrCreate(alias);
            if (aliasIsNew) {
                aliasNode.metaData = {code: emoji.code, types: emoji.types, name: localeName, hexcode: emoji.hexcode, suggestions: []};
            } else {
                aliasNode.metaData = {
                    suggestions: [...(aliasNode.metaData.suggestions ?? [])],
                    code: emoji.code,
                    types: emoji.types,
                    name: localeName,
                    hexcode: emoji.hexcode,
                };
            }

            const aliasNameParts = getNameParts(alias).slice(1);
            addKeywordsToTrie(trie, aliasNameParts, emoji, localeName);
        }

        // Add keywords for both the locale language and English to enable users to search using either language.
        const keywords = (langEmojis?.[emoji.code]?.keywords ?? []).concat(isDefaultLocale ? [] : (defaultLangEmojis?.[emoji.code]?.keywords ?? []));
        addKeywordsToTrie(trie, keywords, emoji, localeName);

        /**
         * If current language isn't the default, prepend the English name of the emoji in the suggestions as well.
         * We do this because when the user types the english name of the emoji, we want to show the emoji in the suggestions before all the others.
         */
        if (!isDefaultLocale) {
            const englishNameParts = getNameParts(englishName);
            addKeywordsToTrie(trie, englishNameParts, emoji, localeName, true);
        }
    }

    return trie;
}

const emojiTrieForLocale: EmojiTrieForLocale = Object.values(FULLY_SUPPORTED_LOCALES).reduce((acc, lang) => {
    acc[lang] = undefined;
    return acc;
}, {} as EmojiTrieForLocale);

/** Returns a first-use wait for missing emoji names; loaded locales keep their synchronous path. */
function ensureEmojiDataLoaded(locale: Locale = CONST.LOCALES.DEFAULT) {
    const normalizedLocale = isFullySupportedLocale(locale) ? locale : CONST.LOCALES.DEFAULT;
    const locales = normalizedLocale === CONST.LOCALES.DEFAULT ? [normalizedLocale] : [normalizedLocale, CONST.LOCALES.DEFAULT];
    if (locales.every((language) => localeEmojis[language])) {
        return;
    }
    return Promise.all(locales.map((language) => importEmojiLocale(language))).catch(() => {
        // Keep the original text available if the locale chunk cannot be loaded.
        Log.warn('Unable to load emoji locale', {locale: normalizedLocale});
    });
}

/**
 * Starts loading the locale's emoji names without building the trie. Returns true when they are already loaded.
 */
const loadEmojiLocale = (locale: FullySupportedLocale): boolean => {
    if (localeEmojis[locale]) {
        return true;
    }
    startSpan(CONST.TELEMETRY.SPAN_LOCALE.EMOJI_IMPORT, {
        name: CONST.TELEMETRY.SPAN_LOCALE.EMOJI_IMPORT,
        op: CONST.TELEMETRY.SPAN_LOCALE.EMOJI_IMPORT,
    });
    importEmojiLocale(locale).then(() => {
        endSpan(CONST.TELEMETRY.SPAN_LOCALE.EMOJI_IMPORT);
    });
    return false;
};

const buildEmojisTrie = (locale: FullySupportedLocale) => {
    if (emojiTrieForLocale[locale]) {
        return; // Return early if the trie is already built
    }
    // Don't build and cache the trie if locale emoji data hasn't been loaded yet,
    // otherwise we'd permanently cache a trie with only English fallback names.
    if (!loadEmojiLocale(locale)) {
        return;
    }
    startSpan(CONST.TELEMETRY.SPAN_LOCALE.EMOJI_TRIE_BUILD, {
        name: CONST.TELEMETRY.SPAN_LOCALE.EMOJI_TRIE_BUILD,
        op: CONST.TELEMETRY.SPAN_LOCALE.EMOJI_TRIE_BUILD,
    });
    emojiTrieForLocale[locale] = createTrie(locale);
    endSpan(CONST.TELEMETRY.SPAN_LOCALE.EMOJI_TRIE_BUILD);
};

/**
 * Returns the trie for the given locale, building it lazily on first access.
 */
const getEmojiTrie = (locale: FullySupportedLocale): Trie<EmojiMetaData> | undefined => {
    buildEmojisTrie(locale);
    return emojiTrieForLocale[locale];
};

export default emojiTrieForLocale;
export {buildEmojisTrie, getEmojiTrie, loadEmojiLocale, ensureEmojiDataLoaded};
