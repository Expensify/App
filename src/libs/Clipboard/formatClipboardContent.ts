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

const EMPTY_ROOM_MENTION = /<mention-report reportID="?(\d+)"?(?: *\/>|><\/mention-report>)/gi;

/**
 * Puts the room name inside each empty room mention whose name is known.
 * Apps that read the HTML flavor would otherwise show nothing, turning "Ask #team for an update" into "Ask for an update".
 */
function nameRoomMentions(html: string, reportIDToName: Record<string, string> | undefined): string {
    if (!reportIDToName) {
        return html;
    }
    return html.replaceAll(EMPTY_ROOM_MENTION, (match, reportID: string) => {
        const name = reportIDToName[reportID];
        return name ? `<mention-report reportID="${reportID}">${Str.htmlEncode(name)}</mention-report>` : match;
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

    return {
        html: nameRoomMentions(source.html, extras?.reportIDToName),
        plainText: getClipboardText(source.html, extras?.reportIDToName, extras?.accountIDToName),
    };
}

export default formatClipboardContent;
