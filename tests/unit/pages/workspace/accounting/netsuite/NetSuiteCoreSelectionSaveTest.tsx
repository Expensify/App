import {act} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import createMock from '../../../../../utils/createMock';
import {actions, Navigation, useConfirmModal, policy, getScreen, open, select, save, verifyPages} from '../../../../../utils/NetSuiteSelectionSaveTestUtils';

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
    it('selects the subsidiary with the saved ID and disables Save when the saved name differs from the list', () => {
        // Given: the saved subsidiary ID is in the list, but the saved name differs from the name in the list.
        const netsuite = policy.connections?.netsuite;
        const renamedPolicy = createMock<Policy>({
            ...policy,
            connections: {
                netsuite: {
                    ...netsuite,
                    options: {...netsuite?.options, config: {...netsuite?.options?.config, subsidiary: 'Old name', subsidiaryID: '2'}},
                },
            },
        });
        // When: the subsidiary selector opens.
        open('NetSuiteSubsidiarySelector', renamedPolicy);
        // Then: only the row with the saved ID is selected and Save is disabled.
        expect(
            getScreen()
                .data.filter((row) => row.isSelected)
                .map((row) => row.keyForList),
        ).toEqual(['2']);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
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
