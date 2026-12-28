import {act} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import CONST from '@src/CONST';

import createMock from '../../../../../utils/createMock';
import {actions, Navigation, useConfirmModal, getScreen, open, select, save, verifyPages} from '../../../../../utils/NetSuiteSelectionSaveTestUtils';

describe('NetSuite core settings Save', () => {
    const showConfirmModal = jest.fn();
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useConfirmModal).mockReturnValue(createMock<ReturnType<typeof useConfirmModal>>({showConfirmModal}));
    });
    verifyPages([
        ['NetSuiteSubsidiarySelector', actions.updateNetSuiteSubsidiary],
        ['export/DynamicNetSuitePreferredExporterSelectPage', actions.updateNetSuiteExporter],
        ['export/DynamicNetSuiteDateSelectPage', actions.updateNetSuiteExportDate],
        ['advanced/NetSuiteExpenseReportApprovalLevelSelectPage', actions.updateNetSuiteExportReportsTo],
        ['advanced/NetSuiteVendorBillApprovalLevelSelectPage', actions.updateNetSuiteExportVendorBillsTo],
        ['advanced/NetSuiteJournalEntryApprovalLevelSelectPage', actions.updateNetSuiteExportJournalsTo],
        ['advanced/NetSuiteApprovalAccountSelectPage', actions.updateNetSuiteApprovalAccount],
        ['advanced/NetSuiteCollectionAccountSelectPage', actions.updateNetSuiteCollectionAccount],
        ['advanced/NetSuiteReimbursementAccountSelectPage', actions.updateNetSuiteReimbursementAccountID],
        ['export/DynamicNetSuiteExportExpensesPayableAccountSelectPage', actions.updateNetSuitePayableAcct],
        ['export/DynamicNetSuiteCreditCardAccountSelectPage', actions.updateNetSuiteCreditCardAccount],
        ['export/DynamicNetSuiteReceivableAccountSelectPage', actions.updateNetSuiteReceivableAccount],
        ['advanced/DynamicNetSuiteAccountingMethodPage', actions.updateNetSuiteAccountingMethod],
        ['export/DynamicNetSuiteExportExpensesVendorSelectPage', actions.updateNetSuiteDefaultVendor],
    ]);
    it('defers confirmation until Save, retains cancelled drafts, and permits only one confirmed write', async () => {
        // Given: non-reimbursable expense reports need confirmation when company cards are enabled.
        showConfirmModal.mockResolvedValueOnce({action: ModalActions.CLOSE}).mockResolvedValueOnce({action: ModalActions.CONFIRM});
        open('export/DynamicNetSuiteExportExpensesDestinationSelectPage');
        // When: the destination is staged, cancelled on Save, then retried.
        select(getScreen().data.findIndex((row) => row.value === CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT));
        expect(showConfirmModal).not.toHaveBeenCalled();
        await act(async () => {
            save();
        });
        expect(actions.updateNetSuiteNonReimbursableExpensesExportDestination).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(getScreen().data.find((row) => row.value === CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT)?.isSelected).toBe(true);
        await act(async () => {
            save();
            save();
        });
        // Then: cancellation permits retry, but duplicate Save during confirmation cannot duplicate the mutation.
        expect(showConfirmModal).toHaveBeenCalledTimes(2);
        expect(actions.updateNetSuiteNonReimbursableExpensesExportDestination).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
});
