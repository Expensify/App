import {Str} from 'expensify-common';

import getClipboardText from './getClipboardText';

type ClipboardContent = {
    html: string;
    plainText: string;
};

type ClipboardContentExtras = {
    reportIDToName?: Record<string, string>;
    accountIDToName?: Record<string, string>;
};

type ClipboardSource = {html: string} | {plainText: string};

const EMPTY_USER_MENTION = /<mention-user accountID="?(\d+)"?(?: *\/>|><\/mention-user>)/gi;
const EMPTY_ROOM_MENTION = /<mention-report reportID="?(\d+)"?(?: *\/>|><\/mention-report>)/gi;

/**
 * Puts the visible name inside an empty mention whose name is known.
 * Apps that read the HTML flavor would otherwise drop it, turning "Ask @Ada for an update" into "Ask for an update".
 * The name stays as text inside the tag so pasting the HTML back still produces that mention.
 */
function nameEmptyMention(html: string, pattern: RegExp, attribute: string, names: Record<string, string> | undefined, tag: string, formatName: (name: string) => string): string {
    if (!names) {
        return html;
    }
    return html.replaceAll(pattern, (match, id: string) => {
        const name = names[id];
        return name ? `<${tag} ${attribute}="${id}">${Str.htmlEncode(formatName(name))}</${tag}>` : match;
    });
}

/**
 * Turns one copied chat string into the two clipboard flavors.
 * An HTML source keeps its markup and derives readable plain text. It does not add Markdown syntax.
 * A plain-text source is copied unchanged, so a name like `<Team>` is not parsed as HTML.
 */
function formatClipboardContent(source: ClipboardSource, extras?: ClipboardContentExtras): ClipboardContent {
    if ('plainText' in source) {
        return {html: '', plainText: source.plainText};
    }

    if (!source.html) {
        return {html: '', plainText: ''};
    }

    const htmlWithUserNames = nameEmptyMention(source.html, EMPTY_USER_MENTION, 'accountID', extras?.accountIDToName, 'mention-user', (name) => `@${Str.removeSMSDomain(name)}`);
    return {
        html: nameEmptyMention(htmlWithUserNames, EMPTY_ROOM_MENTION, 'reportID', extras?.reportIDToName, 'mention-report', (name) => name),
        plainText: getClipboardText(source.html, extras?.reportIDToName, extras?.accountIDToName),
    };
}

export default formatClipboardContent;
