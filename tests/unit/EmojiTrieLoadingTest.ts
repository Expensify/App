/** Covers first-use readiness while keeping emoji conversion and trie lookup synchronous. */
// cspell:words sonrisa
import * as Emojis from '@assets/emojis';

import emojiTrieForLocale, {ensureEmojiDataLoaded, getEmojiTrie} from '@libs/EmojiTrie';
import {replaceAndExtractEmojis} from '@libs/EmojiUtils';

jest.unmock('@expensify/react-native-live-markdown');

describe('Emoji data readiness', () => {
    beforeEach(() => {
        Emojis.localeEmojis.en = undefined;
        Emojis.localeEmojis.es = undefined;
        emojiTrieForLocale.en = undefined;
        emojiTrieForLocale.es = undefined;
    });

    afterEach(() => jest.restoreAllMocks());

    it('waits for the import before the first synchronous conversion', async () => {
        // Given the first paste arrives before its locale data is loaded.
        const gate = Promise.withResolvers<void>();
        const importLocale = Emojis.importEmojiLocale;
        jest.spyOn(Emojis, 'importEmojiLocale').mockImplementation((locale) => gate.promise.then(() => importLocale(locale)));
        let settled = false;

        // When readiness is requested, it must remain pending until the import completes.
        const loading = ensureEmojiDataLoaded()?.then(() => {
            settled = true;
        });
        await Promise.resolve();
        expect(settled).toBe(false);
        expect(emojiTrieForLocale.en).toBeUndefined();
        gate.resolve();
        await loading;

        // Then the existing converter handles the first paste without changing its formatting or code.
        const input = '*Hello* :smile:\n:+1: next\n`:tada:` :thankyou_pink:';
        expect(replaceAndExtractEmojis(input, -1, 'en').text).toBe('*Hello* 😄\n👍 next\n`:tada:` :thankyou_pink:');
    });

    it('loads both the selected language and English fallback before building the trie', async () => {
        // Given neither Spanish names nor English fallback names have loaded.
        expect(emojiTrieForLocale.es).toBeUndefined();

        // When the caller waits for locale readiness.
        await ensureEmojiDataLoaded('es');

        // Then trie construction is still synchronous and both languages work on the first conversion.
        expect(emojiTrieForLocale.es).toBeUndefined();
        expect(Emojis.localeEmojis.en).toBeDefined();
        expect(replaceAndExtractEmojis(':sonrisa: :smile: end', -1, 'es').text).toBe('😄 😄 end');
        const trie = getEmojiTrie('es');
        expect(getEmojiTrie('es')).toBe(trie);
    });

    it('does not add a wait or another import once data is loaded', async () => {
        // Given first use has finished loading the locale.
        await ensureEmojiDataLoaded('en');
        const importLocale = jest.spyOn(Emojis, 'importEmojiLocale');

        // When the next input checks readiness.
        const loading = ensureEmojiDataLoaded('en');

        // Then it can continue immediately through the existing synchronous path.
        expect(loading).toBeUndefined();
        expect(importLocale).not.toHaveBeenCalled();
    });

    it('handles an import failure without caching an incomplete trie and allows retry', async () => {
        // Given the locale chunk is temporarily unavailable.
        const importLocale = jest.spyOn(Emojis, 'importEmojiLocale').mockRejectedValue(new Error('Offline'));

        // When the wait finishes unsuccessfully and a later input retries.
        await expect(ensureEmojiDataLoaded('en')).resolves.toBeUndefined();
        expect(emojiTrieForLocale.en).toBeUndefined();
        importLocale.mockRestore();
        await ensureEmojiDataLoaded('en');

        // Then the retry still enables the original conversion.
        expect(replaceAndExtractEmojis(':smile:', -1, 'en').text).toBe('😄 ');
    });
});
