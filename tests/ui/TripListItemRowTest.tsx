import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TripListItemRow from '@components/Search/SearchList/ListItem/TripListItemRow';
import type {TripListItemType} from '@components/Search/SearchList/ListItem/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

const mockLayout = (isLargeScreenWidth: boolean) =>
    mockedUseResponsiveLayout.mockReturnValue({
        isLargeScreenWidth,
        shouldUseNarrowLayout: !isLargeScreenWidth,
        isSmallScreenWidth: !isLargeScreenWidth,
        isMediumScreenWidth: false,
        isExtraSmallScreenWidth: false,
        isExtraSmallScreenHeight: false,
        isExtraLargeScreenWidth: false,
        isSmallScreen: !isLargeScreenWidth,
        isInNarrowPaneModal: false,
        onboardingIsMediumOrLargerScreenWidth: isLargeScreenWidth,
        isInLandscapeMode: false,
    });

// A trip room shaped like the trip search response
const tripItem: TripListItemType = {
    reportID: '2816018005195895',
    keyForList: '2816018005195895',
    reportName: "Brandon's trip to Tokyo Sales Conference",
    tripName: "Brandon's trip to Tokyo Sales Conference",
    chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
    type: CONST.REPORT.TYPE.CHAT,
    policyID: 'DD949BDE0E77A392',
    startDate: '2026-10-28T00:00:00',
    endDate: '2026-11-01T00:00:00',
    status: CONST.SEARCH.TRIP_STATUS.UPCOMING,
    total: 159732,
    currency: 'USD',
    travelerAccountID: 629,
    traveler: {accountID: 629, displayName: 'Travel Employee', login: 'travel-employee@cplustest.com'},
    formattedTraveler: 'Travel Employee',
    approver: {accountID: 630, displayName: 'Travel Approver', login: 'travel-approver@cplustest.com'},
    formattedApprover: 'Travel Approver',
    action: CONST.SEARCH.ACTION_TYPES.VIEW,
};

const renderRow = (onOpenTripPress = jest.fn(), item: TripListItemType = tripItem, isActionLoading = false) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <TripListItemRow
                item={item}
                columns={[...CONST.SEARCH.TYPE_DEFAULT_COLUMNS.TRIP]}
                showTooltip={false}
                isActionLoading={isActionLoading}
                onOpenTripPress={onOpenTripPress}
            />
        </ComposeProviders>,
    );

describe('TripListItemRow', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        // The row adds the year to dates outside the current one, so pin today to the year of the trip fixture. Timers stay real for Onyx.
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'setInterval'], now: new Date('2026-06-01')});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        jest.useRealTimers();
    });

    it('shows every trip column and opens the trip from View on wide screens', async () => {
        // Given a wide layout, where the trip row is a table row
        mockLayout(true);
        const onOpenTripPress = jest.fn();

        // When the row renders a trip from the trip search
        renderRow(onOpenTripPress);
        await waitForBatchedUpdatesWithAct();

        // Then it shows the start and end dates, the status badge, the trip name, the traveler, the approver and the total
        expect(screen.getByText('Oct 28')).toBeOnTheScreen();
        expect(screen.getByText('Nov 1')).toBeOnTheScreen();
        expect(screen.getByText('Upcoming')).toBeOnTheScreen();
        expect(screen.getByText("Brandon's trip to Tokyo Sales Conference")).toBeOnTheScreen();
        expect(screen.getByText('Travel Employee')).toBeOnTheScreen();
        expect(screen.getByText('Travel Approver')).toBeOnTheScreen();
        expect(screen.getByText('$1,597.32')).toBeOnTheScreen();

        // And View opens the trip, since View and tapping the row both open the trip room
        fireEvent.press(screen.getByText('View'));
        expect(onOpenTripPress).toHaveBeenCalledTimes(1);
    });

    it('shows Review for a trip waiting on the user and keeps it enabled offline', async () => {
        // Given a wide layout, no connection, and a trip with a booking waiting on the user, since Review only opens the trip room
        mockLayout(true);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        const onOpenTripPress = jest.fn();

        // When the row renders the outstanding trip
        renderRow(onOpenTripPress, {...tripItem, status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING, action: CONST.SEARCH.ACTION_TYPES.REVIEW});
        await waitForBatchedUpdatesWithAct();

        // Then the badge reads Outstanding and Review opens the trip room even offline
        expect(screen.getByText('Outstanding')).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Review'));
        expect(onOpenTripPress).toHaveBeenCalledTimes(1);
    });

    it('keeps Review with its spinner while the decision on the last booking is in flight', async () => {
        // Given a wide layout and a trip whose last booking the user just decided, so the search's copy already says View
        mockLayout(true);

        // When the row renders while that decision is still on its way to the server
        renderRow(jest.fn(), {...tripItem, status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING, action: CONST.SEARCH.ACTION_TYPES.VIEW}, true);
        await waitForBatchedUpdatesWithAct();

        // Then it keeps showing the Review button spinning, instead of a plain View that hides the pending decision
        expect(screen.queryByText('View')).not.toBeOnTheScreen();
        expect(screen.getByText('Review')).toBeOnTheScreen();
    });

    it('shows the deadline under a trip waiting on approval, and drops it once the deadline passes while the list stays open', async () => {
        // Given a wide layout, a fixed clock, and a trip whose booking is canceled on its own in 90 seconds unless approved
        jest.useFakeTimers({now: new Date('2026-12-31T10:00:00Z')});
        mockLayout(true);
        const tripData: TripListItemType['tripData'] = {
            tripID: 'trip',
            bookingApprovalState: {
                flight: {
                    status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING,
                    approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD,
                    approvalID: 'approval-flight',
                    approverAccountIDs: [630],
                    deadline: {iso8601: '2026-12-31T10:01:30Z', zoneId: 'UTC'},
                },
            },
        };

        // When the row renders it
        renderRow(jest.fn(), {...tripItem, status: CONST.SEARCH.TRIP_STATUS.OUTSTANDING, tripData});
        await waitForBatchedUpdatesWithAct();

        // Then the deadline shows under the row, so the approver sees how long they have before opening the trip
        expect(screen.getByText(/Auto-cancels in .* if not approved\./)).toBeOnTheScreen();

        // When two minutes pass with no new data, as when the list stays open offline
        await act(async () => {
            jest.advanceTimersByTime(2 * 60 * 1000);
        });

        // Then the line goes away instead of still counting down to a deadline that already passed
        expect(screen.queryByText(/Auto-cancels in/)).not.toBeOnTheScreen();
        jest.useRealTimers();
    });

    it('shows a canceled trip with its own badge', async () => {
        // Given a canceled trip, since the badge follows the status the backend works out
        mockLayout(true);

        // When the row renders it
        renderRow(jest.fn(), {...tripItem, status: CONST.SEARCH.TRIP_STATUS.CANCELED});
        await waitForBatchedUpdatesWithAct();

        // Then the badge reads Canceled
        expect(screen.getByText('Canceled')).toBeOnTheScreen();
    });

    it('shows the same trip data on narrow screens', async () => {
        // Given a narrow layout, where the row is a card without columns or a View button
        mockLayout(false);

        // When the row renders a trip
        renderRow();
        await waitForBatchedUpdatesWithAct();

        // Then the card still shows the dates, status, trip name, traveler and total
        expect(screen.getByText('Oct 28')).toBeOnTheScreen();
        expect(screen.getByText('Nov 1')).toBeOnTheScreen();
        expect(screen.getByText('Upcoming')).toBeOnTheScreen();
        expect(screen.getByText("Brandon's trip to Tokyo Sales Conference")).toBeOnTheScreen();
        expect(screen.getByText('Travel Employee')).toBeOnTheScreen();
        expect(screen.getByText('$1,597.32')).toBeOnTheScreen();
        expect(screen.queryByText('View')).not.toBeOnTheScreen();
    });
});
