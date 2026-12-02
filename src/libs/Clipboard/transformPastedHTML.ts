import Log from '@libs/Log';
/**
 * Turns pasted HTML into the Markdown the native composer stores.
 * A failed conversion keeps the original plain text so the paste still lands.
 */
import Parser from '@libs/Parser';

import type {ChildNode, Element} from 'domhandler';

import {ElementType} from 'domelementtype';
import {DomUtils, parseDocument} from 'htmlparser2';

import resolveComposerPaste from './resolveComposerPaste';

function isElement(node: ChildNode): node is Element {
    return node.type === ElementType.Tag;
}

function descendantsAreStyleOnly(element: Element): boolean {
    for (const child of element.children) {
        if (child.type === ElementType.Text) {
            continue;
        }
        if (!isElement(child) || (child.name !== 'span' && child.name !== 'br')) {
            return false;
        }
        if (child.name === 'span' && !descendantsAreStyleOnly(child)) {
            return false;
        }
    }
    return true;
}

/**
 * The native editor can wrap the draft's existing Markdown in a direction paragraph and styling spans.
 * That wrapper is not a copied message, so converting it would format the Markdown a second time.
 */
function isEditorMarkdownWrapper(html: string, plainText: string): boolean {
    if (!html.startsWith('<p dir="ltr">')) {
        return false;
    }

    const parsed = parseDocument(html);
    const root = parsed.children.find((child) => isElement(child));
    if (!root || root.name !== 'p' || root.attribs.dir !== 'ltr' || parsed.children.some((child) => isElement(child) && child !== root)) {
        return false;
    }
    if (!descendantsAreStyleOnly(root)) {
        return false;
    }
    return DomUtils.textContent(root) === plainText;
}

async function transformPastedHTML(html: string, plainText: string, reportIDToName?: Record<string, string>): Promise<string> {
    if (isEditorMarkdownWrapper(html, plainText)) {
        return plainText;
    }

    try {
        const converted = resolveComposerPaste(html, (value) => Parser.htmlToMarkdown(value, {reportIDToName}));
        return converted.kind === 'html' ? converted.markdown : plainText;
    } catch {
        // The clipboard can contain another app's markup. Keep the plain flavor and do not log that markup.
        Log.hmmm('Pasted HTML could not be converted');
        return plainText;
    }
}

export default transformPastedHTML;
export {isEditorMarkdownWrapper};
