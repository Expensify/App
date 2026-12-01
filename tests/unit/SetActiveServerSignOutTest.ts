import {getActiveServer} from '@libs/ApiUtils';
import Log from '@libs/Log';

import {signOutForServerSwitch} from '@userActions/Session';
import {setActiveServer} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/ApiUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ApiUtils'),
    getActiveServer: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({
    signOutForServerSwitch: jest.fn(),
}));

const SESSION = {authToken: 'authToken', email: 'tester@example.com', accountID: 1};

describe('setActiveServer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(signOutForServerSwitch).mockImplementation((session, server, switchServer) => {
            switchServer();
            return Promise.resolve();
        });
        await Onyx.clear();
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.QA],
        [CONST.SERVER.STAGING, CONST.SERVER.QA],
        [CONST.SERVER.QA, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.STAGING],
    ])('signs out when moving into or out of QA (%s to %s)', async (from, to) => {
        // Given the app is on one server
        jest.mocked(getActiveServer).mockReturnValue(from);

        // When the tester switches into or out of QA, which has its own database
        setActiveServer(to, SESSION);
        await waitForBatchedUpdates();

        // Then the user is signed out, with LogOut pinned to the server being left, the only one that knows the token,
        // and the new server is stored once the sign-out goes through
        expect(signOutForServerSwitch).toHaveBeenCalledWith(SESSION, from, expect.any(Function));
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(to);
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.STAGING],
        [CONST.SERVER.STAGING, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.QA],
    ])('keeps the session when not moving into or out of QA (%s to %s)', async (from, to) => {
        // Given the app is on one server
        jest.mocked(getActiveServer).mockReturnValue(from);

        // When the tester switches to a server sharing its database
        setActiveServer(to, SESSION);

        // Then the user stays signed in and the new server is stored right away
        expect(signOutForServerSwitch).not.toHaveBeenCalled();
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(to);
    });

    it('keeps the server when the sign-out does not go through', async () => {
        // Given the app is on production and the sign-out will fail, as when the SAML sign-out window is closed
        jest.mocked(getActiveServer).mockReturnValue(CONST.SERVER.PRODUCTION);
        await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.PRODUCTION);
        jest.mocked(signOutForServerSwitch).mockRejectedValue(new Error('Logout cancelled'));
        const warnSpy = jest.spyOn(Log, 'warn');

        // When the tester switches to QA
        setActiveServer(CONST.SERVER.QA, SESSION);
        await waitForBatchedUpdates();

        // Then production stays, because the user is still signed in to it, and the failure is logged
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);
        expect(warnSpy).toHaveBeenCalled();
    });
});
