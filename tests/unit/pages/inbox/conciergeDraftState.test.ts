import {applyConciergeDraftEvent, getCachedDraft, setCachedDraft} from '@pages/inbox/conciergeDraftState';

import CONST from '@src/CONST';
import type {PersonalDetailsList} from '@src/types/onyx';

const REPORT_ID = '123';
const REPORT_ACTION_ID = '456';
const CREATED = '2026-04-03 10:00:00.000';
const STREAM_SESSION_ID = 'stream-session-1';

function createDraftEvent(overrides?: Partial<Parameters<typeof applyConciergeDraftEvent>[1]>) {
    return {
        reportID: REPORT_ID,
        reportActionID: REPORT_ACTION_ID,
        streamSessionID: STREAM_SESSION_ID,
        sequence: 1,
        status: 'started' as const,
        created: CREATED,
        finalRenderedHTML: '<comment>Hello, <strong>world</strong>!</comment>',
        ...overrides,
    };
}

function getFirstMessageHTML(draft: ReturnType<typeof applyConciergeDraftEvent>) {
    const message = draft?.reportAction.message;

    if (!Array.isArray(message)) {
        return undefined;
    }

    return message.at(0)?.html;
}

function getFirstMessageText(draft: ReturnType<typeof applyConciergeDraftEvent>) {
    const message = draft?.reportAction.message;

    if (!Array.isArray(message)) {
        return undefined;
    }

    return message.at(0)?.text;
}

describe('conciergeDraftState', () => {
    it('should create a synthetic Concierge draft action from the first streamed snapshot', () => {
        // Given the first streamed HTML snapshot of a Concierge reply
        // When it is applied with no draft on screen
        const draft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // Then a Concierge action shows that HTML
        expect(draft?.reportAction.reportActionID).toBe(REPORT_ACTION_ID);
        expect(draft?.reportAction.actorAccountID).toBe(CONST.ACCOUNT_ID.CONCIERGE);
        expect(draft?.reportAction.created).toBe(CREATED);
        expect(getFirstMessageHTML(draft)).toBe('<comment>Hello, <strong>world</strong>!</comment>');
        expect(getFirstMessageText(draft)).toBe('Hello, world!');
    });

    it('should update the same draft session when a newer sequence arrives', () => {
        // Given a draft on screen
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // When a newer snapshot of the same stream arrives
        const updatedDraft = applyConciergeDraftEvent(
            initialDraft,
            createDraftEvent({
                sequence: 2,
                status: 'updated',
                finalRenderedHTML: '<comment>Hello, <strong>streaming</strong> world!</comment>',
            }),
            REPORT_ID,
        );

        // Then the draft shows the newer HTML
        expect(updatedDraft?.sequence).toBe(2);
        expect(getFirstMessageHTML(updatedDraft)).toContain('<strong>streaming</strong>');
    });

    it('does not create a draft from an event without HTML', () => {
        // Given a draft event that carries only Markdown
        const event = createDraftEvent({finalRenderedHTML: undefined, bodyMarkdown: 'Hello, **world**!'});

        // When it is applied with no draft on screen
        const draft = applyConciergeDraftEvent(null, event, REPORT_ID);

        // Then nothing is shown, because drafts render only from HTML
        expect(draft).toBeNull();
    });

    it('should resolve user mentions in the draft text from the passed personal details', () => {
        // Given final HTML that mentions a user by accountID, and a personal details list that knows that user
        const mentionedAccountID = 5;
        const finalRenderedHTML = `<comment>Ask <mention-user accountID="${mentionedAccountID}"/> about it</comment>`;
        const personalDetailsList: PersonalDetailsList = {[mentionedAccountID]: {accountID: mentionedAccountID, login: 'alice@example.com'}};

        // When the completed event is applied with that list
        const draft = applyConciergeDraftEvent(null, createDraftEvent({status: 'completed', finalRenderedHTML}), REPORT_ID, personalDetailsList);

        // Then the text form of the message names the mentioned user instead of hiding it
        expect(getFirstMessageText(draft)).toBe('Ask @alice@example.com about it');
    });

    it('should keep the room mention in the HTML and convert it to a placeholder in the text', () => {
        // Given a Concierge reply whose final HTML from the server mentions a room by reportID only
        const finalRenderedHTML = '<comment>Ask in <mention-report reportID="987654"></mention-report></comment>';

        // When the completed event is applied
        const draft = applyConciergeDraftEvent(null, createDraftEvent({status: 'completed', finalRenderedHTML}), REPORT_ID);

        // Then the HTML still holds the mention that the draft renders, and the unused text gets a placeholder instead of #Hidden
        expect(getFirstMessageHTML(draft)).toBe(finalRenderedHTML);
        expect(getFirstMessageText(draft)).toBe('Ask in #room');
    });

    it('should ignore stale events from the same stream session', () => {
        // Given a draft at sequence 3
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent({sequence: 3}), REPORT_ID);

        // When an older snapshot of the same stream arrives late
        const staleDraft = applyConciergeDraftEvent(
            initialDraft,
            createDraftEvent({
                sequence: 2,
                status: 'updated',
                finalRenderedHTML: '<comment>This should be ignored</comment>',
            }),
            REPORT_ID,
        );

        // Then the draft keeps the newer text
        expect(staleDraft).toBe(initialDraft);
        expect(getFirstMessageText(staleDraft)).toBe('Hello, world!');
    });

    it('should keep the draft visible through completion with the final HTML', () => {
        // Given a streamed draft on screen
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // When the completed event brings the final HTML
        const completedDraft = applyConciergeDraftEvent(
            initialDraft,
            createDraftEvent({
                sequence: 2,
                status: 'completed',
                finalRenderedHTML: '<comment><strong>Server rendered</strong></comment>',
            }),
            REPORT_ID,
        );

        // Then the same draft shows the final HTML as completed
        expect(completedDraft?.status).toBe('completed');
        expect(getFirstMessageHTML(completedDraft)).toBe('<comment><strong>Server rendered</strong></comment>');
        expect(getFirstMessageText(completedDraft)).toBe('Server rendered');
    });

    it('keeps the current HTML when a completed event has none', () => {
        // Given a streamed draft on screen
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // When the completed event has no HTML
        const completedDraft = applyConciergeDraftEvent(initialDraft, createDraftEvent({sequence: 2, status: 'completed', finalRenderedHTML: undefined}), REPORT_ID);

        // Then the draft completes with the HTML already on screen
        expect(completedDraft?.status).toBe('completed');
        expect(getFirstMessageHTML(completedDraft)).toBe(getFirstMessageHTML(initialDraft));
    });

    it('should clear the active draft when the same stream session fails', () => {
        // Given a draft on screen
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // When the same stream fails
        const failedDraft = applyConciergeDraftEvent(
            initialDraft,
            createDraftEvent({
                sequence: 2,
                status: 'failed',
                terminalReason: 'lostLease',
                finalRenderedHTML: undefined,
            }),
            REPORT_ID,
        );

        // Then the draft is removed
        expect(failedDraft).toBeNull();
    });

    it('should ignore events for a different report', () => {
        // Given a draft on screen
        const initialDraft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);

        // When an event for another report arrives
        const otherReportDraft = applyConciergeDraftEvent(
            initialDraft,
            createDraftEvent({
                reportID: '999',
                sequence: 2,
                status: 'updated',
                finalRenderedHTML: '<comment>Different report</comment>',
            }),
            REPORT_ID,
        );

        // Then this report's draft is unchanged
        expect(otherReportDraft).toBe(initialDraft);
    });

    describe('draftCache', () => {
        // Always start clean so tests don't leak state into each other.
        beforeEach(() => {
            setCachedDraft(REPORT_ID, null);
        });

        it('returns null for an unseen reportID', () => {
            // Given no draft was cached for a report
            // When reading that report's draft
            // Then there is none
            expect(getCachedDraft('never-stored')).toBeNull();
        });

        it('persists a draft across set/get and survives across calls (the remount survival contract)', () => {
            // Given a cached draft
            const draft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);
            expect(draft).not.toBeNull();
            setCachedDraft(REPORT_ID, draft);

            // When it is read again, as a remount would
            // Then the same instance comes back each time
            expect(getCachedDraft(REPORT_ID)).toBe(draft);
            expect(getCachedDraft(REPORT_ID)).toBe(draft);
        });

        it('evicts when set to null (completed/failed/cleared reducer return)', () => {
            // Given a cached draft
            const draft = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);
            setCachedDraft(REPORT_ID, draft);
            expect(getCachedDraft(REPORT_ID)).not.toBeNull();

            // When the reducer returns null
            setCachedDraft(REPORT_ID, null);

            // Then the cache entry is gone
            expect(getCachedDraft(REPORT_ID)).toBeNull();
        });

        it('keeps entries scoped per reportID (no cross-talk)', () => {
            // Given drafts for two reports
            const draftA = applyConciergeDraftEvent(null, createDraftEvent(), REPORT_ID);
            const draftB = applyConciergeDraftEvent(null, createDraftEvent({reportID: 'other'}), 'other');

            // When both are cached
            setCachedDraft(REPORT_ID, draftA);
            setCachedDraft('other', draftB);

            // Then each report reads its own draft
            expect(getCachedDraft(REPORT_ID)).toBe(draftA);
            expect(getCachedDraft('other')).toBe(draftB);
        });
    });
});
