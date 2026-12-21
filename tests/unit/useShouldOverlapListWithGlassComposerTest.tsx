import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useShouldOverlapListWithGlassComposer from '@pages/inbox/report/useShouldOverlapListWithGlassComposer';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/FloatingButtonGlass', () => ({isFloatingButtonGlassAvailable: true}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useRoute: () => ({key: 'report', name: 'Report', params: {reportID: '1'}}),
    useIsFocused: () => true,
}));

const REPORT_ID = '1';
const A_DAY_FROM_NOW = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const renderOverlapHook = async () => {
    const hook = renderHook(() => useShouldOverlapListWithGlassComposer(REPORT_ID), {
        wrapper: ({children}) => <OnyxListItemProvider>{children}</OnyxListItemProvider>,
    });
    await waitForBatchedUpdatesWithAct();
    return hook;
};

describe('useShouldOverlapListWithGlassComposer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('overlaps the list when the glass composer is shown', async () => {
        // Given a chat the user can write in

        // When the list asks whether the glass footer overlaps it
        const {result} = await renderOverlapHook();

        // Then it reserves space, so the newest message can scroll clear of the composer
        expect(result.current).toBe(true);
    });

    it('does not overlap the list when the user is blocked from chat', async () => {
        // Given a user who can write in the chat but is blocked from chatting, so the footer shows a banner instead of the composer
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, A_DAY_FROM_NOW);
        });

        // When the list asks whether the glass footer overlaps it
        const {result} = await renderOverlapHook();

        // Then it reserves no space, so no empty band is left above the banner
        expect(result.current).toBe(false);
    });

    it('does not overlap the list while the composer is full size', async () => {
        // Given the composer is expanded to full size, which drops the footer overlap
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);
        });

        // When the list asks whether the glass footer overlaps it
        const {result} = await renderOverlapHook();

        // Then it reserves no space, matching the footer
        expect(result.current).toBe(false);
    });
});
