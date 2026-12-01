import {decorateRangesWithShortMentions, getParsedMessageWithShortMentions, parseExpensiMarkWithShortMentions} from '@libs/ParsingUtils';

import CONST from '@src/CONST';

import type {MarkdownRange} from '@expensify/react-native-live-markdown';

const TEST_COMPANY_DOMAIN = 'myCompany.com';

jest.unmock('@expensify/react-native-live-markdown');

describe('decorateRangesWithShortMentions', () => {
    test('returns empty list for empty text', () => {
        const result = decorateRangesWithShortMentions([], '', [], []);
        expect(result).toEqual([]);
    });

    test('returns empty list when there are no relevant mentions', () => {
        const text = 'Lorem ipsum';
        const result = decorateRangesWithShortMentions([], text, [], []);
        expect(result).toEqual([]);
    });

    test('returns unchanged ranges when there are other markups than user-mentions', () => {
        const text = 'Lorem ipsum';
        const ranges: MarkdownRange[] = [
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
        ];
        const result = decorateRangesWithShortMentions(ranges, text, []);
        expect(result).toEqual([
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
        ]);
    });

    test('returns ranges with current user type changed to "mention-here" for short-mention', () => {
        const text = 'Lorem ipsum @myUser';
        const ranges: MarkdownRange[] = [
            {
                type: 'mention-short',
                start: 12,
                length: 8,
            },
        ];
        const result = decorateRangesWithShortMentions(ranges, text, [], ['myUser']);
        expect(result).toEqual([
            {
                type: 'mention-here',
                start: 12,
                length: 8,
            },
        ]);
    });

    test('returns ranges with current user type changed to "mention-here" for full mention', () => {
        const text = 'Lorem ipsum @myUser.email.com';
        const ranges: MarkdownRange[] = [
            {
                type: 'mention-user',
                start: 12,
                length: 17,
            },
        ];
        const result = decorateRangesWithShortMentions(ranges, text, [], ['myUser.email.com']);
        expect(result).toEqual([
            {
                type: 'mention-here',
                start: 12,
                length: 17,
            },
        ]);
    });

    test('returns ranges with correct short-mentions', () => {
        const text = 'Lorem ipsum @steven.mock';
        const ranges: MarkdownRange[] = [
            {
                type: 'mention-short',
                start: 12,
                length: 12,
            },
        ];
        const availableMentions = ['johnDoe', 'steven.mock'];

        const result = decorateRangesWithShortMentions(ranges, text, availableMentions, []);
        expect(result).toEqual([
            {
                type: 'mention-user',
                start: 12,
                length: 12,
            },
        ]);
    });

    test('returns ranges with removed short-mentions when they do not match', () => {
        const text = 'Lorem ipsum @steven.mock';
        const ranges: MarkdownRange[] = [
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
            {
                type: 'mention-short',
                start: 12,
                length: 12,
            },
        ];
        const availableMentions = ['other.person'];

        const result = decorateRangesWithShortMentions(ranges, text, availableMentions, []);
        expect(result).toEqual([
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
        ]);
    });

    test('returns ranges with both types of mentions handled', () => {
        const text = 'Lorem ipsum @steven.mock @John.current @test';
        const ranges: MarkdownRange[] = [
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
            {
                type: 'mention-short',
                start: 12,
                length: 12,
            },
            {
                type: 'mention-short',
                start: 25,
                length: 13,
            },
        ];
        const availableMentions = ['johnDoe', 'steven.mock', 'John.current'];
        const currentUsers = ['John.current'];

        const result = decorateRangesWithShortMentions(ranges, text, availableMentions, currentUsers);
        expect(result).toEqual([
            {
                type: 'bold',
                start: 5,
                length: 3,
            },
            {
                type: 'mention-user',
                start: 12,
                length: 12,
            },
            {
                type: 'mention-here',
                start: 25,
                length: 13,
            },
        ]);
    });
});

describe('getParsedMessageWithShortMentions', () => {
    const availableMentionLogins = ['person@myCompany.com', 'john.doe@myCompany.com', 'steven@someother.org'];

    test('keeps a pasted invoice title as plain text alongside room mentions', () => {
        // Given a message that includes a copied invoice title and a workspace room mention
        const text = 'See Invoice #R00SK9Qpc9BY in #finance';

        // When the message is parsed for sending
        const result = getParsedMessageWithShortMentions({text, availableMentionLogins, parserOptions: {}});

        // Then only the workspace room can trigger a room mention
        expect(result).toBe('See Invoice #R00SK9Qpc9BY in <mention-report>#finance</mention-report>');
    });

    test('returns text without any mentions unchanged', () => {
        const result = getParsedMessageWithShortMentions({
            text: 'Be the change that you wish to see in the world',
            availableMentionLogins,
            userEmailDomain: TEST_COMPANY_DOMAIN,
            parserOptions: {},
        });
        expect(result).toEqual('Be the change that you wish to see in the world');
    });

    test('returns text with full user mentions handled', () => {
        const result = getParsedMessageWithShortMentions({
            text: '@here @john.doe@org.com is a generic mention @person@mail.com',
            availableMentionLogins,
            userEmailDomain: TEST_COMPANY_DOMAIN,
            parserOptions: {},
        });
        expect(result).toEqual('<mention-here>@here</mention-here> <mention-user>@john.doe@org.com</mention-user> is a generic mention <mention-user>@person@mail.com</mention-user>');
    });

    test('returns text with simple short mention transformed into full mention with domain', () => {
        const result = getParsedMessageWithShortMentions({
            text: '@john.doe is a correct short mention',
            availableMentionLogins,
            userEmailDomain: TEST_COMPANY_DOMAIN,
            parserOptions: {},
        });
        expect(result).toEqual('<mention-user>@john.doe@myCompany.com</mention-user> is a correct short mention');
    });

    test('returns text with simple short mention unchanged, when full mention was not in the available logins', () => {
        const result = getParsedMessageWithShortMentions({
            text: '@john.doe2 is not a correct short mention',
            availableMentionLogins,
            userEmailDomain: TEST_COMPANY_DOMAIN,
            parserOptions: {},
        });
        expect(result).toEqual('@john.doe2 is not a correct short mention');
    });

    test('returns text with multiple short mentions transformed into mentions with domain', () => {
        const result = getParsedMessageWithShortMentions({
            text: '@john.doe and @john.doe@othermail.com and another @person',
            availableMentionLogins,
            userEmailDomain: TEST_COMPANY_DOMAIN,
            parserOptions: {},
        });
        expect(result).toEqual(
            '<mention-user>@john.doe@myCompany.com</mention-user> and <mention-user>@john.doe@othermail.com</mention-user> and another <mention-user>@person@myCompany.com</mention-user>',
        );
    });

    test("returns text with short mention that is followed by special ' char", () => {
        const result = getParsedMessageWithShortMentions({text: `this is @john.doe's mention`, availableMentionLogins, userEmailDomain: TEST_COMPANY_DOMAIN, parserOptions: {}});
        expect(result).toEqual(`this is <mention-user>@john.doe@myCompany.com</mention-user>&#x27;s mention`);
    });
});

describe('parseExpensiMarkWithShortMentions', () => {
    test('parses Markdown up to the App markup limit', () => {
        // Given a bold Markdown range at the App markup limit, because live formatting must still work through the configured limit.
        const text = `*${'a'.repeat(CONST.MAX_MARKUP_LENGTH - 2)}*`;

        // When the message is parsed with short-mention support.
        const result = parseExpensiMarkWithShortMentions(text, [], []);

        // Then the parser should return the bold range instead of stopping at the library's lower default limit.
        expect(result).toContainEqual({type: 'bold', start: 1, length: CONST.MAX_MARKUP_LENGTH - 2});
    });
});
