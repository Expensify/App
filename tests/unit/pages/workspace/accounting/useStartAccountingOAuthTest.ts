import {renderHook} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

// Jest (jest-expo) resolves the `.native` variant by default, so this import is the native hook
import useStartAccountingOAuthNative from '@pages/workspace/accounting/useStartAccountingOAuth';
import type {StartAccountingOAuthParams} from '@pages/workspace/accounting/useStartAccountingOAuth/types';

import {openLink} from '@userActions/Link';

import ROUTES from '@src/ROUTES';

const POLICY_ID = '123';

// The web entry point has to be required with its `.ts` extension, because the import above resolves to the native one
const useStartAccountingOAuthWebModule: unknown = require('@pages/workspace/accounting/useStartAccountingOAuth/index.ts');

// The `require` above yields `any`, so typing it as the module needs a type assertion. Tests have no other way to load the
// web entry point, so the rule is disabled on this line.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const useStartAccountingOAuthWeb = (useStartAccountingOAuthWebModule as {default: typeof useStartAccountingOAuthNative}).default;

jest.mock('@hooks/useEnvironment', () => () => ({environmentURL: 'https://new.expensify.com'}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@userActions/Link', () => ({openLink: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({dismissModal: jest.fn(), navigate: jest.fn()}));

const mockedOpenLink = jest.mocked(openLink);
const mockedDismissModal = jest.mocked(Navigation.dismissModal);
const mockedNavigate = jest.mocked(Navigation.navigate);

const OAUTH_SETUP: StartAccountingOAuthParams = {
    getSetupLink: (policyID) => `https://integration-setup.example/${policyID}`,
    getOAuthRoute: ROUTES.POLICY_ACCOUNTING_COUNT_OAUTH.getRoute,
};

describe('useStartAccountingOAuth', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('web', () => {
        it('should close the RHP after opening the sign-in when the caller asks for it', () => {
            // Given the Existing connections page, which sits in the RHP while the sign-in opens in another tab
            const {result} = renderHook(() => useStartAccountingOAuthWeb(OAUTH_SETUP));

            // When the admin presses "Create new connection"
            result.current(POLICY_ID, {shouldDismissModal: true});

            // Then the integration's sign-in opens and the RHP closes, because the sign-in tab never reports back and the page left open would look like nothing happened
            expect(mockedOpenLink).toHaveBeenCalledWith(`https://integration-setup.example/${POLICY_ID}`, 'https://new.expensify.com', false, undefined);
            expect(mockedDismissModal).toHaveBeenCalledTimes(1);
        });

        it('should leave navigation alone by default', () => {
            // Given the connect flow, which runs on the Connections page with no RHP to close
            const {result} = renderHook(() => useStartAccountingOAuthWeb(OAUTH_SETUP));

            // When it opens the sign-in
            result.current(POLICY_ID);

            // Then only the sign-in opens, since dismissing with no modal open would just log a failed dismiss
            expect(mockedOpenLink).toHaveBeenCalledTimes(1);
            expect(mockedDismissModal).not.toHaveBeenCalled();
            expect(mockedNavigate).not.toHaveBeenCalled();
        });
    });

    describe('native', () => {
        it('should open the in-app sign-in page without closing the RHP', () => {
            // Given the Existing connections page, which asks web to close the RHP once the sign-in opens
            const {result} = renderHook(() => useStartAccountingOAuthNative(OAUTH_SETUP));

            // When the admin presses "Create new connection"
            result.current(POLICY_ID, {shouldDismissModal: true});

            // Then the integration's sign-in page opens in the app and nothing is dismissed, because dismissing would close that page with it
            expect(mockedNavigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_COUNT_OAUTH.getRoute(POLICY_ID));
            expect(mockedDismissModal).not.toHaveBeenCalled();
            expect(mockedOpenLink).not.toHaveBeenCalled();
        });
    });
});
