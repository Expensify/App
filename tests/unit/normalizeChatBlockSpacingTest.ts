import normalizeChatBlockSpacing from '@libs/normalizeChatBlockSpacing';

const GAP = '<block-gap />';

describe('normalizeChatBlockSpacing', () => {
    it('replaces a blank line between paragraphs with one gap', () => {
        // Given two paragraphs separated by a blank line, which markdown renders as two breaks
        const html = 'First paragraph.<br /><br />Second paragraph.';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the blank line becomes a single gap, so paragraphs are spaced like lists
        expect(result).toBe(`First paragraph.${GAP}Second paragraph.`);
    });

    it('collapses three or more breaks into one gap', () => {
        // Given extra blank lines, which would otherwise stack up into a tall empty area
        const html = 'One<br /><br /><br /><br />Two';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then they collapse to the same single gap as one blank line
        expect(result).toBe(`One${GAP}Two`);
    });

    it('adds a gap below a line that is only bold text', () => {
        // Given a bold-only line, which reads as a heading, followed by body text on the next line
        const html = 'Intro.<br /><br /><strong>1. Work with your expenses</strong><br />Concierge can help.';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the heading gets the same gap below it as above it
        expect(result).toBe(`Intro.${GAP}<strong>1. Work with your expenses</strong>${GAP}Concierge can help.`);
    });

    it('treats a bold line at the start of the message as a heading', () => {
        // Given a message that opens with a bold-only line
        const html = '<strong>Summary</strong><br />Body text.';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the first line is spaced like any other heading
        expect(result).toBe(`<strong>Summary</strong>${GAP}Body text.`);
    });

    it('leaves bold words inside a sentence alone', () => {
        // Given bold text that shares its line with regular text
        const html = 'Export a report as a <strong>PDF</strong> today.<br />Next line.';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then it is not treated as a heading, because only whole bold lines are
        expect(result).toBe(html);
    });

    it('does not double the space next to a list', () => {
        // Given a heading and paragraph followed by a list, then a blank line and the next heading
        const html = '<strong>Reports</strong><br />Text.<br /><ul><li>One</li></ul><br /><br /><strong>Next</strong><br />More.';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then breaks and gaps touching the list are dropped, because the list margin already supplies the gap
        expect(result).toBe(`<strong>Reports</strong>${GAP}Text.<ul><li>One</li></ul><strong>Next</strong>${GAP}More.`);
    });

    it('drops gaps at the start and end of the message', () => {
        // Given a message that begins and ends with blank lines
        const html = '<br /><br />Hello<br /><br />';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then no empty space is added above or below the message
        expect(result).toBe('Hello');
    });

    it('keeps single line breaks inside a paragraph', () => {
        // Given lines separated by single breaks, like an address
        const html = '123 Main St<br />Springfield';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then they stay as plain line breaks
        expect(result).toBe(html);
    });

    it('keeps blank lines inside a code block', () => {
        // Given a code block with blank lines between statements
        const html = 'Example:<br /><br /><pre>const a = 1;<br /><br /><br />const b = 2;</pre>';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the code keeps every blank line, and only the gap before the block is removed because the block has its own margin
        expect(result).toBe('Example:<pre>const a = 1;<br /><br /><br />const b = 2;</pre>');
    });

    it('adds a gap below each of several bold lines in a row', () => {
        // Given back-to-back bold lines, like a list of labels
        const html = '<strong>Name</strong><br /><strong>Date</strong><br />Body';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then each bold line gets the same gap, not only the first one
        expect(result).toBe(`<strong>Name</strong>${GAP}<strong>Date</strong>${GAP}Body`);
    });
});
