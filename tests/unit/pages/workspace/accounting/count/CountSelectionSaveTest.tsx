import {countActions as actions, verifyPages} from '../../../../../utils/IntegrationSelectionSaveTestUtils';

describe('COUNT settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    verifyPages([
        ['count/export/CountPreferredExporterPage', actions.updateCountExporter],
        ['count/export/CountVendorBillDatePage', actions.updateCountExportDate],
        ['count/export/CountDefaultCompanyCardVendorPage', actions.updateCountDefaultVendor],
        ['count/export/CountCompanyCardAccountPage', actions.updateCountCreditCardAccount],
        ['count/advanced/CountExportMethodPage', actions.updateCountAccountingMethod],
        ['count/advanced/CountBillPaymentAccountPage', actions.updateCountBillPaymentAccount],
        ['count/advanced/CountExpensifyCardSettlementAccountPage', actions.updateCountSettlementsAccount],
        ['count/advanced/CountTravelBillingSettlementAccountPage', actions.updateCountTravelBillingSettlementsAccount],
    ]);
});
