import {getActiveServer} from '@libs/ApiUtils';

import {signOutAndRedirectToSignIn} from '@userActions/Session';
import {setActiveServer} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

jest.mock('@libs/ApiUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ApiUtils'),
    getActiveServer: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({
    signOutAndRedirectToSignIn: jest.fn(),
}));

const SESSION = {authToken: 'authToken', email: 'tester@example.com', accountID: 1};

describe('setActiveServer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.QA],
        [CONST.SERVER.STAGING, CONST.SERVER.QA],
        [CONST.SERVER.QA, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.STAGING],
    ])('signs out when moving into or out of QA (%s -> %s)', (from, to) => {
        // Given the app is on one server
        jest.mocked(getActiveServer).mockReturnValue(from);

        // When the tester switches into or out of QA, which has its own database
        setActiveServer(to, SESSION);

        // Then the user is signed out, with LogOut pinned to the server being left, the only one that knows the token
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledWith(SESSION, undefined, undefined, undefined, undefined, undefined, from);
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.STAGING],
        [CONST.SERVER.STAGING, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.QA],
    ])('keeps the session when not moving into or out of QA (%s -> %s)', (from, to) => {
        // Given the app is on one server
        jest.mocked(getActiveServer).mockReturnValue(from);

        // When the tester switches to a server sharing its database
        setActiveServer(to, SESSION);

        // Then the user stays signed in
        expect(signOutAndRedirectToSignIn).not.toHaveBeenCalled();
    });

    it('stores the new server when the switch signs out', async () => {
        // Given the app is on production
        jest.mocked(getActiveServer).mockReturnValue(CONST.SERVER.PRODUCTION);

        // When the tester switches to QA
        setActiveServer(CONST.SERVER.QA, SESSION);

        // Then QA is stored, so the sign-in page that follows talks to QA
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.QA);
    });

    it('stores the new server when the switch keeps the session', async () => {
        // Given the app is on production
        jest.mocked(getActiveServer).mockReturnValue(CONST.SERVER.PRODUCTION);

        // When the tester switches to staging
        setActiveServer(CONST.SERVER.STAGING, SESSION);

        // Then staging is stored
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.STAGING);
    });
});
