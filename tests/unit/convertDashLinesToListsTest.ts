import convertDashLinesToLists from '@libs/convertDashLinesToLists';
import normalizeChatBlockSpacing from '@libs/normalizeChatBlockSpacing';

describe('convertDashLinesToLists', () => {
    it('turns dash lines under a heading line into a list', () => {
        // Given a Concierge-style summary where each item is a typed "- " line
        const html = 'Category drivers:<br />- Meals: <strong>+$925.70</strong><br />- Supplies: <strong>+$753</strong>';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then the items become a real list, so they render with drawn bullets and list spacing
        expect(result).toBe('Category drivers:<ul><li>Meals: <strong>+$925.70</strong></li><li>Supplies: <strong>+$753</strong></li></ul>');
    });

    it('drops the blank line after a list and keeps the text that follows', () => {
        // Given a list followed by a blank line and another paragraph
        const html = 'Intro<br />- One<br />- Two<br /><br />Next paragraph';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then the list's own margin replaces the blank line
        expect(result).toBe('Intro<ul><li>One</li><li>Two</li></ul>Next paragraph');
    });

    it('accepts typed bullet characters', () => {
        // Given items typed with a bullet character instead of a hyphen
        const html = 'List:<br />• First<br />• Second';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then both lines become list items without the marker
        expect(result).toBe('List:<ul><li>First</li><li>Second</li></ul>');
    });

    it('leaves a run with an indented sub-item as typed', () => {
        // Given an item with an indented sub-item, which a flat list would lose
        const html = '- a<br />&nbsp;&nbsp;- b';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then the run stays as text, so the nesting the person typed is kept
        expect(result).toBe(html);
    });

    it('does not move a line out of formatting that spans several lines', () => {
        // Given bold text that starts on one line and closes on a dash line
        const html = '<strong>bold<br />- a</strong>';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then nothing changes, because a list inside the bold text would break the tags apart
        expect(result).toBe(html);
    });

    it('leaves dash lines inside a quote alone', () => {
        // Given a quote whose lines start with dashes
        const html = '<blockquote>quote<br />- a<br />- b</blockquote>';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then the quote keeps every line as typed instead of converting only some of them
        expect(result).toBe(html);
    });

    it('leaves dash lines inside a code block alone', () => {
        // Given a code block whose lines start with "- "
        const html = 'Run this:<pre>- one<br />- two</pre>';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then the code renders exactly as typed
        expect(result).toBe(html);
    });

    it('leaves a hyphen that is not followed by a space alone', () => {
        // Given text that starts with a hyphen used as a minus sign
        const html = 'Temperature:<br />-5 degrees';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then it stays plain text, because a list marker needs a space after it
        expect(result).toBe(html);
    });

    it('keeps messages without dash lines unchanged', () => {
        // Given a message with line breaks but no list items
        const html = 'Line one<br />Line two<br /><br />Line three';

        // When dash lines are converted
        const result = convertDashLinesToLists(html);

        // Then every break stays where it was
        expect(result).toBe(html);
    });

    it('gets list spacing from the block spacing step', () => {
        // Given a paragraph, a blank line, and a dash list
        const html = 'Summary.<br /><br />- One<br />- Two';

        // When both steps run in the order chat uses
        const result = normalizeChatBlockSpacing(convertDashLinesToLists(html));

        // Then no break is left before the list, so only the list margin separates it from the paragraph
        expect(result).toBe('Summary.<ul><li>One</li><li>Two</li></ul>');
    });
});
