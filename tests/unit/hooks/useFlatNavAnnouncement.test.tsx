import {act, cleanup, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {ProductTrainingContextProvider} from '@components/ProductTrainingContext';

import useFlatNavAnnouncement from '@hooks/useFlatNavAnnouncement';
import type {FlatNavAnnouncementName} from '@hooks/useFlatNavAnnouncement';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const {FLAT_NAV_ANNOUNCEMENT, FLAT_NAV_MORE_TOOLTIP} = CONST.PRODUCT_TRAINING_TOOLTIP_NAMES;

const RESPONSIVE_LAYOUT: ReturnType<typeof useResponsiveLayout> = {
    shouldUseNarrowLayout: false,
    isSmallScreenWidth: false,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: true,
    isExtraSmallScreenWidth: false,
    isSmallScreen: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isExtraLargeScreenWidth: false,
    isInLandscapeMode: false,
};

function Wrapper({children}: {children: React.ReactNode}) {
    return (
        <OnyxListItemProvider>
            <ProductTrainingContextProvider>{children}</ProductTrainingContextProvider>
        </OnyxListItemProvider>
    );
}

const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);

function setLayout(shouldUseNarrowLayout: boolean) {
    mockUseResponsiveLayout.mockReturnValue({...RESPONSIVE_LAYOUT, shouldUseNarrowLayout});
}

function renderAnnouncement(announcementName: FlatNavAnnouncementName, isAnchorVisible = true) {
    return renderHook(() => useFlatNavAnnouncement(announcementName, isAnchorVisible), {wrapper: Wrapper});
}

describe('useFlatNavAnnouncement', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdatesWithAct();
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        setHasRadio(true);
        setLayout(false);
        await TestHelper.signInWithTestUser(1, 'test@test.com');
        await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.FLAT_NAV]);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        // Unmount before clearing Onyx, so the clear does not update providers that are still mounted outside act
        cleanup();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([FLAT_NAV_ANNOUNCEMENT, FLAT_NAV_MORE_TOOLTIP])('does not show %s without the flatNav beta', async (announcementName) => {
        // Given a user who is not on the flatNav beta, on the layout the announcement belongs to
        await Onyx.set(ONYXKEYS.BETAS, []);
        setLayout(announcementName === FLAT_NAV_MORE_TOOLTIP);
        await waitForBatchedUpdatesWithAct();

        // When the announcement is asked for
        const {result} = renderAnnouncement(announcementName);
        await waitForBatchedUpdatesWithAct();

        // Then it stays hidden, because the navigation it describes is not shown to this user
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
    });

    it('shows the card on a wide layout and the More tooltip on a narrow one', async () => {
        // Given a beta user on a wide layout, which draws the navigation bar the card points at and has no More tab
        const card = renderAnnouncement(FLAT_NAV_ANNOUNCEMENT);
        const moreTooltip = renderAnnouncement(FLAT_NAV_MORE_TOOLTIP);
        await waitForBatchedUpdatesWithAct();

        // Then only the card shows
        expect(card.result.current.shouldShowProductTrainingTooltip).toBe(true);
        expect(moreTooltip.result.current.shouldShowProductTrainingTooltip).toBe(false);

        // When the layout turns narrow, where the tab bar with More replaces the navigation bar
        setLayout(true);
        card.rerender({});
        moreTooltip.rerender({});
        await waitForBatchedUpdatesWithAct();

        // Then only the More tooltip shows
        expect(card.result.current.shouldShowProductTrainingTooltip).toBe(false);
        expect(moreTooltip.result.current.shouldShowProductTrainingTooltip).toBe(true);
    });

    it('never shows the card again after the user dismisses it', async () => {
        // Given the card showing to a beta user
        const {result, unmount} = renderAnnouncement(FLAT_NAV_ANNOUNCEMENT);
        await waitForBatchedUpdatesWithAct();
        expect(result.current.shouldShowProductTrainingTooltip).toBe(true);

        // When the user dismisses it
        act(() => result.current.hideProductTrainingTooltip());
        await waitForBatchedUpdatesWithAct();

        // Then it hides and the dismissal is stored in the NVP, so the server remembers it on every device
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
        const dismissedProductTraining = await Onyx.get(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING);
        expect(dismissedProductTraining?.[FLAT_NAV_ANNOUNCEMENT]?.timestamp).toBeTruthy();
        // The More tooltip is a separate announcement, so it is still owed to the user on a narrow layout
        expect(dismissedProductTraining?.[FLAT_NAV_MORE_TOOLTIP]).toBeUndefined();

        // When the navigation bar mounts again, as after a reload
        unmount();
        const remounted = renderAnnouncement(FLAT_NAV_ANNOUNCEMENT);
        await waitForBatchedUpdatesWithAct();

        // Then the card stays hidden
        expect(remounted.result.current.shouldShowProductTrainingTooltip).toBe(false);
    });

    it('does not show the More tooltip to a user who dismissed it earlier', async () => {
        // Given a narrow layout and a dismissal that arrived from the server
        setLayout(true);
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {[FLAT_NAV_MORE_TOOLTIP]: {timestamp: '2026-12-01 10:00:00.000', dismissedMethod: 'x'}});
        await waitForBatchedUpdatesWithAct();

        // When the tab bar mounts
        const {result} = renderAnnouncement(FLAT_NAV_MORE_TOOLTIP);
        await waitForBatchedUpdatesWithAct();

        // Then the tooltip stays hidden, because each user sees it once
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
    });

    it('does not show to an anonymous user', async () => {
        // Given an anonymous session, which has no account to remember the dismissal for
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        await waitForBatchedUpdatesWithAct();

        // When the announcement is asked for
        const {result} = renderAnnouncement(FLAT_NAV_ANNOUNCEMENT);
        await waitForBatchedUpdatesWithAct();

        // Then it stays hidden
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
    });

    it('does not show during onboarding', async () => {
        // Given a user who has not finished the guided setup
        await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdatesWithAct();

        // When the announcement is asked for
        const {result} = renderAnnouncement(FLAT_NAV_ANNOUNCEMENT);
        await waitForBatchedUpdatesWithAct();

        // Then it waits, so it does not compete with onboarding for a navigation the user has not seen change
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
    });

    it('does not show while its anchor is off screen', async () => {
        // Given a narrow layout whose tab bar is hidden, so there is no More tab to point at
        setLayout(true);

        // When the tooltip is asked for
        const {result} = renderAnnouncement(FLAT_NAV_MORE_TOOLTIP, false);
        await waitForBatchedUpdatesWithAct();

        // Then it stays hidden
        expect(result.current.shouldShowProductTrainingTooltip).toBe(false);
    });
});
