import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type useCreateFlowDiscardGuard from '@hooks/useCreateFlowDiscardGuard';
import type {UseCreateFlowDiscardGuardParams} from '@hooks/useCreateFlowDiscardGuard';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import IOURequestStartPage from '@pages/iou/request/IOURequestStartPage';

import type {IOURequestType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import type {ParamListBase, TabNavigationState} from '@react-navigation/native';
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

// The real guard reads the route of the screen it's in too
const mockUseCreateFlowDiscardGuard = jest.fn<CreateFlowDiscardGuard, [UseCreateFlowDiscardGuardParams]>();
jest.mock('@hooks/useCreateFlowDiscardGuard', () => ({
    __esModule: true,
    default: (params: UseCreateFlowDiscardGuardParams) => mockUseCreateFlowDiscardGuard(params),
}));

function getGuard(isFlowDirty = false): CreateFlowDiscardGuard {
    return {isFlowDirty, isDiscardModalVisible: false, setHasUnsavedInput: jest.fn()};
}

function renderPage() {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <PortalProvider>
                    <NavigationContainer>
                        <IOURequestStartPage
                            route={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['route']>({
                                params: {iouType: CONST.IOU.TYPE.SUBMIT, reportID: '1', transactionID: ''},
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

type MockedTabViewState = Pick<TabNavigationState<ParamListBase>, 'routes'>;

/** The tab view is mocked, so the tabs the page offers are read from the navigation state it is handed. */
function isMockedTabViewState(value: unknown): value is MockedTabViewState {
    return typeof value === 'object' && value !== null && 'routes' in value && Array.isArray(value.routes);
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

    it('defers the cleanup to the discard prompt when back is pressed on a dirty flow', async () => {
        // Given a create flow holding user input, so closing it has to ask before anything is undone. No navigator is
        // mounted, so the calls the back button makes are stubbed.
        mockUseCreateFlowDiscardGuard.mockImplementation(() => getGuard(true));
        jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
        const closeRHPFlowSpy = jest.spyOn(Navigation, 'closeRHPFlow').mockImplementation(() => {});
        const removePreInsertedFullscreenSpy = jest.spyOn(Navigation, 'removePreInsertedFullscreenIfNeeded').mockImplementation(() => {});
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
            await mockUseCreateFlowDiscardGuard.mock.calls.at(-1)?.[0].onBeforeClose?.();
        });

        // Then the tab opened early under the RHP is removed before the flow closes
        expect(removePreInsertedFullscreenSpy).toHaveBeenCalledTimes(1);
    });

    describe('per diem tab', () => {
        const SELF_DM_REPORT_ID = '10';
        const WORKSPACE_REPORT_ID = '20';
        const WORKSPACE_POLICY_ID = 'perDiemWorkspace';
        const PLAIN_WORKSPACE_REPORT_ID = '30';
        const PLAIN_WORKSPACE_POLICY_ID = 'plainWorkspace';

        const renderFromSelfDM = async (draftReportID: string) => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, {
                    reportID: SELF_DM_REPORT_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                    policyID: CONST.POLICY.ID_FAKE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_REPORT_ID}`, {
                    reportID: WORKSPACE_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: WORKSPACE_POLICY_ID,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE_POLICY_ID}`, {
                    id: WORKSPACE_POLICY_ID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    // A workspace the user can submit to, so it counts when the page asks whether any workspace has per diem.
                    name: 'Per diem workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    arePerDiemRatesEnabled: true,
                    units: {time: {enabled: true}},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PLAIN_WORKSPACE_REPORT_ID}`, {
                    reportID: PLAIN_WORKSPACE_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: PLAIN_WORKSPACE_POLICY_ID,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${PLAIN_WORKSPACE_POLICY_ID}`, {
                    id: PLAIN_WORKSPACE_POLICY_ID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                    transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                    reportID: draftReportID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                });
            });

            const {UNSAFE_root: root} = render(
                <OnyxListItemProvider>
                    <LocaleContextProvider>
                        <PortalProvider>
                            <NavigationContainer>
                                <IOURequestStartPage
                                    route={createMock<PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>['route']>({
                                        params: {iouType: CONST.IOU.TYPE.CREATE, reportID: SELF_DM_REPORT_ID, transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID},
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
            await waitForBatchedUpdatesWithAct();
            const navigationState: unknown = root.findAll((node) => typeof node.type === 'string' && String(node.type) === 'TabView').at(0)?.props.navigationState;
            return isMockedTabViewState(navigationState) ? navigationState.routes.map((tabRoute) => tabRoute.name) : [];
        };

        it('keeps the per diem tab when a report of a per diem workspace is picked for an expense started in the self DM', async () => {
            // Given an expense started in the self DM that became a regular expense when the Report row moved its draft
            // to a report of a workspace with per diem
            // When the create expense page renders its tabs
            const tabNames = await renderFromSelfDM(WORKSPACE_REPORT_ID);

            // Then the per diem tab is offered, because the tabs follow the workspace the expense is going to rather
            // than the self DM it was started in
            expect(tabNames).toContain(CONST.TAB_REQUEST.PER_DIEM);
        });

        it('offers no time tab when a report of a time tracking workspace is picked for an expense started in the self DM', async () => {
            // Given an expense started in the self DM whose draft the Report row moved to a report of a workspace with
            // time tracking
            // When the create expense page renders its tabs
            const tabNames = await renderFromSelfDM(WORKSPACE_REPORT_ID);

            // Then the time tab is not offered, because opening it rebuilds the draft on the self DM and its form reads
            // the hourly rate from the self DM's workspace, which has none
            expect(tabNames).not.toContain(CONST.TAB_REQUEST.TIME);
        });

        it('offers no per diem tab when a report of a workspace without per diem is picked, even though another workspace has it', async () => {
            // Given an expense started in the self DM whose draft the Report row moved to a report of a workspace
            // without per diem, while the user also belongs to a workspace that has it
            // When the create expense page renders its tabs
            const tabNames = await renderFromSelfDM(PLAIN_WORKSPACE_REPORT_ID);

            // Then the per diem tab is not offered, because the tab goes by the workspace the expense is going to and
            // not by whether any workspace has per diem
            expect(tabNames).toContain(CONST.TAB_REQUEST.MANUAL);
            expect(tabNames).not.toContain(CONST.TAB_REQUEST.PER_DIEM);
        });

        it('offers no per diem tab for a regular expense that is still on the self DM', async () => {
            // Given a regular expense started in the self DM whose draft was never moved to a workspace
            // When the create expense page renders its tabs
            const tabNames = await renderFromSelfDM(SELF_DM_REPORT_ID);

            // Then the manual tab is there but the per diem one is not, because the self DM has no per diem rates
            expect(tabNames).toContain(CONST.TAB_REQUEST.MANUAL);
            expect(tabNames).not.toContain(CONST.TAB_REQUEST.PER_DIEM);
        });
    });
});
