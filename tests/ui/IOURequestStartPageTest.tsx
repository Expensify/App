import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type useCreateFlowDiscardGuard from '@hooks/useCreateFlowDiscardGuard';
import type {UseCreateFlowDiscardGuardParams} from '@hooks/useCreateFlowDiscardGuard';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import IOURequestStartPage from '@pages/iou/request/IOURequestStartPage';

import type {IOURequestType, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import type {OnyxEntry} from 'react-native-onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type CreateFlowDiscardGuard = ReturnType<typeof useCreateFlowDiscardGuard>;

jest.mock('@userActions/Tab');
jest.mock('@rnmapbox/maps', () => ({
    default: jest.fn(),
    MarkerView: jest.fn(),
    setAccessToken: jest.fn(),
}));

jest.mock('react-native-tab-view', () => ({
    TabView: 'TabView',
    SceneMap: jest.fn(),
    TabBar: 'TabBar',
}));

jest.mock('react-native-vision-camera', () => ({
    useCameraDevice: jest.fn(),
    useCameraDevices: jest.fn(() => []),
    usePhotoOutput: jest.fn(() => ({capturePhoto: jest.fn()})),
    useFrameOutput: jest.fn(() => ({})),
}));

// Without a workspace that can send invoices, the INVOICE flow shows the not-found page, which reads the route of the
// screen it's in. The page renders here outside a navigator screen.
jest.mock('@pages/ErrorPage/NotFoundPage', () => () => null);

// The real guard reads the route of the screen it's in too
const mockUseCreateFlowDiscardGuard = jest.fn<CreateFlowDiscardGuard, [UseCreateFlowDiscardGuardParams]>();
jest.mock('@hooks/useCreateFlowDiscardGuard', () => ({
    __esModule: true,
    default: (params: UseCreateFlowDiscardGuardParams) => mockUseCreateFlowDiscardGuard(params),
}));

function getGuard(isFlowDirty = false): CreateFlowDiscardGuard {
    return {isFlowDirty, isDiscardModalVisible: false, setHasUnsavedInput: jest.fn()};
}

function getLastGuardParams(): UseCreateFlowDiscardGuardParams | undefined {
    return mockUseCreateFlowDiscardGuard.mock.calls.at(-1)?.[0];
}

// No navigator is mounted, so stub the calls the back button makes. Nothing was opened early under the RHP, so a clean
// flow closes in the same press instead of a frame later.
function spyOnCloseFlowNavigation() {
    jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
    jest.spyOn(Navigation, 'getIsFullscreenPreInsertedUnderRHP').mockReturnValue(false);
    return {
        closeRHPFlowSpy: jest.spyOn(Navigation, 'closeRHPFlow').mockImplementation(() => {}),
        removePreInsertedFullscreenSpy: jest.spyOn(Navigation, 'removePreInsertedFullscreenIfNeeded').mockImplementation(() => {}),
    };
}

function renderPage(iouType: IOUType = CONST.IOU.TYPE.SUBMIT) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <PortalProvider>
                    <NavigationContainer>
                        <IOURequestStartPage
                            route={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['route']>({
                                params: {iouType, reportID: '1', transactionID: ''},
                            })}
                            report={undefined}
                            reportDraft={undefined}
                            navigation={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['navigation']>({})}
                            defaultSelectedTab={CONST.TAB_REQUEST.MANUAL}
                        />
                    </NavigationContainer>
                </PortalProvider>
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

describe('IOURequestStartPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        mockUseCreateFlowDiscardGuard.mockReset();
        mockUseCreateFlowDiscardGuard.mockImplementation(() => getGuard());
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    it('self DM track options should disappear when report moved to workspace', async () => {
        // Given no selected tab data in Onyx
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.IOU_REQUEST_TYPE}`, null);
        });

        // When the page is mounted with MANUAL tab
        renderPage();

        await waitForBatchedUpdatesWithAct();

        // Then the iou type should be MANUAL
        const iouRequestType = await new Promise<OnyxEntry<IOURequestType>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`,
                callback: (val) => {
                    resolve(val?.iouRequestType);
                    connection.unsubscribe();
                },
            });
        });
        expect(iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
    });

    describe('discard guard', () => {
        it('defers the cleanup to the discard prompt when back is pressed on a dirty flow', async () => {
            // Given a create flow holding user input, so closing it has to ask before anything is undone
            mockUseCreateFlowDiscardGuard.mockImplementation(() => getGuard(true));
            const {closeRHPFlowSpy, removePreInsertedFullscreenSpy} = spyOnCloseFlowNavigation();
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // When the user presses the header back button
            fireEvent.press(screen.getByLabelText(translateLocal('common.back')));

            // Then the page only asks to close the RHP, which the guard intercepts with its prompt, and keeps the tab
            // under the RHP in place, because the user may still pick Cancel and stay in the flow
            expect(closeRHPFlowSpy).toHaveBeenCalledTimes(1);
            expect(removePreInsertedFullscreenSpy).not.toHaveBeenCalled();

            // When the user picks Discard, which runs the cleanup the page handed to the guard
            await act(async () => {
                await getLastGuardParams()?.onBeforeClose?.();
            });

            // Then the tab opened early under the RHP is removed before the flow closes
            expect(removePreInsertedFullscreenSpy).toHaveBeenCalledTimes(1);
        });

        it('cleans up and closes right away when back is pressed on a clean flow', async () => {
            // Given a create flow without user input, so there is nothing to lose and nothing to ask about
            const {closeRHPFlowSpy, removePreInsertedFullscreenSpy} = spyOnCloseFlowNavigation();
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // When the user presses the header back button
            fireEvent.press(screen.getByLabelText(translateLocal('common.back')));

            // Then the page cleans up the tab under the RHP first and closes the flow in the same press, with no prompt in between
            expect(removePreInsertedFullscreenSpy).toHaveBeenCalledTimes(1);
            expect(closeRHPFlowSpy).toHaveBeenCalledTimes(1);
            expect(removePreInsertedFullscreenSpy.mock.invocationCallOrder.at(0)).toBeLessThan(closeRHPFlowSpy.mock.invocationCallOrder.at(0) ?? 0);
        });

        it.each([
            {iouType: CONST.IOU.TYPE.SUBMIT, isEnabled: true},
            {iouType: CONST.IOU.TYPE.INVOICE, isEnabled: false},
        ])('enables the flow guard for $iouType: $isEnabled', async ({iouType, isEnabled}) => {
            // Given a create flow of this type. Every flow but INVOICE embeds the confirmation on this page, while INVOICE
            // shows the amount step here, which has a guard of its own.

            // When the page renders
            renderPage(iouType);
            await waitForBatchedUpdatesWithAct();

            // Then the flow guard is on for the flows that embed the confirmation and off for INVOICE, so INVOICE doesn't ask twice
            expect(getLastGuardParams()?.isEnabled).toBe(isEnabled);
        });
    });
});
