import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {ReactNode} from 'react';
import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native');

// The native Hoverable never reports hover, so pressing in and out stands in for the pointer entering and leaving the row
jest.mock('@components/Hoverable', () => {
    const {Pressable: MockPressable} = jest.requireActual<typeof ReactNative>('react-native');
    const {useState: mockUseState} = jest.requireActual<typeof React>('react');
    return ({children, onHoverIn, onHoverOut}: {children: ReactNode | ((isHovered: boolean) => ReactNode); onHoverIn?: () => void; onHoverOut?: () => void}) => {
        const [isHovered, setIsHovered] = mockUseState(false);
        return (
            <MockPressable
                testID="hoverable"
                onPressIn={() => {
                    setIsHovered(true);
                    onHoverIn?.();
                }}
                onPressOut={() => {
                    setIsHovered(false);
                    onHoverOut?.();
                }}
            >
                {typeof children === 'function' ? children(isHovered) : children}
            </MockPressable>
        );
    };
});

// On web the menu floats outside the row and reports its own hover, which this stands in for
jest.mock('@pages/inbox/report/ContextMenu/MiniReportActionContextMenu', () => {
    const {Pressable: MockPressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onHoverChange}: {onHoverChange?: (isHovered: boolean) => void}) => (
        <MockPressable
            testID="mini-menu"
            onPressIn={() => onHoverChange?.(true)}
            onPressOut={() => onHoverChange?.(false)}
        />
    );
});

// The reply avatars and the sender avatar pick their border color from isActive, so the mocks expose it
jest.mock('@pages/inbox/report/ReportActionItemThread', () => {
    const {Text: MockText} = jest.requireActual<typeof ReactNative>('react-native');
    return ({isActive}: {isActive?: boolean}) => <MockText testID={`thread-active-${String(!!isActive)}`}>replies</MockText>;
});
jest.mock('@pages/inbox/report/ReportActionItemFrame', () => {
    const {Text: MockText} = jest.requireActual<typeof ReactNative>('react-native');
    return ({isActive, children}: {isActive: boolean; children: ReactNode}) => (
        <>
            <MockText testID={`frame-active-${String(isActive)}`}>frame</MockText>
            {children}
        </>
    );
});

const ACTION_ID = '12345';

function renderLinkedActionWithReplies() {
    const action: ReportAction = {
        reportActionID: ACTION_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: 1,
        created: '2026-12-29 09:00:00.000',
        shouldShow: true,
        person: [{type: 'TEXT', style: 'strong', text: 'Teammate'}],
        message: [{type: 'COMMENT', html: 'linked message', text: 'linked message'}],
        originalMessage: {html: 'linked message', whisperedTo: []},
        childVisibleActionCount: 2,
        childCommenterCount: 1,
    };
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
            <ScreenWrapper testID="test">
                <PortalProvider>
                    <ReportActionItem
                        reportsParentHierarchy={undefined}
                        chatReport={undefined}
                        report={undefined}
                        transactionThreadReport={undefined}
                        parentReportAction={undefined}
                        action={action}
                        displayAsGroup={false}
                        shouldDisplayNewMarker={false}
                        isFirstVisibleReportAction={false}
                        linkedReportActionID={ACTION_ID}
                    />
                </PortalProvider>
            </ScreenWrapper>
        </ComposeProviders>,
    );
}

describe('ReportActionItem with the floating hover menu', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps the hovered look of a highlighted message while the pointer is on its floating menu', async () => {
        // Given a message opened through a link, which shows the highlight look (the avatars' border in the highlight color) while nobody hovers it
        renderLinkedActionWithReplies();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('thread-active-true')).toBeOnTheScreen();

        // When the pointer enters the row and then moves onto its menu, which floats outside the row, so the row reports its own hover as ended
        // The row's Hoverable is the outermost one, so it comes first
        const [rowHoverArea] = screen.getAllByTestId('hoverable');
        fireEvent(rowHoverArea, 'pressIn');
        fireEvent(screen.getByTestId('mini-menu'), 'pressIn');
        fireEvent(rowHoverArea, 'pressOut');

        // Then the avatars keep the hovered look that matches the row's hover background, as when the menu rendered inside the row
        expect(screen.getByTestId('thread-active-false')).toBeOnTheScreen();
        expect(screen.getByTestId('frame-active-false')).toBeOnTheScreen();

        // When the pointer leaves the menu for somewhere outside the row
        fireEvent(screen.getByTestId('mini-menu'), 'pressOut');

        // Then the highlight look comes back with the highlight background
        expect(screen.getByTestId('thread-active-true')).toBeOnTheScreen();
    });
});
