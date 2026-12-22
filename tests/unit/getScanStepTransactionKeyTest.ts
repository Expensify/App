import getScanStepTransactionKey from '@pages/iou/request/step/IOURequestStepScan/utils/getScanStepTransactionKey';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

describe('getScanStepTransactionKey', () => {
    it('uses the draft when an expense is created', () => {
        // Given a scan that creates an expense

        // When the Scan step looks up the key of its expense
        const key = getScanStepTransactionKey(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, '1');

        // Then it reads the draft, which is where a new expense lives until it is submitted
        expect(key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`);
    });

    it('uses the split draft for a split expense', () => {
        // Given a scan for a split expense

        // When the Scan step looks up the key of its expense
        const key = getScanStepTransactionKey(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SPLIT_EXPENSE, '1');

        // Then it reads the split draft, like the other money request steps do
        expect(key).toBe(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}1`);
    });

    it('uses the saved expense when its receipt is edited', () => {
        // Given a scan that replaces the receipt of a saved expense

        // When the Scan step looks up the key of its expense
        const key = getScanStepTransactionKey(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, '1');

        // Then it reads the saved expense, since there is no draft for it
        expect(key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION}1`);
    });

    it('treats a missing action and type as creating an expense', () => {
        // Given route params with no action and no type

        // When the Scan step looks up the key of its expense
        const key = getScanStepTransactionKey(undefined, undefined, '1');

        // Then it reads the draft, the same default withFullTransactionOrNotFound uses
        expect(key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`);
    });

    it('treats an empty action and type as creating an expense', () => {
        // Given route params where action and type are empty strings, which withFullTransactionOrNotFound treats as missing

        // When the Scan step looks up the key of its expense
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- route params can arrive as empty strings, which the IOUAction and IOUType types do not allow
        const key = getScanStepTransactionKey('' as IOUAction, '' as IOUType, '1');

        // Then it reads the draft, not the saved expense, so the captured receipt lands on the draft the confirmation page shows
        expect(key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`);
    });
});
