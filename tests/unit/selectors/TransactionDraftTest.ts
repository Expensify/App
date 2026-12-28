import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import {iouRequestStartDraftSelector, navigateGlobalCreateDraftSelector, scanStepDraftSelector} from '@selectors/TransactionDraft';

// A minimal draft with the fields a scan writes, so the tests can tell which of them reach the selector output
const draft = {
    transactionID: '1',
    reportID: '10',
    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
    amount: 0,
    isFromGlobalCreate: true,
    isFromFloatingActionButton: true,
    comment: {comment: 'Lunch'},
    currency: CONST.CURRENCY.USD,
    created: '2026-12-17',
    merchant: '',
} as Transaction;

const receipt = {source: 'file:///receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN};
const participants = [{accountID: 2, selected: true}];

describe('scanStepDraftSelector', () => {
    it('picks only the fields the Scan step renders from', () => {
        // Given a scan draft

        // When the Scan step selects from it
        const selected = scanStepDraftSelector(draft);

        // Then it gets the request type, the amount and the global-create flag, and nothing else
        expect(selected).toEqual({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, amount: 0, isFromGlobalCreate: true});
    });

    it('gives the same output after a capture writes the receipt and participants', () => {
        // Given what the Scan step selected before the capture
        const beforeCapture = scanStepDraftSelector(draft);

        // When the capture writes the receipt and the participants to the draft, in the update that opens the confirmation page
        const afterCapture = scanStepDraftSelector({...draft, receipt, participants});

        // Then the output is deep equal, so useOnyx doesn't re-render the hidden Scan step
        expect(afterCapture).toEqual(beforeCapture);
    });

    it('returns undefined when there is no draft', () => {
        // Given no draft in Onyx

        // When the Scan step selects from it
        const selected = scanStepDraftSelector(undefined);

        // Then there is nothing selected, like the full draft it replaces
        expect(selected).toBeUndefined();
    });
});

describe('iouRequestStartDraftSelector', () => {
    it('picks only the fields the create expense page needs', () => {
        // Given a scan draft

        // When the create expense page selects from it
        const selected = iouRequestStartDraftSelector(draft);

        // Then it gets the fields for the tabs, the stale draft check and the tab reset, and nothing else
        expect(selected).toEqual({
            transactionID: '1',
            reportID: '10',
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            isFromGlobalCreate: true,
            isFromFloatingActionButton: true,
            comment: {comment: 'Lunch'},
        });
    });

    it('gives the same output after a capture writes the receipt and participants', () => {
        // Given what the page selected before the capture
        const beforeCapture = iouRequestStartDraftSelector(draft);

        // When the capture writes the receipt and the participants to the draft
        const afterCapture = iouRequestStartDraftSelector({...draft, receipt, participants});

        // Then the output is deep equal, so the page under the confirmation page doesn't re-render
        expect(afterCapture).toEqual(beforeCapture);
    });

    it('changes when the draft moves to another report', () => {
        // Given what the page selected before the draft was assigned to a report
        const beforeAssign = iouRequestStartDraftSelector(draft);

        // When the draft's reportID changes
        const afterAssign = iouRequestStartDraftSelector({...draft, reportID: CONST.REPORT.UNREPORTED_REPORT_ID});

        // Then the output changes, because the stale draft check and the clean-up on focus compare the draft's reportID with the URL's
        expect(afterAssign).not.toEqual(beforeAssign);
    });
});

describe('navigateGlobalCreateDraftSelector', () => {
    it('picks only the fields the navigation after a capture reads', () => {
        // Given a scan draft with participants picked

        // When the navigation subscriber selects from it
        const selected = navigateGlobalCreateDraftSelector({...draft, participants});

        // Then it gets the global-create flag, the participants and the report, and nothing else
        expect(selected).toEqual({isFromGlobalCreate: true, participants, reportID: '10'});
    });

    it('gives the same output when only the receipt changes', () => {
        // Given what the subscriber selected before a multi-scan capture
        const beforeCapture = navigateGlobalCreateDraftSelector({...draft, participants});

        // When a capture writes only the receipt to the draft
        const afterCapture = navigateGlobalCreateDraftSelector({...draft, participants, receipt});

        // Then the output is deep equal, so useOnyx doesn't re-render the subscriber while the confirmation page mounts
        expect(afterCapture).toEqual(beforeCapture);
    });

    it('changes when the participants change', () => {
        // Given what the subscriber selected before participants were picked on the confirmation page
        const beforePick = navigateGlobalCreateDraftSelector(draft);

        // When participants are picked
        const afterPick = navigateGlobalCreateDraftSelector({...draft, participants});

        // Then the output changes, so the next capture keeps the participants the user picked
        expect(afterPick).not.toEqual(beforePick);
    });
});
