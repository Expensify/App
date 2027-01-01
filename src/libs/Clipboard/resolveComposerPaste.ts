import addListMarkers from './addListMarkers';

type ComposerPaste = {kind: 'html'; markdown: string} | {kind: 'plain'};

/**
 * The composer should use HTML only when it converts to real content.
 * Empty or unsupported HTML must not hide a valid plain-text flavor.
 * A direction paragraph is not enough to reject HTML: another app can put a real link in one.
 * List numbers and bullets are written out first, because the Markdown conversion drops them.
 */
function resolveComposerPaste(html: string, toMarkdown: (value: string) => string): ComposerPaste {
    if (!html.trim()) {
        return {kind: 'plain'};
    }

    const markdown = toMarkdown(addListMarkers(html));
    if (!markdown.trim()) {
        return {kind: 'plain'};
    }

    return {kind: 'html', markdown};
}

export default resolveComposerPaste;
