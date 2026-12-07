import Log from '@libs/Log';

import {signOutForServerSwitch} from '@userActions/Session';
import {setActiveServer} from '@userActions/User';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import HybridAppModule from '@expensify/react-native-hybrid-app';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@userActions/Session', () => ({
    signOutForServerSwitch: jest.fn(),
}));

const SESSION = {authToken: 'authToken', email: 'tester@example.com', accountID: 1};

describe('setActiveServer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(signOutForServerSwitch).mockResolvedValue(undefined);
        await Onyx.clear();
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.QA],
        [CONST.SERVER.STAGING, CONST.SERVER.QA],
        [CONST.SERVER.QA, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.STAGING],
    ])('signs out when moving into or out of QA (%s to %s)', async (from, to) => {
        // Given the app is on one server, passed in as the current server
        // When the tester switches into or out of QA
        setActiveServer(to, from, SESSION);
        await waitForBatchedUpdates();

        // Then the user is signed out of the server being left and the new server is stored
        expect(signOutForServerSwitch).toHaveBeenCalledWith(SESSION, from);
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(to);
    });

    it('stores the new server only once the sign-out has cleared the old session', async () => {
        // Given the app is on production and the sign-out hasn't cleared Onyx yet
        await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.PRODUCTION);
        const signOut = Promise.withResolvers<void>();
        jest.mocked(signOutForServerSwitch).mockReturnValue(signOut.promise);

        // When the tester switches to QA
        setActiveServer(CONST.SERVER.QA, CONST.SERVER.PRODUCTION, SESSION);
        await waitForBatchedUpdates();

        // Then production stays while the old session is still there, so other tabs never pair QA with it
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);

        // When the sign-out has cleared Onyx
        signOut.resolve();
        await waitForBatchedUpdates();

        // Then QA is stored
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.QA);
    });

    it.each([
        [CONST.SERVER.PRODUCTION, CONST.SERVER.STAGING],
        [CONST.SERVER.STAGING, CONST.SERVER.PRODUCTION],
        [CONST.SERVER.QA, CONST.SERVER.QA],
    ])('keeps the session when not moving into or out of QA (%s to %s)', async (from, to) => {
        // Given the app is on one server, passed in as the current server
        // When the tester switches between servers outside QA, or stays on QA
        setActiveServer(to, from, SESSION);

        // Then the user stays signed in and the new server is stored right away
        expect(signOutForServerSwitch).not.toHaveBeenCalled();
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(to);
    });

    it('keeps the server when the SAML sign-out is cancelled', async () => {
        // Given the app is on production and the user will close the SAML sign-out window
        await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.PRODUCTION);
        jest.mocked(signOutForServerSwitch).mockRejectedValue(new Error('Logout cancelled'));
        const warnSpy = jest.spyOn(Log, 'warn');

        // When the tester switches to QA
        setActiveServer(CONST.SERVER.QA, CONST.SERVER.PRODUCTION, SESSION);
        await waitForBatchedUpdates();

        // Then production stays and the cancelled switch is logged
        expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('did not finish'), expect.anything());
    });

    describe('in HybridApp', () => {
        beforeEach(() => {
            jest.replaceProperty(CONFIG, 'IS_HYBRID_APP', true);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('tells OldDot to leave staging once the sign-out goes through', async () => {
            // Given HybridApp on staging
            const shouldUseStagingSpy = jest.spyOn(HybridAppModule, 'shouldUseStaging').mockImplementation(() => {});

            // When the tester switches to QA
            setActiveServer(CONST.SERVER.QA, CONST.SERVER.STAGING, SESSION);
            await waitForBatchedUpdates();

            // Then OldDot stops using staging together with the stored server
            expect(shouldUseStagingSpy).toHaveBeenCalledWith(false);
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.QA);
        });

        it('keeps OldDot on staging when the SAML sign-out is cancelled', async () => {
            // Given HybridApp on staging and the user will close the SAML sign-out window
            const shouldUseStagingSpy = jest.spyOn(HybridAppModule, 'shouldUseStaging').mockImplementation(() => {});
            jest.mocked(signOutForServerSwitch).mockRejectedValue(new Error('Logout cancelled'));

            // When the tester switches to QA
            setActiveServer(CONST.SERVER.QA, CONST.SERVER.STAGING, SESSION);
            await waitForBatchedUpdates();

            // Then OldDot is left on staging, like the stored server
            expect(shouldUseStagingSpy).not.toHaveBeenCalled();
        });
    });
});
