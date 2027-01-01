import createMock from '../../../../../utils/createMock';
import {digitsActions as actions, buildPolicy, getScreen, open, select, save, verifyPages} from '../../../../../utils/IntegrationSelectionSaveTestUtils';

describe('Digits settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    verifyPages([
        ['digits/export/DigitsPreferredExporterPage', actions.updateDigitsExporter],
        ['digits/export/DigitsVendorBillDatePage', actions.updateDigitsExportDate],
        ['digits/export/DigitsDefaultCompanyCardVendorPage', actions.updateDigitsDefaultVendor],
        ['digits/export/DigitsCompanyCardAccountPage', actions.updateDigitsCreditCardAccount],
        ['digits/export/DigitsCardProgramAccountSelectorPage', actions.updateDigitsCardProgramAccount],
        ['digits/advanced/DigitsExportMethodPage', actions.updateDigitsAccountingMethod],
        ['digits/advanced/DigitsBillPaymentAccountPage', actions.updateDigitsBillPaymentAccount],
        ['digits/advanced/DigitsExpensifyCardSettlementAccountPage', actions.updateDigitsSettlementsAccount],
        ['digits/advanced/DigitsTravelBillingSettlementAccountPage', actions.updateDigitsTravelBillingSettlementsAccount],
    ]);
    it('saves an explicitly selected computed card default even when its checkmark did not change', () => {
        // Given: no card account is saved, but Digits displays its computed fallback.
        const policy = buildPolicy();
        const config = policy.connections?.digits?.config;
        if (!config) {
            throw new Error('Expected Digits config');
        }
        config.export = createMock<typeof config.export>({});
        open('digits/export/DigitsCompanyCardAccountPage', policy);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        // When: that already-checked fallback is explicitly selected and saved.
        select(getScreen().data.findIndex((row) => row.isSelected));
        save();
        // Then: its ID is persisted, rather than treating visual equality as an unchanged setting.
        expect(actions.updateDigitsCreditCardAccount).toHaveBeenCalledWith('1', '3', undefined);
    });
});
