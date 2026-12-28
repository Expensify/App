import {render, screen} from '@testing-library/react-native';

import {actions, getScreen, open, select, save, verifyPages} from '../../../../../utils/NetSuiteSelectionSaveTestUtils';

describe('NetSuite remaining settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it('describes the staged import mapping without persisting it', () => {
        // Given: a mapping picker with the NetSuite default selected.
        open('import/NetSuiteImportMappingPage');
        // When: report fields is staged before Save.
        select(2);
        const footer = getScreen().listFooterContent;
        if (!footer) {
            throw new Error('Expected mapping description');
        }
        render(footer);
        // Then: the explanation matches the draft, but no mapping has been written.
        expect(screen.getByText('workspace.netsuite.import.importTypes.REPORT_FIELD.footerContent')).toBeOnTheScreen();
        expect(actions.updateNetSuiteImportMapping).not.toHaveBeenCalled();
    });
    verifyPages([
        ['import/NetSuiteImportMappingPage', actions.updateNetSuiteImportMapping],
        ['import/NetSuiteImportCustomersOrProjectSelectPage', actions.updateNetSuiteCustomersJobsMapping],
        ['export/NetSuiteTaxPostingAccountSelectPage', actions.updateNetSuiteTaxPostingAccount],
        ['export/NetSuiteProvincialTaxPostingAccountSelectPage', actions.updateNetSuiteProvincialTaxPostingAccount],
        ['export/DynamicNetSuiteExportExpensesJournalPostingPreferenceSelectPage', actions.updateNetSuiteJournalPostingPreference],
        ['export/NetSuiteTravelBillingJournalPostingPreferenceSelectPage', actions.updateNetSuiteTravelBillingJournalPostingPreference],
        ['export/DynamicNetSuiteInvoiceItemSelectPage', actions.updateNetSuiteInvoiceItem],
    ]);
    it('keeps customer/job updates coupled and preserves disabled default mappings', () => {
        // Given: customers use tags while jobs use the NetSuite default.
        open('import/NetSuiteImportCustomersOrProjectSelectPage');
        // When: report fields are staged and saved.
        select(1);
        expect(actions.updateNetSuiteCustomersJobsMapping).not.toHaveBeenCalled();
        save();
        // Then: only the enabled mapping changes, with both rollback values retained.
        expect(actions.updateNetSuiteCustomersJobsMapping).toHaveBeenCalledWith(
            '1',
            {customersMapping: 'REPORT_FIELD', jobsMapping: 'NETSUITE_DEFAULT'},
            {customersMapping: 'TAG', jobsMapping: 'NETSUITE_DEFAULT'},
        );
    });
});
