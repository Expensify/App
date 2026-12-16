/**
 * Measures revealing a streamed Concierge reply: the draft shows one more character of the reply on each step
 * until the whole reply is visible.
 */
import {getNextVisibleConciergeDraftMarkdown} from '@pages/inbox/conciergeDraftState';

import {measureFunction} from 'reassure';

const REPLY_LENGTHS = [1000, 2500, 5000];

/** A reply shaped like a Concierge help answer: headings, paragraphs, bold settings, links and lists. */
function buildReplyMarkdown(length: number): string {
    let markdown = '';
    for (let section = 1; markdown.length < length; section++) {
        markdown +=
            `## ${section}. Approvals\n\nReports go to the **approver** set in the workspace, see [the help site](https://help.expensify.com).\n\n` +
            '- **Approval mode**: submit and approve, or *advanced approval*.\n- **Approver**: who reviews each report before `Pay`.\n\n';
    }
    return markdown.slice(0, length);
}

describe('conciergeDraftState', () => {
    for (const length of REPLY_LENGTHS) {
        test(`[getNextVisibleConciergeDraftMarkdown] reveal a reply with ${length} characters`, async () => {
            // Given a long reply that has fully arrived
            const reply = buildReplyMarkdown(length);

            // When the draft reveals it step by step from the first character
            await measureFunction(() => {
                let visible = {bodyMarkdown: '', sourceMarkdown: '', sourceOffset: 0};
                while (visible.sourceOffset < reply.length) {
                    const next = getNextVisibleConciergeDraftMarkdown(visible.bodyMarkdown, reply, visible.sourceOffset, visible.sourceMarkdown);
                    if (next.sourceOffset <= visible.sourceOffset) {
                        break;
                    }
                    visible = next;
                }
            });

            // Then reassure measures the work of every step the reveal takes
        });
    }
});
