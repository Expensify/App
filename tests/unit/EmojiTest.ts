import Emojis, {emojiNameTable, findEmojiByHexCode, importEmojiLocale} from '@assets/emojis';
import type {Emoji} from '@assets/emojis/types';

import * as Browser from '@libs/Browser';
import emojiTrieForLocale, {buildEmojisTrie} from '@libs/EmojiTrie';
import * as EmojiUtils from '@libs/EmojiUtils';

import CONST from '@src/CONST';
import type FrequentlyUsedEmoji from '@src/types/onyx/FrequentlyUsedEmoji';
import type {ReportActionReaction} from '@src/types/onyx/ReportActionReactions';

// Unmock to use real parseExpensiMark for code block detection tests
jest.unmock('@expensify/react-native-live-markdown');

describe('EmojiTest', () => {
    beforeAll(async () => {
        await importEmojiLocale('en');
        buildEmojisTrie('en');
        await importEmojiLocale('es');
        buildEmojisTrie('es');
    });

    it('matches all the emojis in the list', () => {
        // Given the set of Emojis available in the application
        const emojiMatched = Emojis.every((emoji) => {
            if (('header' in emoji && emoji.header) || ('spacer' in emoji && emoji.spacer)) {
                return true;
            }

            // When we match every Emoji Code
            const isEmojiMatched = EmojiUtils.containsOnlyEmojis(emoji.code);

            let skinToneMatched = true;
            if ('types' in emoji && emoji.types) {
                // and every skin tone variant of the Emoji code
                skinToneMatched = emoji.types.every((emojiWithSkinTone) => EmojiUtils.containsOnlyEmojis(emojiWithSkinTone));
            }
            return skinToneMatched && isEmojiMatched;
        });

        // Then it should return true for every Emoji Code
        expect(emojiMatched).toBe(true);
    });

    it('matches emojis for different variants', () => {
        // Given an emoji that has the default Unicode representation when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('👉')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('😪️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('😎️')).toBe(true);

        // Given an emoji that different cross - platform variations when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('🔫️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('🛍')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('🕍')).toBe(true);

        // Given an emoji that is symbol/numerical when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('*️⃣')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('1️⃣')).toBe(true);

        // Given an emoji that has text-variant when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('❤️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('⁉️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('✳️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('☠️')).toBe(true);

        // Given an emoji that has skin tone attached when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('👶🏽')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('👩🏾')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('👊🏾')).toBe(true);

        // Given an emoji that is composite(family) with 4+ unicode pairs when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('👨‍👩‍👦️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('👩‍👩‍👧‍👦️')).toBe(true);

        // Given an emoji that has a length of 2 (flags) when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('🇺🇲')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('🇮🇳')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('🇺🇦️')).toBe(true);

        // Given an emoji that belongs to the new version of the dataset, when we check if it contains only emoji then it should return true
        expect(EmojiUtils.containsOnlyEmojis('🏋️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('🧚‍♀️')).toBe(true);
        expect(EmojiUtils.containsOnlyEmojis('⚰️')).toBe(true);

        // Given an input when we check only single emoji with text, then it should return false
        expect(EmojiUtils.containsOnlyEmojis('😄 is smiley')).toBe(false);

        // Given an input when we check text and multiple emojis, then it should return false
        expect(EmojiUtils.containsOnlyEmojis('Hi 😄👋')).toBe(false);

        // Given an input when we only multiple emojis, then it should return true
        expect(EmojiUtils.containsOnlyEmojis('😄👋')).toBe(true);

        // Given an input when we check only multiple emojis with additional whitespace, then it should return false
        expect(EmojiUtils.containsOnlyEmojis('😄  👋')).toBe(true);

        // Given an emoji with an LTR unicode, when we check if it contains only emoji, then it should return true
        expect(EmojiUtils.containsOnlyEmojis('\u2066😄')).toBe(true);
    });

    it('will not match for non emoji', () => {
        // Given a non-emoji input, when we check if it contains only emoji, then it should return false
        expect(EmojiUtils.containsOnlyEmojis('1')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('a')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('~')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('𝕥𝕖𝕤𝕥')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('𝓣𝓮𝓼𝓽')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('𝕿𝖊𝖘𝖙')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('🆃🅴🆂🆃')).toBe(false);
        expect(EmojiUtils.containsOnlyEmojis('🅃🄴🅂🅃')).toBe(false);
    });

    it('replaces an emoji code with an emoji and a space', () => {
        const text = 'Hi :smile:';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄 ');
    });

    it('will add a space after the last emoji', () => {
        const text = 'Hi :smile::wave:';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄👋 ');
    });

    it('will add emoji after preceeding emoji with space between them', () => {
        const text = 'Hi 😄 :wave:';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄 👋 ');
    });

    it('will add a space after the last emoji if there is text after it', () => {
        const text = 'Hi :smile::wave:space after last emoji';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄👋 space after last emoji');
    });

    it('will add a space after the last emoji if there is invalid emoji after it', () => {
        const text = 'Hi :smile::wave:space when :invalidemoji: present';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄👋 space when :invalidemoji: present');
    });

    it('will not add a space after the last emoji if there if last emoji is immediately followed by a space', () => {
        const text = 'Hi :smile::wave: space after last emoji';
        expect(EmojiUtils.replaceEmojis(text).text).toBe('Hi 😄👋 space after last emoji');
    });

    it('will return correct cursor position', () => {
        const text = 'Hi :smile: there :wave:!';
        expect(EmojiUtils.replaceEmojis(text).cursorPosition).toBe(15);
    });

    it('will return correct cursor position when space is not added by space follows last emoji', () => {
        const text = 'Hi :smile: there!';
        expect(EmojiUtils.replaceEmojis(text).cursorPosition).toBe(6);
    });

    it('will return undefined cursor position when no emoji is replaced', () => {
        const text = 'Hi there!';
        expect(EmojiUtils.replaceEmojis(text).cursorPosition).toBe(undefined);
    });

    describe('code block handling', () => {
        it('should not replace emoji shortcode inside inline code block', () => {
            const text = '`:smile:`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:smile:`');
        });

        it('should not replace emoji shortcode inside code fence', () => {
            const text = '```\n:smile:\n```';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('```\n:smile:\n```');
        });

        it('should replace emoji shortcode outside code block but not inside', () => {
            const text = ':smile: and `:wave:`';
            // Note: trailing space is added after the emoji, code block content stays unchanged
            expect(EmojiUtils.replaceEmojis(text).text).toBe('😄 and `:wave:`');
        });

        it('should revert emoji unicode to shortcode when inside code block (Slack behavior)', () => {
            const text = '`😄`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:smile:`');
        });

        it('should revert emoji unicode inside a code block at the maximum markup length', () => {
            // Given a long message with an emoji inside inline code, because code boundaries must still work at the App markup limit.
            const code = '`😄`';
            const prefix = 'a'.repeat(CONST.MAX_MARKUP_LENGTH - code.length);

            // When the message is passed through emoji replacement.
            const result = EmojiUtils.replaceEmojis(`${prefix}${code}`).text;

            // Then the emoji should become a shortcode without leaving the code range.
            expect(result).toBe(`${prefix}\`:smile:\``);
        });

        it('should revert multiple emojis inside code block', () => {
            const text = '`😄👋`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:smile::wave:`');
        });

        it('should not revert emoji outside code block', () => {
            const text = '😄 and `test`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('😄 and `test`');
        });

        it('should handle mixed scenario with emoji inside and outside code blocks', () => {
            const text = ':wave: hello `😄` world';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('👋 hello `:smile:` world');
        });

        it('should replace a shortcode outside code but preserve one inside code at the maximum markup length', () => {
            // Given a long message with one shortcode outside code and another inside, because both cases must keep their existing behavior at the limit.
            const markdown = '\n:smile: and `:wave:`';
            const prefix = 'a'.repeat(CONST.MAX_MARKUP_LENGTH - markdown.length);

            // When emoji replacement processes the message.
            const result = EmojiUtils.replaceEmojis(`${prefix}${markdown}`).text;

            // Then only the shortcode outside code should become an emoji.
            expect(result).toBe(`${prefix}\n😄 and \`:wave:\``);
        });

        it('should handle same shortcode both inside and outside code block', () => {
            // Regression test: indexOf was returning the first occurrence for both,
            // causing the shortcode outside to not be converted
            const text = 'hello `:joy:` world :joy:';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('hello `:joy:` world 😂 ');
        });

        it('should revert skin-tone emoji without orphaned modifier', () => {
            // Regression test: character-by-character iteration was splitting 👍🏽 into 👍 + 🏽
            const text = '`👍🏽`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:+1:`');
        });

        it('should handle code fence with emoji correctly', () => {
            // Regression test: overlapping codeblock and pre ranges were causing extra colons
            const text = '```\n😂\n```';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('```\n:joy:\n```');
        });

        it('should handle multiple same shortcodes with some inside code blocks', () => {
            const text = ':joy: `:joy:` :joy:';
            // First and third :joy: should convert, second should stay as shortcode
            expect(EmojiUtils.replaceEmojis(text).text).toBe('😂 `:joy:` 😂 ');
        });

        it('should handle multiple consecutive code blocks', () => {
            const text = '`:joy:` `:wave:`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:joy:` `:wave:`');
        });

        it('should handle code block at beginning with shortcode at end', () => {
            const text = '`:joy:` and :wave:';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:joy:` and 👋 ');
        });

        it('should handle code fence with language specifier', () => {
            // Note: parseExpensiMark doesn't recognize code fences with language specifiers (```js)
            // so the shortcode gets converted. This is a limitation of the markdown parser.
            const text = '```js\n:joy:\n```';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('```js\n😂 \n```');
        });

        it('should keep unknown shortcode inside code block unchanged', () => {
            const text = '`:unknown_emoji:`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:unknown_emoji:`');
        });

        it('should handle empty code block without crashing', () => {
            const text = '`` and :joy:';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`` and 😂 ');
        });

        it('should revert different skin-tone variations correctly', () => {
            // Light skin tone
            const text1 = '`👍🏻`';
            expect(EmojiUtils.replaceEmojis(text1).text).toBe('`:+1:`');

            // Dark skin tone
            const text2 = '`👍🏿`';
            expect(EmojiUtils.replaceEmojis(text2).text).toBe('`:+1:`');
        });

        it('should handle emoji and shortcode in same code block', () => {
            // Emoji gets reverted, shortcode stays as-is
            const text = '`😄 :wave:`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:smile: :wave:`');
        });

        it('should handle multiple code fences with content between', () => {
            const text = '```\n:joy:\n```\nhello :wave:\n```\n:smile:\n```';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('```\n:joy:\n```\nhello 👋 \n```\n:smile:\n```');
        });

        it('should revert emojis in multiple inline code blocks correctly', () => {
            // Regression test: forward processing caused position shifts when emoji→shortcode changed length
            const text = '`😄` hello `👋`';
            expect(EmojiUtils.replaceEmojis(text).text).toBe('`:smile:` hello `:wave:`');
        });

        it('should handle shortcode spanning across would-be code block boundary', () => {
            // Backtick in the middle of shortcode - not a valid code block
            const text = ':jo`y:';
            expect(EmojiUtils.replaceEmojis(text).text).toBe(':jo`y:');
        });
    });

    describe('isPositionInsideCodeBlock', () => {
        it('should return true for position inside inline code', () => {
            const text = '`:joy:`';
            // Position 1 is the colon after the backtick
            expect(EmojiUtils.isPositionInsideCodeBlock(text, 1)).toBe(true);
        });

        it('should return true for a position inside inline code at the maximum markup length', () => {
            // Given a long message with the cursor inside inline code, because suggestion logic must recognize protected code after a long prefix.
            const code = '`:smi`';
            const prefix = 'a'.repeat(CONST.MAX_MARKUP_LENGTH - code.length);
            const text = `${prefix}${code}`;

            // When code-range detection checks the cursor position.
            const isInsideCode = EmojiUtils.isPositionInsideCodeBlock(text, prefix.length + 1);

            // Then it should report that the cursor is inside code.
            expect(isInsideCode).toBe(true);
        });

        it('should return false for position outside code block', () => {
            const text = 'hello `:joy:`';
            // Position 0 is 'h' which is outside
            expect(EmojiUtils.isPositionInsideCodeBlock(text, 0)).toBe(false);
        });

        it('should return false for empty text', () => {
            expect(EmojiUtils.isPositionInsideCodeBlock('', 0)).toBe(false);
        });

        it('should return true for position inside code fence', () => {
            const text = '```\ncode\n```';
            // Position 4 is inside the code fence content
            expect(EmojiUtils.isPositionInsideCodeBlock(text, 4)).toBe(true);
        });
    });

    describe('getEmojiCodeForInsertion', () => {
        it('should return shortcode when inside code block', () => {
            const emoji = {code: '😄', name: 'smile', hexcode: '1F604', types: ['😄', '😄🏻', '😄🏼', '😄🏽', '😄🏾', '😄🏿']};
            expect(EmojiUtils.getEmojiCodeForInsertion(emoji, 0, true)).toBe(':smile:');
        });

        it('should return emoji code when not inside code block', () => {
            const emoji = {code: '😄', name: 'smile', hexcode: '1F604'};
            expect(EmojiUtils.getEmojiCodeForInsertion(emoji, 0, false)).toBe('😄');
        });

        it('should return skin-toned emoji when preferred skin tone is set and not in code block', () => {
            const emoji = {code: '👍', name: '+1', hexcode: '1F44D', types: ['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿']};
            expect(EmojiUtils.getEmojiCodeForInsertion(emoji, 3, false)).toBe('👍🏽');
        });

        it('should return shortcode even with skin tone preference when inside code block', () => {
            const emoji = {code: '👍', name: '+1', hexcode: '1F44D', types: ['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿']};
            expect(EmojiUtils.getEmojiCodeForInsertion(emoji, 3, true)).toBe(':+1:');
        });

        it('should return base emoji code when skin tone is -1', () => {
            const emoji = {code: '👍', name: '+1', hexcode: '1F44D', types: ['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿']};
            expect(EmojiUtils.getEmojiCodeForInsertion(emoji, -1, false)).toBe('👍');
        });
    });

    it('suggests emojis when typing emojis prefix after colon', () => {
        const text = 'Hi :coffin';
        expect(EmojiUtils.suggestEmojis(text, 'en')).toEqual([{code: '⚰️', name: 'coffin', hexcode: '26B0'}]);
    });

    it('suggests emojis when typing emojis prefix after colon, preceeded by another emoji ', () => {
        const text = 'Hi :ok: :coffin';
        expect(EmojiUtils.suggestEmojis(text, 'en')).toEqual([{code: '⚰️', name: 'coffin', hexcode: '26B0'}]);
    });

    it('suggests a limited number of matching emojis', () => {
        const text = 'Hi :face';
        const limit = 3;
        expect(EmojiUtils.suggestEmojis(text, 'en', limit)?.length).toBe(limit);
    });

    it('correct suggests emojis accounting for keywords', () => {
        const thumbEmojisEn: Emoji[] = [
            {
                code: '👍',
                name: '+1',
                hexcode: '1F44D',
                types: ['👍🏿', '👍🏾', '👍🏽', '👍🏼', '👍🏻'],
            },
            {
                code: '👎',
                name: '-1',
                hexcode: '1F44E',
                types: ['👎🏿', '👎🏾', '👎🏽', '👎🏼', '👎🏻'],
            },
            {
                name: 'hand_with_index_finger_and_thumb_crossed',
                code: '🫰',
                hexcode: '1FAF0',
                types: ['🫰🏿', '🫰🏾', '🫰🏽', '🫰🏼', '🫰🏻'],
            },
        ];

        const thumbEmojisEs: Emoji[] = [
            {
                code: '👍',
                name: '+1',
                hexcode: '1F44D',
                types: ['👍🏿', '👍🏾', '👍🏽', '👍🏼', '👍🏻'],
            },
            {
                code: '👎',
                name: '-1',
                hexcode: '1F44E',
                types: ['👎🏿', '👎🏾', '👎🏽', '👎🏼', '👎🏻'],
            },
            {
                name: 'mano_con_dedos_cruzados',
                code: '🫰',
                hexcode: '1FAF0',
                types: ['🫰🏿', '🫰🏾', '🫰🏽', '🫰🏼', '🫰🏻'],
            },
        ];

        expect(EmojiUtils.suggestEmojis(':thumb', 'en')).toEqual(thumbEmojisEn);

        expect(EmojiUtils.suggestEmojis(':thumb', 'es')).toEqual(thumbEmojisEs);

        expect(EmojiUtils.suggestEmojis(':pulgar', 'es')).toEqual([
            {
                code: '🤙',
                name: 'mano_llámame',
                hexcode: '1F919',
                types: ['🤙🏿', '🤙🏾', '🤙🏽', '🤙🏼', '🤙🏻'],
            },
            {
                code: '👍',
                name: '+1',
                hexcode: '1F44D',
                types: ['👍🏿', '👍🏾', '👍🏽', '👍🏼', '👍🏻'],
            },
            {
                code: '👎',
                name: '-1',
                hexcode: '1F44E',
                types: ['👎🏿', '👎🏾', '👎🏽', '👎🏼', '👎🏻'],
            },
            {
                name: 'mano_con_dedos_cruzados',
                code: '🫰',
                hexcode: '1FAF0',
                types: ['🫰🏿', '🫰🏾', '🫰🏽', '🫰🏼', '🫰🏻'],
            },
        ]);
    });

    describe('splitTextWithEmojis', () => {
        it('should return empty array if no text provided', () => {
            const processedTextArray = EmojiUtils.splitTextWithEmojis(undefined);
            expect(processedTextArray).toEqual([]);
        });

        it('should return empty array if there are no emojis in the text', () => {
            const text = 'Simple text example with several words without emojis.';
            const processedTextArray = EmojiUtils.splitTextWithEmojis(text);
            expect(processedTextArray).toEqual([]);
        });

        it('should not build a regex for text without emojis', () => {
            // Given text without emojis, which is what most comments and table cells hold, and a count of every regex built
            const text = 'Simple text example with several words without emojis.';
            const regExpSpy = jest.spyOn(globalThis, 'RegExp');

            try {
                // When the text is split
                const processedTextArray = EmojiUtils.splitTextWithEmojis(text);

                // Then nothing is split out, and no regex is built, because the check for emojis can use the shared one
                expect(processedTextArray).toEqual([]);
                expect(regExpSpy).not.toHaveBeenCalled();
            } finally {
                regExpSpy.mockRestore();
            }
        });

        it('should build only the regex that walks the emojis in text with emojis', () => {
            // Given text with an emoji, and a count of every regex built
            const text = 'Hello 🙂 world';
            const regExpSpy = jest.spyOn(globalThis, 'RegExp');

            try {
                // When the text is split
                const processedTextArray = EmojiUtils.splitTextWithEmojis(text);

                // Then the text is split around the emoji, and only one regex is built. Walking the matches needs its own
                // global regex, because exec keeps its position in the regex between calls.
                expect(processedTextArray).toEqual([
                    {text: 'Hello ', isEmoji: false},
                    {text: '🙂', isEmoji: true},
                    {text: ' world', isEmoji: false},
                ]);
                expect(regExpSpy).toHaveBeenCalledTimes(1);
            } finally {
                regExpSpy.mockRestore();
            }
        });

        it('should split the text with emojis into array', () => {
            const textWithOnlyEmojis = '🙂🙂🙂';
            const textWithEmojis = 'Hello world 🙂🙂🙂 ! 🚀🚀 test2 👍👍🏿 test';
            const textStartsAndEndsWithEmojis = '🙂 Hello world 🙂🙂🙂 ! 🚀🚀️ test2 👍👍🏿 test 🙂';

            expect(EmojiUtils.splitTextWithEmojis(textWithOnlyEmojis)).toEqual([
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
            ]);
            expect(EmojiUtils.splitTextWithEmojis(textWithEmojis)).toEqual([
                {text: 'Hello world ', isEmoji: false},
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
                {text: ' ! ', isEmoji: false},
                {text: '🚀', isEmoji: true},
                {text: '🚀', isEmoji: true},
                {text: ' test2 ', isEmoji: false},
                {text: '👍', isEmoji: true},
                {text: '👍🏿', isEmoji: true},
                {text: ' test', isEmoji: false},
            ]);
            expect(EmojiUtils.splitTextWithEmojis(textStartsAndEndsWithEmojis)).toEqual([
                {text: '🙂', isEmoji: true},
                {text: ' Hello world ', isEmoji: false},
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
                {text: '🙂', isEmoji: true},
                {text: ' ! ', isEmoji: false},
                {text: '🚀', isEmoji: true},
                {text: '🚀️', isEmoji: true},
                {text: ' test2 ', isEmoji: false},
                {text: '👍', isEmoji: true},
                {text: '👍🏿', isEmoji: true},
                {text: ' test ', isEmoji: false},
                {text: '🙂', isEmoji: true},
            ]);
        });
    });

    describe('insertTextVSBetweenDigitAndEmoji', () => {
        // FE0E (Variation Selector 15 - text presentation) for comparison
        const FE0E = '\uFE0E';

        // Mock isSafari to return true for these tests since the function only applies on Safari
        beforeEach(() => {
            jest.spyOn(Browser, 'isSafari').mockReturnValue(true);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should insert FE0E between a single digit and emoji', () => {
            // Given a digit immediately followed by an emoji
            const input = '1😄';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted between the digit and emoji
            expect(result).toBe(`1${FE0E}😄`);
        });

        it('should insert FE0E between multiple digits and emoji', () => {
            // Given multiple digits immediately followed by an emoji
            const input = '234😄';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted only between the last digit and emoji
            expect(result).toBe(`234${FE0E}😄`);
        });

        it('should handle multiple digit-emoji pairs in the same string', () => {
            // Given a string with multiple digit-emoji pairs
            const input = '1😄 2🚀 3👍';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted for each pair
            expect(result).toBe(`1${FE0E}😄 2${FE0E}🚀 3${FE0E}👍`);
        });

        it('should not modify text with space between digit and emoji', () => {
            // Given a digit followed by a space and then an emoji
            const input = '1 😄';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged
            expect(result).toBe('1 😄');
        });

        it('should not modify text with only digits', () => {
            // Given text with only digits
            const input = '12345';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged
            expect(result).toBe('12345');
        });

        it('should not modify text with only emojis', () => {
            // Given text with only emojis
            const input = '😄🚀👍';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged
            expect(result).toBe('😄🚀👍');
        });

        it('should not modify emoji followed by digit', () => {
            // Given an emoji followed by a digit
            const input = '😄1';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged
            expect(result).toBe('😄1');
        });

        it('should handle empty string', () => {
            // Given an empty string
            const input = '';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the result should be an empty string
            expect(result).toBe('');
        });

        it('should handle text without digits or emojis', () => {
            // Given regular text without digits or emojis
            const input = 'Hello World';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged
            expect(result).toBe('Hello World');
        });

        it('should handle mixed content with digit-emoji pairs', () => {
            // Given mixed content with text, digits, and emojis
            const input = 'Hello 5😄 World';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted only between digit and emoji
            expect(result).toBe(`Hello 5${FE0E}😄 World`);
        });

        it('should handle all digit types (0-9)', () => {
            // Given all digit types followed by emojis
            const inputs = ['0😄', '1😄', '2😄', '3😄', '4😄', '5😄', '6😄', '7😄', '8😄', '9😄'];
            // When we process each with insertTextVSBetweenDigitAndEmoji
            // Then FE0E should be inserted for each
            for (const input of inputs) {
                const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
                expect(result).toBe(`${input[0]}${FE0E}${input.slice(1)}`);
            }
        });

        it('should handle various emoji types from different Unicode ranges', () => {
            // Given digits followed by emojis from different Unicode ranges
            // Miscellaneous Symbols (U+2600-U+27BF)
            expect(EmojiUtils.insertTextVSBetweenDigitAndEmoji('1☀')).toBe(`1${FE0E}☀`);
            // Miscellaneous Symbols and Pictographs (U+1F300-U+1F5FF)
            expect(EmojiUtils.insertTextVSBetweenDigitAndEmoji('1🌟')).toBe(`1${FE0E}🌟`);
            // Emoticons (U+1F600-U+1F64F)
            expect(EmojiUtils.insertTextVSBetweenDigitAndEmoji('1😀')).toBe(`1${FE0E}😀`);
            // Transport and Map Symbols (U+1F680-U+1F6FF)
            expect(EmojiUtils.insertTextVSBetweenDigitAndEmoji('1🚀')).toBe(`1${FE0E}🚀`);
        });

        it('should handle consecutive digit-emoji pairs without spaces', () => {
            // Given consecutive digit-emoji pairs
            const input = '1😄2🚀3👍';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted for each pair
            expect(result).toBe(`1${FE0E}😄2${FE0E}🚀3${FE0E}👍`);
        });

        it('should simulate the Safari keycap bug scenario - typing "234:smile:"', () => {
            // Given the scenario where a user types "234" then adds :smile: emoji
            // After emoji shortcode conversion, we get "234😄"
            const afterEmojiConversion = '234😄';
            // When we apply the FE0E fix
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(afterEmojiConversion);
            // Then FE0E should be inserted to prevent Safari's keycap sequence detection
            expect(result).toBe(`234${FE0E}😄`);
            // Verify the FE0E is actually in the string
            expect(result.includes(FE0E)).toBe(true);
            // Verify the result is different from input (FE0E was added)
            expect(result.length).toBe(afterEmojiConversion.length + 1);
        });

        it('should return input unchanged on non-Safari browsers', () => {
            // Given we're not on Safari
            jest.spyOn(Browser, 'isSafari').mockReturnValue(false);
            // When we process a digit + emoji string
            const input = '234😄';
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the text should remain unchanged (no FE0E inserted)
            expect(result).toBe('234😄');
            expect(result.includes(FE0E)).toBe(false);
        });

        it('should insert FE0E between hash symbol (#) and emoji', () => {
            // Given a hash symbol immediately followed by an emoji
            const input = '#😄';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted between the hash and emoji
            expect(result).toBe(`#${FE0E}😄`);
        });

        it('should insert FE0E between asterisk symbol (*) and emoji', () => {
            // Given an asterisk symbol immediately followed by an emoji
            const input = '*😄';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted between the asterisk and emoji
            expect(result).toBe(`*${FE0E}😄`);
        });

        it('should handle mixed digits and symbols (#, *) followed by emojis', () => {
            // Given a string with digits, hash, and asterisk followed by emojis
            const input = '1😄 #🚀 *👍';
            // When we process it with insertTextVSBetweenDigitAndEmoji
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then FE0E should be inserted between each symbol/digit and emoji
            expect(result).toBe(`1${FE0E}😄 #${FE0E}🚀 *${FE0E}👍`);
        });

        it('should fix corrupted keycap sequence followed by emoji', () => {
            // Given Safari has created "*️⃣😄" (corrupted keycap + emoji)
            const corruptedKeycapWithEmoji = '*\uFE0F\u20E3😄';
            // When we process it
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(corruptedKeycapWithEmoji);
            // Then it should be converted to "*\uFE0E😄"
            expect(result).toBe(`*${FE0E}😄`);
        });

        it('should preserve legitimate standalone keycap emojis', () => {
            // Given a legitimate standalone keycap emoji (like "*️⃣")
            const input = '*\uFE0F\u20E3';
            // When we process it
            const result = EmojiUtils.insertTextVSBetweenDigitAndEmoji(input);
            // Then the keycap should be preserved (not followed by another emoji)
            expect(result).toBe('*\uFE0F\u20E3');
        });
    });

    describe('findEmojiByHexCode', () => {
        it('round-trip: every named emoji in emojiNameTable resolves by hexcode', () => {
            for (const emoji of Object.values(emojiNameTable)) {
                if (!emoji.hexcode) {
                    continue;
                }
                expect(findEmojiByHexCode(emoji.hexcode)?.name).toBe(emoji.name);
            }
        });

        it('base hex resolves to emoji with skin-tone variants', () => {
            const thumbsUp = findEmojiByHexCode('1F44D');
            expect(thumbsUp).toBeDefined();
            expect(thumbsUp?.name).toBe('+1');
            expect(thumbsUp?.types?.length).toBeGreaterThan(0);
        });

        it('returns undefined for unknown hexcode', () => {
            expect(findEmojiByHexCode('FFFFFF')).toBeUndefined();
        });
    });

    describe('reaction key formats', () => {
        const REACTION_USER_ID = '12345';
        const reaction: ReportActionReaction = {
            createdAt: '2024-01-01 00:00:00',
            oldestTimestamp: '2024-01-01 00:00:00',
            users: {
                [REACTION_USER_ID]: {
                    id: REACTION_USER_ID,
                    oldestTimestamp: '2024-01-01 00:00:00',
                    skinTones: {[-1]: '2024-01-01 00:00:00'},
                },
            },
        };

        it('resolves a hex-keyed reaction to the right emoji', () => {
            const details = EmojiUtils.getEmojiReactionDetails('1F44D', reaction, 12345);
            expect(details.emoji?.name).toBe('+1');
            expect(details.reactionCount).toBe(1);
            expect(details.hasUserReacted).toBe(true);
        });

        it('resolves a name-keyed reaction (legacy)', () => {
            const details = EmojiUtils.getEmojiReactionDetails('+1', reaction, 12345);
            expect(details.emoji?.name).toBe('+1');
            expect(details.reactionCount).toBe(1);
        });

        it('returns undefined emoji for an unknown key', () => {
            const details = EmojiUtils.getEmojiReactionDetails('madeupemojiname', reaction, 12345);
            expect(details.emoji).toBeUndefined();
            expect(details.reactionCount).toBe(1);
        });
    });

    describe('processFrequentlyUsedEmojis hex dedupe', () => {
        it('returns empty array for empty input', () => {
            expect(EmojiUtils.processFrequentlyUsedEmojis([])).toHaveLength(0);
        });

        it('filters out entries with no resolvable emoji', () => {
            const input = [{name: 'made_up_emoji', code: '', count: 1, lastUpdatedAt: 100}] as FrequentlyUsedEmoji[];
            expect(EmojiUtils.processFrequentlyUsedEmojis(input)).toHaveLength(0);
        });

        it('deduplicates name-only and code-only entries for the same emoji', () => {
            const input: FrequentlyUsedEmoji[] = [
                {name: '+1', code: '', count: 5, lastUpdatedAt: 100},
                {name: '', code: '👍', count: 3, lastUpdatedAt: 200},
            ];
            const result = EmojiUtils.processFrequentlyUsedEmojis(input);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.count).toBe(8);
            expect(result.at(0)?.hexcode).toBe('1F44D');
        });

        it('deduplicates entries with same hexcode but different skin-tone glyph codes', () => {
            const input: FrequentlyUsedEmoji[] = [
                {name: '+1', code: '👍🏽', hexcode: '1F44D', count: 5, lastUpdatedAt: 100},
                {name: '+1', code: '👍🏾', hexcode: '1F44D', count: 3, lastUpdatedAt: 200},
            ];
            const result = EmojiUtils.processFrequentlyUsedEmojis(input);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.count).toBe(8);
            expect(result.at(0)?.hexcode).toBe('1F44D');
        });

        it('collapses name-only, code-only, and hexcode-only entries for the same emoji into one', () => {
            const input: FrequentlyUsedEmoji[] = [
                {name: '+1', code: '', count: 5, lastUpdatedAt: 100},
                {name: '', code: '👍', count: 3, lastUpdatedAt: 200},
                {name: '', code: '', hexcode: '1F44D', count: 2, lastUpdatedAt: 300},
            ];
            const result = EmojiUtils.processFrequentlyUsedEmojis(input);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.count).toBe(10);
            expect(result.at(0)?.hexcode).toBe('1F44D');
        });

        it('8-case format matrix: all 7 resolvable combinations collapse to one entry', () => {
            const input: FrequentlyUsedEmoji[] = [
                // 1. name + code + hexcode
                {name: '+1', code: '👍', hexcode: '1F44D', count: 1, lastUpdatedAt: 100},
                // 2. name + code (no hexcode)
                {name: '+1', code: '👍', count: 1, lastUpdatedAt: 101},
                // 3. name + hexcode (no code)
                {name: '+1', code: '', hexcode: '1F44D', count: 1, lastUpdatedAt: 102},
                // 4. name only
                {name: '+1', code: '', count: 1, lastUpdatedAt: 103},
                // 5. code + hexcode (no name)
                {name: '', code: '👍', hexcode: '1F44D', count: 1, lastUpdatedAt: 104},
                // 6. code only
                {name: '', code: '👍', count: 1, lastUpdatedAt: 105},
                // 7. hexcode only — filtered by current impl, passes after commit 12
                {name: '', code: '', hexcode: '1F44D', count: 1, lastUpdatedAt: 106},
                // 8. nothing at all — always filtered
                {name: '', code: '', count: 0, lastUpdatedAt: 107},
            ];
            const result = EmojiUtils.processFrequentlyUsedEmojis(input);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.count).toBe(7);
            expect(result.at(0)?.hexcode).toBe('1F44D');
        });
    });

    it('does not corrupt accent-normalized trie aliases when a plain word is later inserted as an emoji name', () => {
        // Regression test for the campaña/campana aliasing bug:
        // 'campaña' is a keyword for tent (⛺) in the Spanish locale.
        // StringUtils.normalizeAccents('campaña') === 'campana', so the trie aliases
        // the 'campana' node to share the same metaData object as 'campaña'.
        // 'campana' is also the Spanish name of bell (🔔), processed later in createTrie().
        const esTrie = emojiTrieForLocale.es;

        const campañaNode = esTrie?.search('campaña');
        const campanaNode = esTrie?.search('campana');

        // 'campana' (bell) must resolve to bell
        expect(campanaNode?.metaData.code).toBe('🔔');

        // 'campaña' is a keyword node for tent — it must NOT be corrupted with bell's code
        expect(campañaNode?.metaData.code).toBeUndefined();
        expect(campañaNode?.metaData.suggestions?.some((s) => s.code === '⛺')).toBe(true);
        expect(campañaNode?.metaData.suggestions?.some((s) => s.code === '🔔')).toBe(false);
    });
});
