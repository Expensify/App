import {getDescriptionDraftOnBlur, getExpenseDraftChanges, getMerchantDraftOnBlur} from '@libs/TableEditExpenseDrafts';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('TableEditExpenseDrafts blur rules', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });

    it('puts an emptied merchant back without an error', () => {
        // Given a merchant the user cleared, since an empty merchant isn't allowed
        // When the cell loses focus
        const result = getMerchantDraftOnBlur(translateLocal, '   ', 'Coffee shop');

        // Then the original merchant comes back quietly
        expect(result).toEqual({value: 'Coffee shop'});
    });

    it('trims a valid merchant and keeps it', () => {
        // Given a merchant typed with surrounding spaces
        // When the cell loses focus
        const result = getMerchantDraftOnBlur(translateLocal, '  Bakery ', 'Coffee shop');

        // Then the trimmed merchant stays as the draft
        expect(result).toEqual({value: 'Bakery'});
    });

    it('puts back a merchant the inline edit would reject, with its reason', () => {
        // Given a merchant with HTML, which the inline merchant edit rejects
        // When the cell loses focus
        const result = getMerchantDraftOnBlur(translateLocal, '<b>Bakery</b>', 'Coffee shop');

        // Then the original comes back, and the reason is reported so the user knows why
        expect(result.value).toBe('Coffee shop');
        expect(result.error).toBe(translateLocal('common.error.invalidCharacter'));
    });

    it('puts back a description that is too long', () => {
        // Given a description over the length limit
        const tooLong = 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1);

        // When the cell loses focus
        const result = getDescriptionDraftOnBlur(translateLocal, tooLong, 'Lunch');

        // Then the original comes back with the length error
        expect(result).toEqual({value: 'Lunch', error: translateLocal('iou.error.descriptionTooLong')});
    });

    it('strips invisible characters from a valid description', () => {
        // Given a description with a zero-width space the user pasted in
        // When the cell loses focus
        const result = getDescriptionDraftOnBlur(translateLocal, 'Team\u200B lunch', 'Lunch');

        // Then the draft keeps only the visible text, which is what Save sends
        expect(result).toEqual({value: 'Team lunch'});
    });
});

describe('getExpenseDraftChanges', () => {
    it('turns a row of drafts into the changes for one expense update', () => {
        // Given a row whose merchant was edited and whose description was emptied
        const drafts = new Map<string, unknown>([
            ['merchant', 'Bakery'],
            ['comment', ''],
        ]);

        // When the table saves the row
        const changes = getExpenseDraftChanges(drafts);

        // Then both fields go into one update, and the empty description is sent so the update clears it
        expect(changes).toEqual({merchant: 'Bakery', comment: ''});
    });
});
