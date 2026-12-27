import formatClipboardContent from '@libs/Clipboard/formatClipboardContent';
import resolveComposerPaste from '@libs/Clipboard/resolveComposerPaste';
import transformPastedHTML, {isEditorMarkdownWrapper} from '@libs/Clipboard/transformPastedHTML';
import Parser from '@libs/Parser';

describe('formatClipboardContent', () => {
    it('keeps a single message and its HTML flavor', () => {
        // Given one copied message
        const source = '<div>only one</div>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then plain text is readable and HTML still carries the markup for a rich paste
        expect(content.plainText).toBe('only one');
        expect(content.html).toBe(source);
    });

    it('keeps a line break between messages in plain text and keeps the HTML flavor', () => {
        // Given two copied messages wrapped the way a painted selection serializes them
        const source = '<div>first message</div><div>second message</div>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then plain text keeps the boundary and HTML still carries the source
        expect(content.plainText).toBe('first message\nsecond message');
        expect(content.html).toBe(source);
        expect(content.plainText).not.toContain('\n\n\n');
    });

    it('does not turn the newline between block tags into a blank line', () => {
        // Given serialized messages separated by a newline between the tags, which is not a blank paragraph
        // When both clipboard flavors are built
        const content = formatClipboardContent({html: '<div>a</div>\n<div>b</div>'});

        // Then the messages stay on adjacent lines, because the tag boundary is not another paragraph
        expect(content.plainText).toBe('a\nb');
    });

    it('keeps a paragraph break from consecutive break tags', () => {
        // Given a message whose paragraph break is two break tags, not a block-tag boundary
        // When both clipboard flavors are built
        const content = formatClipboardContent({html: 'first paragraph<br><br>second paragraph'});

        // Then the paragraph break remains a blank line in plain text
        expect(content.plainText).toBe('first paragraph\n\nsecond paragraph');
    });

    it('keeps a named link in HTML and copies only its readable text', () => {
        // Given a named link, which a plain-text destination must not show as Markdown
        const source = '<a href="https://expensify.com">Expensify</a>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then HTML keeps the link and plain text keeps only the visible name
        expect(content.html).toBe(source);
        expect(content.plainText).toBe('Expensify');
        expect(content.plainText).not.toContain('](');
    });

    it('strips inline formatting from plain text without adding Markdown markers', () => {
        // Given inline formatting, which plain text should not restate as Markdown syntax
        const source = '<strong>bold</strong> and <em>italic</em>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then the readable words remain and the HTML flavor still carries the formatting
        expect(content.plainText).toBe('bold and italic');
        expect(content.html).toBe(source);
    });

    it('copies a code block as its text', () => {
        // Given a code block, whose text a plain-text destination should receive without fence markers
        const source = '<pre>const amount = 10;</pre>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then the code text is copied and the HTML flavor is unchanged
        expect(content.plainText).toBe('const amount = 10;');
        expect(content.html).toBe(source);
    });

    it('keeps blank lines that are part of a code block', () => {
        // Given a code block whose blank lines belong to the copied text, not to a message separator
        const source = '<pre>first\n\n\nlast</pre>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then plain text keeps every newline, because collapsing them would change the code in a plain-text paste
        expect(content.plainText).toBe('first\n\n\nlast');
        expect(content.html).toBe(source);
    });

    it('copies a quote as its text', () => {
        // Given a quote, which plain text should not prefix with Markdown quote syntax
        const source = '<blockquote>quoted message</blockquote>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html: source});

        // Then the quoted words are copied and the HTML flavor is unchanged
        expect(content.plainText).toBe('quoted message');
        expect(content.html).toBe(source);
    });

    it('resolves a mention with the supplied name maps', () => {
        // Given mention tags whose visible names are known only through the caller maps
        const source = 'hey <mention-user accountID="42"></mention-user> in <mention-report reportID="7"></mention-report>';
        const accountIDToName: Record<string, string> = {};
        accountIDToName['42'] = 'Ada Lovelace';
        const reportIDToName: Record<string, string> = {};
        reportIDToName['7'] = '#general';

        // When both clipboard flavors are built with those maps
        const content = formatClipboardContent(
            {html: source},
            {
                accountIDToName,
                reportIDToName,
            },
        );

        // Then plain text names the person and the room, and both HTML mentions carry those names for apps that read HTML
        expect(content.plainText).toBe('hey @Ada Lovelace in #general');
        expect(content.html).toBe('hey <mention-user accountID="42">@Ada Lovelace</mention-user> in <mention-report reportID="7">#general</mention-report>');
    });

    it('keeps an unknown room mention empty instead of guessing a name', () => {
        // Given a room mention whose name is not in the caller map
        const source = 'see <mention-report reportID="9"/>';

        // When the clipboard flavors are built without that room
        const content = formatClipboardContent({html: source}, {reportIDToName: {}});

        // Then the HTML is unchanged, because inventing a name would mislabel the room
        expect(content.html).toBe(source);
    });

    it('keeps an unknown user mention empty instead of guessing a name', () => {
        // Given a user mention whose name is not in the caller map
        const source = 'Ask <mention-user accountID="42"></mention-user> for an update';

        // When the clipboard flavors are built without that person
        const content = formatClipboardContent({html: source}, {accountIDToName: {}});

        // Then the HTML is unchanged, because inventing a name would mislabel the person
        expect(content.html).toBe(source);
    });

    it('keeps a user mention when the copied HTML is pasted back into the composer', async () => {
        // Given a copied mention whose HTML now carries the visible name
        const source = 'Ask <mention-user accountID="42"></mention-user> for an update';
        const accountIDToName: Record<string, string> = {};
        accountIDToName['42'] = 'Ada';
        const content = formatClipboardContent({html: source}, {accountIDToName});

        // When that HTML is pasted back, without passing a name map to the composer
        const markdown = await transformPastedHTML(content.html, 'Ask  for an update');

        // Then the draft keeps the mention, because an empty tag would paste as @Hidden or disappear
        expect(content.html).toBe('Ask <mention-user accountID="42">@Ada</mention-user> for an update');
        expect(markdown).toBe('Ask @Ada for an update');
    });

    it('leaves an already plain message unchanged and writes no HTML flavor', () => {
        // Given a system message that is already plain text and contains characters that look like markup
        const source = 'Workspace <Team> & Co';

        // When the plain-text clipboard path is used
        const content = formatClipboardContent({plainText: source});

        // Then the name is copied literally, because parsing it as HTML would drop the bracketed word
        expect(content).toEqual({html: '', plainText: source});
    });

    it('turns a break tag into a plain-text line break', () => {
        // Given a line break inside one message, which is not a boundary between two messages
        // When both clipboard flavors are built
        const content = formatClipboardContent({html: 'first line<br>second line'});

        // Then the break remains a newline in plain text
        expect(content.plainText).toBe('first line\nsecond line');
    });

    it('writes list numbers and bullets into plain text and keeps the lists in HTML', () => {
        // Given a stored message with a numbered list followed by a bullet list, as Copy message reads it
        const html = '<ol><li>Click <strong>Create</strong></li><li>Submit</li></ol><ul><li>Check the receipt</li></ul>';

        // When both clipboard flavors are built
        const content = formatClipboardContent({html});

        // Then plain text shows the markers the chat draws, and HTML keeps real lists for rich-text destinations
        expect(content.plainText).toBe('1. Click Create\n2. Submit\n• Check the receipt');
        expect(content.html).toBe(html);
    });
});

describe('resolveComposerPaste', () => {
    const toMarkdown = (html: string) => (html.includes('empty') ? '   ' : `md:${html}`);

    it('uses converted HTML when the flavor has content', () => {
        // Given HTML that converts to real composer content
        // When the composer chooses a paste flavor
        const paste = resolveComposerPaste('<div>first</div>', toMarkdown);

        // Then the converted HTML is used, because that is the flavor that keeps formatting
        expect(paste).toEqual({kind: 'html', markdown: 'md:<div>first</div>'});
    });

    it('falls back when HTML is empty', () => {
        // Given an HTML flavor that is only whitespace
        // When the composer chooses a paste flavor
        const paste = resolveComposerPaste('   ', toMarkdown);

        // Then plain text is used, because empty HTML must not hide a valid plain-text flavor
        expect(paste).toEqual({kind: 'plain'});
    });

    it('falls back when HTML does not convert to content', () => {
        // Given HTML that converts to nothing the composer can insert
        // When the composer chooses a paste flavor
        const paste = resolveComposerPaste('<div>empty</div>', toMarkdown);

        // Then plain text is used, because unsupported HTML must not paste nothing
        expect(paste).toEqual({kind: 'plain'});
    });

    it('converts an external direction paragraph that contains a real link', () => {
        // Given HTML another app can produce, where the direction is not evidence that the text is already Markdown
        const html = '<p dir="ltr"><a href="https://expensify.com">Expensify</a></p>';

        // When the shared resolver chooses a flavor
        const paste = resolveComposerPaste(html, toMarkdown);

        // Then the link is converted, because rejecting every direction paragraph would drop the target
        expect(paste).toEqual({kind: 'html', markdown: `md:${html}`});
    });

    it('keeps list numbers and bullets when a copied list is pasted', () => {
        // Given the HTML flavor of a copied list, which the Markdown conversion would paste without markers
        const html = '<ol><li>Click <strong>Create</strong></li><li>Submit</li></ol><ul><li>Check the receipt</li></ul>';

        // When the composer converts it with the real parser
        const paste = resolveComposerPaste(html, (value) => Parser.htmlToMarkdown(value));

        // Then every item is pasted with its marker, the same as a painted selection of that list
        expect(paste).toEqual({kind: 'html', markdown: '1. Click *Create*\n2. Submit\n• Check the receipt'});
    });
});

describe('transformPastedHTML', () => {
    it('uses converted HTML when the plain flavor is different', async () => {
        // Given semantic HTML whose readable text is not the plain flavor
        const html = '<strong>hello</strong> <a href="https://expensify.com">Expensify</a>';

        // When the native composer converts the paste
        const markdown = await transformPastedHTML(html, 'different plain');

        // Then the link target is kept, because the plain flavor does not contain it
        expect(markdown).toBe('*hello* [Expensify](https://expensify.com)');
    });

    it('keeps the original plain text, including its spaces, when HTML converts to nothing', async () => {
        // Given HTML that has no visible content and a plain flavor whose spaces matter
        // When conversion finds nothing to insert
        const markdown = await transformPastedHTML('<div> </div>', '  kept  ');

        // Then the plain flavor is inserted with its spaces, because trimming it would change what the user copied
        expect(markdown).toBe('  kept  ');
    });

    it('keeps an external direction paragraph link', async () => {
        // Given another app's direction paragraph with a named link
        const html = '<p dir="ltr">See <a href="https://expensify.com">Expensify</a></p>';

        // When the native composer converts it
        const markdown = await transformPastedHTML(html, 'See Expensify');

        // Then the target survives, because text direction is not evidence of an editor wrapper
        expect(markdown).toContain('https://expensify.com');
        expect(markdown).not.toBe('See Expensify');
    });

    it('does not format a native editor wrapper around literal Markdown', async () => {
        // Given the editor wrapper around Markdown that is already the plain flavor
        const plainText = '*hello* [Expensify](https://expensify.com)';
        const html = `<p dir="ltr"><span>${plainText}</span></p>`;

        // When the wrapper is recognized
        const markdown = await transformPastedHTML(html, plainText);

        // Then the stored Markdown is kept, because converting the styling would format it again
        expect(isEditorMarkdownWrapper(html, plainText)).toBe(true);
        expect(markdown).toBe(plainText);
    });
});
