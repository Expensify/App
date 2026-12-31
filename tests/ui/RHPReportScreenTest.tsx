import {act, render, screen} from '@testing-library/react-native';

import type DeferredImageWithLoadingType from '@components/DeferredImageWithLoading';
import type ScreenWrapperStatusContextType from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RightModalNavigatorParamList} from '@libs/Navigation/types';

import RHPReportScreen from '@pages/inbox/RHPReportScreen';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import type {View as ViewType} from 'react-native';

import React from 'react';

type Props = PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>;
type TransitionEndListener = (event: {data?: {closing: boolean}}) => void;

jest.mock('@components/ImageWithLoading', () => {
    const {View} = jest.requireActual<{View: typeof ViewType}>('react-native');
    return ({source}: {source: {uri: string}}) => <View testID={source.uri} />;
});

// Like the real ReportScreen, every mount starts in a fresh ScreenWrapper whose own transition hasn't ended.
jest.mock('@pages/inbox/ReportScreen', () => {
    const ScreenWrapperStatusContext = jest.requireActual<{default: typeof ScreenWrapperStatusContextType}>('@components/ScreenWrapper/ScreenWrapperStatusContext').default;
    const DeferredImageWithLoading = jest.requireActual<{default: typeof DeferredImageWithLoadingType}>('@components/DeferredImageWithLoading').default;
    const screenStatus = {didScreenTransitionEnd: false, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false};
    return ({route}: {route: {params: {reportID: string}}}) => (
        <ScreenWrapperStatusContext.Provider value={screenStatus}>
            <DeferredImageWithLoading
                source={{uri: `receipt-${route.params.reportID}`}}
                isAuthTokenRequired={false}
            />
        </ScreenWrapperStatusContext.Provider>
    );
});

let transitionEndListener: TransitionEndListener | undefined;
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only stub: RHPReportScreen only calls navigation.addListener
const navigation = {
    addListener: (_event: string, listener: TransitionEndListener) => {
        transitionEndListener = listener;
        return () => {};
    },
} as unknown as Props['navigation'];

function renderReport(reportID: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only stub: RHPReportScreen only reads route.params.reportID
    const route = {
        key: 'SearchReport-1',
        name: 'SearchReport',
        params: {reportID},
    } as unknown as Props['route'];
    return (
        <RHPReportScreen
            route={route}
            navigation={navigation}
        />
    );
}

describe('RHPReportScreen', () => {
    beforeEach(() => {
        transitionEndListener = undefined;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('defers the receipt while the panel slides in', () => {
        // Given the panel was just opened and its slide-in hasn't ended
        render(renderReport('1'));

        // Then the receipt waits, so loading it doesn't compete with the animation
        expect(screen.queryByTestId('receipt-1')).toBeNull();

        // When the panel's closing transition ends instead
        act(() => transitionEndListener?.({data: {closing: true}}));

        // Then the receipt still doesn't skip the wait, because the panel never finished opening
        expect(screen.queryByTestId('receipt-1')).toBeNull();
    });

    it('shows the receipt right away after Next/Previous in an open panel', () => {
        // Given the panel finished opening
        const {rerender} = render(renderReport('1'));
        act(() => transitionEndListener?.({data: {closing: false}}));

        // When Next/Previous sets a new reportID, which remounts ReportScreen with a fresh ScreenWrapper
        rerender(renderReport('2'));

        // Then the new expense's receipt shows without waiting for a transition that won't run
        expect(screen.getByTestId('receipt-2')).toBeTruthy();
        expect(screen.queryByTestId('receipt-1')).toBeNull();
    });

    it('shows the receipt right away after Next/Previous when the opening transitionEnd was missed', () => {
        // Given the panel opened but transitionEnd never fired (it sometimes doesn't on iOS)
        jest.useFakeTimers();
        const {rerender} = render(renderReport('1'));

        // When the same fallback timeout as ScreenWrapper's passes, then Next/Previous remounts ReportScreen
        act(() => jest.advanceTimersByTime(CONST.SCREEN_TRANSITION_END_TIMEOUT));
        rerender(renderReport('2'));

        // Then the new receipt still shows right away instead of waiting another second
        expect(screen.getByTestId('receipt-2')).toBeTruthy();
    });
});
