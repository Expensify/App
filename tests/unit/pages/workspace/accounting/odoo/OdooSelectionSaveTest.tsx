import {odooActions as actions, verifyPages} from '../../../../../utils/IntegrationSelectionSaveTestUtils';

describe('Odoo settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    verifyPages([
        ['odoo/OdooSubsidiarySelector', actions.updateOdooSubsidiary],
        ['odoo/export/OdooPreferredExporterPage', actions.updateOdooExporter],
        ['odoo/export/OdooVendorBillDatePage', actions.updateOdooExportDate],
        ['odoo/export/OdooDefaultCompanyCardVendorPage', actions.updateOdooDefaultVendor],
        ['odoo/export/OdooCompanyCardAccountPage', actions.updateOdooCreditCardAccount],
        ['odoo/advanced/OdooExportMethodPage', actions.updateOdooAccountingMethod],
        ['odoo/advanced/OdooBillPaymentJournalPage', actions.updateOdooBillPaymentJournal],
        ['odoo/advanced/OdooExpensifyCardSettlementJournalPage', actions.updateOdooSettlementsJournal],
        ['odoo/advanced/OdooTravelBillingSettlementJournalPage', actions.updateOdooTravelInvoicingSettlementsJournal],
    ]);
});
