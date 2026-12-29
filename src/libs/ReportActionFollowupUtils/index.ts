import type {Element} from 'domhandler';

import {DomUtils, parseDocument} from 'htmlparser2';

type Followup = {
    text: string;
    response?: string;
    source?: string;
};

/**
 * Copies the answer out of the original HTML instead of serializing the parsed nodes. Parsing decodes entities,
 * so serialized text such as `&lt;a&gt;` could turn into a live tag in a message attributed to Concierge.
 */
function getFollowupResponseHtml(html: string, responseElement: Element): string {
    const startIndex = responseElement.children.at(0)?.startIndex ?? null;
    if (startIndex === null || responseElement.endIndex === null) {
        return '';
    }
    // endIndex is the end of the closing tag, so the last `</` before it is where the answer stops.
    return html.slice(startIndex, html.lastIndexOf('</', responseElement.endIndex));
}

/**
 * Parses followup data from a <followup-list> HTML element.
 * @param html - The HTML string to parse for <followup-list> elements
 * @returns null if no <followup-list> exists, empty array [] if the followup-list has the 'selected' attribute (resolved state), or an array of followup objects if unresolved
 */
function parseFollowupsFromHtml(html: string): Followup[] | null {
    const doc = parseDocument(html, {withStartIndices: true, withEndIndices: true});
    const followupListElements = DomUtils.getElementsByTagName('followup-list', doc, true);
    if (followupListElements.length === 0) {
        return null;
    }

    // There will be only one follow up list
    const followupList = followupListElements.at(0);
    if (!followupList) {
        return null;
    }
    if (DomUtils.hasAttrib(followupList, 'selected')) {
        return [];
    }

    const source = DomUtils.getAttributeValue(followupList, 'source');
    const followupElements = DomUtils.getElementsByTagName('followup', followupList, true);
    return followupElements.map((followupEl) => {
        const followupTextElement = DomUtils.getElementsByTagName('followup-text', followupEl, true).at(0);
        const followupResponseElement = DomUtils.getElementsByTagName('followup-response', followupEl, true).at(0);
        const text = followupTextElement ? DomUtils.textContent(followupTextElement) : '';
        const response = followupResponseElement ? getFollowupResponseHtml(html, followupResponseElement) : undefined;
        return {text, response, source};
    });
}

export {parseFollowupsFromHtml};
export type {Followup};
