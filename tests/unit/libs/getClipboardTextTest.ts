import getClipboardText from '@libs/Clipboard/getClipboardText';

describe('getClipboardText', () => {
    const mentionedReportID = '1';
    const mentionedAccountID = '2';

    it('copies a named link as its visible text', () => {
        // Given a named link, which a plain-text destination must not show as Markdown
        // When the readable flavor is produced
        const result = getClipboardText('<a href="https://expensify.com">Expensify</a>');

        // Then the name remains and the URL is not restated as Markdown
        expect(result).toBe('Expensify');
    });

    it('resolves a report mention to the supplied room name', () => {
        // Given a room mention whose name the caller already resolved
        // When the readable flavor is produced
        const result = getClipboardText('<mention-report reportID="1"></mention-report>', {[mentionedReportID]: '#general'});

        // Then the room name is copied, because the raw tag is not readable
        expect(result).toBe('#general');
    });

    it('resolves a user mention to the supplied name', () => {
        // Given a user mention whose name the caller already resolved
        // When the readable flavor is produced
        const result = getClipboardText('<mention-user accountID="2"></mention-user>', undefined, {[mentionedAccountID]: 'user2@expensify.com'});

        // Then the name is copied instead of the account tag
        expect(result).toBe('@user2@expensify.com');
    });
});
