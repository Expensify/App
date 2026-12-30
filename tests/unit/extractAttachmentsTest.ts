import extractAttachments from '@components/Attachments/AttachmentCarousel/extractAttachments';

import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

const ACCOUNT_ID = 1;
const REPORT_ID = '100';
const REPORT_ACTION_ID = '200';
const VIDEO_SOURCE = 'https://www.expensify.com/chat-attachments/123/w_abc123';

function extractNoteAttachments(note: string) {
    return extractAttachments(CONST.ATTACHMENT_TYPE.NOTE, {
        privateNotes: {[ACCOUNT_ID]: {note}},
        accountID: ACCOUNT_ID,
        report: undefined,
        isReportArchived: false,
        currentUserAccountID: ACCOUNT_ID,
    });
}

describe('extractAttachments', () => {
    it('uses data-name as the video file name when it is present', () => {
        // Given a video tag with a data-name attribute and a different inner text
        const note = `<video data-expensify-source="${VIDEO_SOURCE}" data-name="original.mp4">other.mp4</video>`;

        // When the attachments are extracted
        const attachments = extractNoteAttachments(note);

        // Then the stored data-name is preferred
        expect(attachments.at(0)?.file?.name).toBe('original.mp4');
    });

    it('uses the inner text as the video file name when data-name is missing', () => {
        // Given a server-rendered video tag that carries the original file name only as its inner text
        const note = `<video data-expensify-source="${VIDEO_SOURCE}">clip.mp4</video>`;

        // When the attachments are extracted
        const attachments = extractNoteAttachments(note);

        // Then the original file name is used instead of the storage key from the URL
        expect(attachments.at(0)?.file?.name).toBe('clip.mp4');
    });

    it('falls back to the URL file name when data-name and inner text are missing', () => {
        // Given a video tag with neither data-name nor inner text
        const note = `<video data-expensify-source="${VIDEO_SOURCE}"></video>`;

        // When the attachments are extracted
        const attachments = extractNoteAttachments(note);

        // Then the last part of the source URL is used, since there is no other name to use
        expect(attachments.at(0)?.file?.name).toBe('w_abc123');
    });

    it('does not use text that follows a video as its file name', () => {
        // Given an empty video tag followed by regular comment text
        const note = `<video data-expensify-source="${VIDEO_SOURCE}"></video>Some comment`;

        // When the attachments are extracted
        const attachments = extractNoteAttachments(note);

        // Then the text outside the video tag is ignored
        expect(attachments.at(0)?.file?.name).toBe('w_abc123');
    });

    it('uses the raw URL file name for an image in a private note whose source has malformed percent-encoding', () => {
        // Given a private note with an image whose URL ends in an invalid percent-escape
        const note = '<img src="https://example.com/images/100%.png" />';

        // When the attachments are extracted to open the carousel
        const attachments = extractNoteAttachments(note);

        // Then the raw file name is used instead of the extraction throwing
        expect(attachments.at(0)?.file?.name).toBe('100%.png');
    });

    it('uses the raw URL file name for an image in a chat message whose source has malformed percent-encoding', () => {
        // Given a chat message from another participant with an image whose URL ends in a truncated multi-byte escape,
        // which the server stores as is
        const report: Report = {reportID: REPORT_ID};
        const reportAction = {
            reportActionID: REPORT_ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2026-11-25 20:25:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '<img src="https://example.com/images/price%E2%82.png" alt="x" />', text: '[Attachment]'}],
        } as ReportAction;

        // When the attachments are extracted to open the carousel for that chat
        const attachments = extractAttachments(CONST.ATTACHMENT_TYPE.REPORT, {
            reportActions: {[REPORT_ACTION_ID]: reportAction},
            report,
            isReportArchived: false,
            visibleReportActionsData: {[REPORT_ID]: {[REPORT_ACTION_ID]: true}},
            currentUserAccountID: ACCOUNT_ID,
        });

        // Then the message's image is listed with the raw file name instead of the extraction throwing
        expect(attachments).toHaveLength(1);
        expect(attachments.at(0)?.reportActionID).toBe(REPORT_ACTION_ID);
        expect(attachments.at(0)?.file?.name).toBe('price%E2%82.png');
    });

    it('lists the images of a description change from the original message of a modified expense action', () => {
        // Given a modified expense action that changes the description from one image to another, whose message
        // has no html (as the optimistic action does), since the UI renders it from the original message instead
        const report: Report = {reportID: REPORT_ID};
        const newImageSource = 'https://example.com/images/new.png';
        const oldImageSource = 'https://example.com/images/old.png';
        const modifiedExpenseAction = {
            reportActionID: REPORT_ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            created: '2026-11-25 20:25:00.000',
            message: [
                {type: CONST.REPORT.MESSAGE.TYPE.TEXT, style: 'strong', text: 'You'},
                {type: CONST.REPORT.MESSAGE.TYPE.TEXT, style: 'normal', text: " modified expense ''. "},
            ],
            originalMessage: {
                newComment: `<img src="${newImageSource}" alt="new.png" />`,
                oldComment: `<img src="${oldImageSource}" alt="old.png" />`,
            },
        } as ReportAction;

        // When the attachments are extracted to open the carousel for that expense
        const attachments = extractAttachments(CONST.ATTACHMENT_TYPE.REPORT, {
            reportActions: {[REPORT_ACTION_ID]: modifiedExpenseAction},
            report,
            isReportArchived: false,
            visibleReportActionsData: {[REPORT_ID]: {[REPORT_ACTION_ID]: true}},
            currentUserAccountID: ACCOUNT_ID,
        });

        // Then both images are listed, the new description first, in the order the message shows them
        expect(attachments.map((attachment) => attachment.source)).toEqual([newImageSource, oldImageSource]);
        expect(attachments.every((attachment) => attachment.reportActionID === REPORT_ACTION_ID)).toBe(true);
    });

    it('lists the images of a whisper only for the account it is whispered to', () => {
        const WHISPER_TARGET_ACCOUNT_ID = 959;
        const report: Report = {reportID: REPORT_ID};
        const whisper: ReportAction = {
            reportActionID: REPORT_ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2026-11-25 20:25:00.000',
            message: [
                {
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    html: '<img src="https://example.com/images/receipt.png" alt="x" />',
                    text: '[Attachment]',
                    whisperedTo: [WHISPER_TARGET_ACCOUNT_ID],
                },
            ],
        };

        // Given a chat whose only message is an image whispered to one account
        // When the attachments are extracted for a given account
        const getAttachmentIDsFor = (currentUserAccountID: number) =>
            extractAttachments(CONST.ATTACHMENT_TYPE.REPORT, {
                reportActions: {[REPORT_ACTION_ID]: whisper},
                report,
                isReportArchived: false,
                currentUserAccountID,
            }).map((attachment) => attachment.reportActionID);

        // Then the whisper's target gets its image
        expect(getAttachmentIDsFor(WHISPER_TARGET_ACCOUNT_ID)).toEqual([REPORT_ACTION_ID]);

        // Then anyone else does not, because the whisper is targeted to someone else
        expect(getAttachmentIDsFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toEqual([]);
    });
});
