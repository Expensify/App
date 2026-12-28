import openWiseEmbeddedFlow, {getWiseEmbeddedFlowRedirectURL} from '@libs/openWiseEmbeddedFlow';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

const mockNavigate = jest.fn();
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: (route: string) => {
        mockNavigate(route);
    },
}));

const STATUS_PATH = 'settings/wallet/global-reimbursements/9053192/status';
const KYC_REVIEW_PATH = `${STATUS_PATH}/${DYNAMIC_ROUTES.WISE_KYC_REVIEW.path}`;

describe('openWiseEmbeddedFlow', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
    });

    it('opens the KYC form screen over the status page', () => {
        // Given the KYC form, which the screen reads from the KYC link
        // When it opens on native
        openWiseEmbeddedFlow('https://wise.com/kyc', STATUS_PATH, false);

        // Then the screen opens over the status page without the direct-debit flag
        expect(mockNavigate).toHaveBeenCalledWith(KYC_REVIEW_PATH);
    });

    it('flags the direct-debit page so its screen reads the direct-debit link', () => {
        // Given the direct-debit page, whose link is stored apart from the KYC link
        // When it opens on native
        openWiseEmbeddedFlow('https://wise.com/direct-debit', STATUS_PATH, true);

        // Then the route carries the flag the screen picks the link with
        expect(mockNavigate).toHaveBeenCalledWith(`${KYC_REVIEW_PATH}?isDirectDebit=true`);
    });

    it('builds the redirect URL on the environment host', () => {
        // Given the WebView stops at a URL whose host matches the environment URL
        // When the redirect URL is built
        const redirectURL = getWiseEmbeddedFlowRedirectURL(STATUS_PATH, 'https://new.expensify.com');

        // Then it is the status page's path on that host
        expect(redirectURL).toBe(`https://new.expensify.com/${STATUS_PATH}`);
    });
});
