import Parser from '@libs/Parser';

import CONST from '@src/CONST';
import en from '@src/languages/en';

jest.mock('@libs/Log');

describe('ACH agreement copy', () => {
    it('links both agreements and names them in the accessible text', () => {
        // Given the English agreement shown during bank account verification
        const agreement = en.common.acceptTermsAndConditions;

        // When a screen reader receives the checkbox label without HTML markup
        const accessibleLabel = Parser.htmlToText(agreement);

        // Then each agreement has its own link and both are named for screen readers
        expect(agreement).toContain(`<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify Terms of Service</a>`);
        expect(agreement).toContain(`<a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">ACH Terms</a>`);
        expect(accessibleLabel).toBe('I agree to the Expensify Terms of Service, including the ACH Terms');
    });
});
