import {addUpgradeFragment, removeUpgradeFragment} from '@libs/ReceiptStorage/receiptUpgrades';

describe('receipt upgrade fragment', () => {
    it('leaves the URI as it is before the first upgrade', () => {
        // Given a receipt that has not been upgraded yet
        // When its shown URI is made
        // Then it is the plain URI, so the view keeps its decoded image
        expect(addUpgradeFragment('file:///receipts/receipt_1.jpg', 0)).toBe('file:///receipts/receipt_1.jpg');
    });

    it('changes the shown URI with each upgrade, without stacking fragments', () => {
        // Given a URI already shown after the first upgrade
        const afterFirst = addUpgradeFragment('file:///receipts/receipt_1.jpg', 1);

        // When the receipt is upgraded again
        const afterSecond = addUpgradeFragment(afterFirst, 2);

        // Then the fragment is replaced, so the view decodes the new bytes once more and the URI does not grow
        expect(afterFirst).toBe('file:///receipts/receipt_1.jpg#upgraded1');
        expect(afterSecond).toBe('file:///receipts/receipt_1.jpg#upgraded2');
    });

    it('gives back the plain file URI for reading or copying the file', () => {
        // Given a shown URI with the upgrade fragment
        // When it is used to download the receipt
        // Then the fragment is gone, since it is not part of the file's path
        expect(removeUpgradeFragment('file:///receipts/receipt_1.jpg#upgraded3')).toBe('file:///receipts/receipt_1.jpg');
        expect(removeUpgradeFragment('file:///receipts/receipt_1.jpg')).toBe('file:///receipts/receipt_1.jpg');
    });
});
