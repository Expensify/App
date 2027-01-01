import {act, renderHook} from '@testing-library/react-native';

import useGlassComposerOverlap, {GLASS_FOOTER_HEIGHT} from '@pages/inbox/report/useGlassComposerOverlap';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

jest.mock('@components/FloatingButtonGlass', () => ({isFloatingButtonGlassAvailable: true}));
jest.mock('@hooks/useConciergeAskState', () => () => ({shouldShowWelcome: false}));

const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}1` as const;

describe('useGlassComposerOverlap', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    it('reserves list space only while the user can post in an admins-only room', async () => {
        // Given a member viewing a room where only admins can post, so no composer covers the list
        await Onyx.merge(POLICY_KEY, {id: '1', role: CONST.POLICY.ROLE.USER});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {
            reportID: '1',
            type: CONST.REPORT.TYPE.CHAT,
            policyID: '1',
            writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ADMINS,
        });
        const {result} = renderHook(() => useGlassComposerOverlap('1'));
        expect(result.current).toBe(0);

        // When only their workspace role changes, because the report itself gets no update
        await act(() => Onyx.merge(POLICY_KEY, {role: CONST.POLICY.ROLE.ADMIN}));

        // Then the list makes room for the composer that just appeared, and gives it back once they lose the role
        expect(result.current).toBeGreaterThanOrEqual(GLASS_FOOTER_HEIGHT);
        await act(() => Onyx.merge(POLICY_KEY, {role: CONST.POLICY.ROLE.USER}));
        expect(result.current).toBe(0);
    });
});
