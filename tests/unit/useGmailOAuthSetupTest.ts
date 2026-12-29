import {act, renderHook} from '@testing-library/react-native';

import getActiveRoute from '@libs/Navigation/helpers/getActiveRoute';
import Navigation from '@libs/Navigation/Navigation';

import useGmailOAuthSetup from '@pages/settings/Connections/ConnectGmailPage/useGmailOAuthSetup';

import {getGmailOAuthURL} from '@userActions/OAuthConnections';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import Onyx from 'react-native-onyx';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/Navigation/helpers/getActiveRoute', () => ({
    __esModule: true,
    default: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@userActions/OAuthConnections', () => ({getGmailOAuthURL: jest.fn()}));

describe('useGmailOAuthSetup', () => {
    it('requires account verification before starting Google sign-in', async () => {
        // Given a user who has yet to verify their Expensify account
        await Onyx.set(ONYXKEYS.ACCOUNT, {validated: false});
        jest.mocked(getActiveRoute).mockReturnValue(ROUTES.SETTINGS_CONNECTIONS_CONNECT_GMAIL);
        const prepare = jest.fn();
        const open = jest.fn(() => true);
        const {result} = renderHook(() => useGmailOAuthSetup({prepare, open}));

        // When they tap Set up now
        act(() => result.current.setUpNow());

        // Then verification opens before the browser popup or the OAuth request
        expect(Navigation.navigate).toHaveBeenCalledWith(`${ROUTES.SETTINGS_CONNECTIONS_CONNECT_GMAIL}/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`);
        expect(prepare).not.toHaveBeenCalled();
        expect(getGmailOAuthURL).not.toHaveBeenCalled();

        // Given the user has now verified their account
        const oauthURL = 'https://accounts.google.com/o/oauth2/v2/auth';
        jest.mocked(getGmailOAuthURL).mockResolvedValue(oauthURL);
        await act(async () => Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true}));
        expect(prepare).not.toHaveBeenCalled();

        // When they tap Set up now again
        await act(async () => result.current.setUpNow());

        // Then the browser can open Google sign-in using that tap
        expect(prepare).toHaveBeenCalledTimes(1);
        expect(getGmailOAuthURL).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith(oauthURL);
    });
});
