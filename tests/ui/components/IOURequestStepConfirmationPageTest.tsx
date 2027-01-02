import {act, fireEvent, render, renderHook, screen, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import * as ConfirmAction from '@components/MoneyRequestConfirmationList/confirmAction';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import useConfirmationParticipantSelection from '@hooks/useConfirmationParticipantSelection';
import type UseDiscardChangesConfirmationOptions from '@hooks/useDiscardChangesConfirmation/types';

import {startSplitBill} from '@libs/actions/IOU/Split';
import getCurrentPosition from '@libs/getCurrentPosition';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import * as IOUUtils from '@libs/IOUUtils';
import * as IsReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import * as SubmitWithDismissFirst from '@libs/Navigation/helpers/submitWithDismissFirst';
import Navigation from '@libs/Navigation/Navigation';
// eslint-disable-next-line no-restricted-imports -- Namespace import is required to spy on getChatByParticipants without replacing the production module.
import * as ReportUtils from '@libs/ReportUtils';

import IOURequestStepConfirmationWithWritableReportOrNotFound, {IOURequestStepConfirmationContentWithWritableReportOrNotFound} from '@pages/iou/request/step/IOURequestStepConfirmation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, TaxRatesWithDefault} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type Transaction from '@src/types/onyx/Transaction';
import type {WaypointCollection} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';
import {check, RESULTS} from 'react-native-permissions';

import * as MoneyRequest from '../../../src/libs/actions/IOU/MoneyRequest';
import * as Split from '../../../src/libs/actions/IOU/Split';
import * as TrackExpense from '../../../src/libs/actions/IOU/TrackExpense';
import createRandomPolicy from '../../utils/collections/policies';
import createMockScreenNavigation from '../../utils/createMockScreenNavigation';
import getOnyxValue from '../../utils/getOnyxValue';
import {setupGlobalFetchMock, signInWithTestUser, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@rnmapbox/maps', () => {
    return {
        default: jest.fn(),
        MarkerView: jest.fn(),
        setAccessToken: jest.fn(),
    };
});

jest.mock('@src/languages/IntlStore', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const en: Record<string, unknown> = require('@src/languages/en').default;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const flatten: (obj: Record<string, unknown>) => Record<string, unknown> = require('@src/languages/flattenObject').default;
    const cache = new Map<string, Record<string, unknown>>();
    cache.set('en', flatten(en));
    return {
        getCurrentLocale: jest.fn(() => 'en'),
        getDateFnsLocale: jest.fn(() => undefined),
        load: jest.fn(() => Promise.resolve()),
        get: jest.fn((key: string, locale?: string) => {
            const translations = cache.get(locale ?? 'en');
            return translations?.[key] ?? null;
        }),
    };
});

jest.mock('@assets/emojis', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@assets/emojis');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        default: actual.default,
        importEmojiLocale: jest.fn(() => Promise.resolve()),
    };
});

jest.mock('@libs/EmojiTrie', () => ({
    buildEmojisTrie: jest.fn(),
}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => {
    const actual = jest.requireActual<typeof MoneyRequest>('@libs/actions/IOU/MoneyRequest');
    return {
        ...actual,
        startMoneyRequest: jest.fn(),
    };
});
jest.mock('@libs/actions/IOU/Split', () => {
    const actual = jest.requireActual<typeof Split>('@libs/actions/IOU/Split');
    return {
        ...actual,
        planDistanceRequest: jest.fn(() => ({iouReport: undefined, chatReportID: undefined})),
        commitDistanceRequest: jest.fn(),
        startSplitBill: jest.fn(),
    };
});
jest.mock('@libs/actions/IOU/TrackExpense', () => {
    const actual = jest.requireActual<typeof TrackExpense>('@libs/actions/IOU/TrackExpense');
    return {
        ...actual,
        planRequestMoney: jest.fn(),
        commitRequestMoney: jest.fn(),
        planTrackExpense: jest.fn(),
        commitTrackExpense: jest.fn(),
    };
});
jest.mock('@components/ProductTrainingContext', () => ({
    useProductTrainingContext: () => [false],
}));

const {navigation: mockNavigation, resetScreenFocusListeners} = createMockScreenNavigation();
jest.mock('@src/hooks/useResponsiveLayout');
jest.mock('@libs/getCurrentPosition');
jest.mock('@libs/getIsNarrowLayout', () => jest.fn(() => false));

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: jest.fn(() => false),
        getCurrentRoute: jest.fn(() => ({
            name: 'Money_Request_Step_Confirmation',
            params: {},
        })),
        getState: jest.fn(() => ({})),
        getRootState: jest.fn(() => ({routes: []})),
    },
}));

jest.mock('@libs/Navigation/Navigation', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Money_Request_Step_Confirmation',
            params: {},
        })),
        getState: jest.fn(() => ({})),
        getRootState: jest.fn(() => ({routes: []})),
    };
    return {
        navigate: jest.fn(),
        goBack: jest.fn(),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        dismissModal: jest.fn((options?: {afterTransition?: () => void}) => {
            options?.afterTransition?.();
        }),
        dismissModalWithReport: jest.fn(),
        dismissToPreviousRHP: jest.fn((options?: {afterTransition?: () => void}) => {
            options?.afterTransition?.();
        }),
        setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
        getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
        getPreMountedFullscreenRouteKey: jest.fn(() => undefined),
        getPreInsertedFullscreenRouteName: jest.fn(() => undefined),
        clearFullscreenPreInsertedFlag: jest.fn(),
        revealRouteBeforeDismissingModal: jest.fn((_route: unknown, options?: {afterTransition?: () => void}) => {
            options?.afterTransition?.();
        }),
        getTopmostReportId: jest.fn(() => undefined),
        preInsertFullscreenUnderRHP: jest.fn(),
        removePreInsertedFullscreenIfNeeded: jest.fn(),
        isTopmostRouteModalScreen: jest.fn(() => false),
        navigationRef: mockRef,
    };
});

jest.mock('@react-navigation/native', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Money_Request_Step_Confirmation',
            params: {},
        })),
        getState: jest.fn(() => ({})),
    };
    return {
        ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
        createNavigationContainerRef: jest.fn(() => mockRef),
        useIsFocused: () => true,
        useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn()}),
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
    };
});

// The page renders outside a navigator screen, so the discard guard, which reads the route, is replaced by one that keeps its dirty check
let mockGetHasUnsavedChanges: () => boolean = () => false;
const mockSuppressDiscardPrompt = jest.fn();
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: ({getHasUnsavedChanges}: UseDiscardChangesConfirmationOptions) => {
        mockGetHasUnsavedChanges = getHasUnsavedChanges;
        return {suppressDiscardPrompt: mockSuppressDiscardPrompt};
    },
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const REPORT_ID = '1';
const PARTICIPANT_ACCOUNT_ID = 2;
const TRANSACTION_ID = '1';
const POLICY_ID = 'test-policy-id';
const POLICY_CHAT_REPORT_ID = '595';

const mockSendMoneyElsewhere = jest.fn();
jest.mock('@userActions/IOU/SendMoney', () => ({
    sendMoneyElsewhere: (...args: unknown[]) => {
        mockSendMoneyElsewhere(...args);
    },
    sendMoneyWithWallet: jest.fn(),
}));

// Helper to create a policy with tax and distance enabled
function createPolicyWithTaxAndDistance(): Policy {
    const taxRates: TaxRatesWithDefault = {
        name: 'Tax',
        defaultExternalID: 'taxRate1',
        defaultValue: '5%',
        foreignTaxDefault: 'taxRate2',
        taxes: {
            taxRate1: {
                name: 'Tax Rate 1',
                value: '5%',
                code: 'taxRate1',
                modifiedName: 'Tax Rate 1 (5%)',
                isDisabled: false,
            },
            taxRate2: {
                name: 'Tax Rate 2',
                value: '10%',
                code: 'taxRate2',
                modifiedName: 'Tax Rate 2 (10%)',
                isDisabled: false,
            },
        },
    };

    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
        id: POLICY_ID,
        outputCurrency: 'USD',
        taxRates,
        tax: {
            trackingEnabled: true,
        },
        customUnits: {
            [CONST.CUSTOM_UNITS.NAME_DISTANCE]: {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                customUnitID: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                enabled: true,
                attributes: {
                    unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    taxEnabled: true,
                },
                rates: {
                    altTaxRate: {
                        name: 'Default Rate',
                        customUnitRateID: 'altTaxRate',
                        enabled: true,
                        currency: 'USD',
                        rate: 67,
                        attributes: {
                            taxRateExternalID: 'taxRate1',
                            taxClaimablePercentage: 1,
                        },
                    },
                },
            },
        },
    };
}

function HTMLProviderWrapper({children}: {children: React.ReactNode}) {
    return <HTMLEngineProvider>{children}</HTMLEngineProvider>;
}

// Helper to create waypoints
function createWaypoints(startAddress: string, endAddress: string): WaypointCollection {
    return {
        waypoint0: {
            address: startAddress,
            lat: 40.7128,
            lng: -74.006,
            name: startAddress,
        },
        waypoint1: {
            address: endAddress,
            lat: 40.7589,
            lng: -73.9851,
            name: endAddress,
        },
    };
}

const DEFAULT_SPLIT_TRANSACTION: Transaction = {
    amount: 0,
    isAmountSet: true,
    billable: false,
    comment: {
        attendees: [
            {
                avatarUrl: '',
                displayName: '',
                email: ACCOUNT_LOGIN,
            },
        ],
    },
    created: '2025-08-29',
    currency: 'USD',
    isFromGlobalCreate: false,
    merchant: '(none)',
    participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
    participantsAutoAssigned: true,
    reimbursable: true,
    reportID: REPORT_ID,
    transactionID: TRANSACTION_ID,
};

describe('IOURequestStepConfirmationPageTest', () => {
    // Writes fired during render (e.g. UpdatePreferredLocale) must not hit the real network and leave retry backoff across tests
    setupGlobalFetchMock();

    beforeEach(() => {
        jest.clearAllMocks();
        resetScreenFocusListeners();
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('should not restart the money request creation flow when sending invoice from global FAB', async () => {
        // Given an invoice creation flow started from global FAB menu
        const routeReportID = '1';
        const participantReportID = '2';

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                transactionID: TRANSACTION_ID,
                isFromGlobalCreate: true,
                participants: [
                    {
                        accountID: 1,
                        reportID: participantReportID,
                        iouType: 'invoice',
                    },
                ],
            });
        });

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <IOURequestStepConfirmationWithWritableReportOrNotFound
                                route={{
                                    key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                    name: 'Money_Request_Step_Confirmation',
                                    params: {
                                        action: 'create',
                                        iouType: 'invoice',
                                        transactionID: TRANSACTION_ID,
                                        reportID: routeReportID,
                                    },
                                }}
                                navigation={mockNavigation}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );

        await waitForBatchedUpdatesWithAct();

        // Then startMoneyRequest should not be called from IOURequestConfirmationPage.
        expect(MoneyRequest.startMoneyRequest).not.toHaveBeenCalled();
    });

    it('should create a split expense for a scanned receipt', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                ...DEFAULT_SPLIT_TRANSACTION,
                // A fresh scan has no amount typed in yet; a set amount alone would be a partially entered scan that blocks the split.
                isAmountSet: undefined,
                iouRequestType: 'scan',
                receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
            });
        });

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <IOURequestStepConfirmationWithWritableReportOrNotFound
                                route={{
                                    key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                    name: 'Money_Request_Step_Confirmation',
                                    params: {
                                        action: 'create',
                                        iouType: 'split',
                                        transactionID: TRANSACTION_ID,
                                        reportID: REPORT_ID,
                                    },
                                }}
                                navigation={mockNavigation}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );
        fireEvent.press(await screen.findByText(translateLocal('iou.splitExpense')));
        await waitFor(() => expect(startSplitBill).toHaveBeenCalledTimes(1));
    });

    describe('Scan flow — manually entered amount / merchant / date', () => {
        const SCAN_TRANSACTION: Transaction = {
            ...DEFAULT_SPLIT_TRANSACTION,
            isAmountSet: undefined,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
        };

        async function renderScanConfirmation() {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, SCAN_TRANSACTION);
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(translateLocal('common.showMore')));
            await waitForBatchedUpdatesWithAct();
        }

        it('reveals the amount, merchant and date fields behind "Show more", all empty', async () => {
            await renderScanConfirmation();

            expect(screen.getByLabelText(translateLocal('iou.amount'))).toHaveDisplayValue('');
            expect(screen.getByLabelText(translateLocal('common.merchant'))).toHaveDisplayValue('');
            expect(screen.getByLabelText(translateLocal('common.date'))).toHaveDisplayValue('');
        });

        it('blocks a partially filled scan and flags the field that is still blank', async () => {
            await renderScanConfirmation();

            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Starbucks');
            fireEvent.changeText(screen.getByLabelText(translateLocal('iou.amount')), '12.34');
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText(translateLocal('iou.createExpense')));
            await waitForBatchedUpdatesWithAct();

            // Entering two of the three turns this into a manual expense, so the untouched date is now required.
            expect(screen.getByText(translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();
            expect(TrackExpense.planRequestMoney).not.toHaveBeenCalled();
        });

        it('stops requiring the blank fields once the partially filled ones are cleared back to an untouched scan', async () => {
            await renderScanConfirmation();

            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Starbucks');
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translateLocal('iou.createExpense')));
            await waitForBatchedUpdatesWithAct();
            // Both fields left blank are flagged, not just one.
            expect(screen.getAllByText(translateLocal('common.error.fieldRequired'))).toHaveLength(2);

            // Clearing the merchant hands all three fields back to SmartScan, so nothing is required any more and the
            // error must not be left stranded on a field the user has no reason to fill in.
            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), '');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText(translateLocal('common.error.fieldRequired'))).not.toBeOnTheScreen();

            jest.mocked(getCurrentPosition).mockImplementationOnce(async (success) => {
                success({
                    coords: {latitude: 40.7128, longitude: -74.006, altitude: null, accuracy: null, altitudeAccuracy: null, heading: null, speed: null},
                    timestamp: 0,
                });
            });
            fireEvent.press(screen.getByText(translateLocal('iou.createExpense')));
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText(translateLocal('common.error.fieldRequired'))).not.toBeOnTheScreen();
            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1));
        });

        it('drops the "Automatic" label from all three fields as soon as any one of them is entered', async () => {
            await renderScanConfirmation();

            // The category field carries the same label, so count the ones that leave rather than expecting none left.
            const automaticLabelCount = screen.getAllByText(translateLocal('common.automatic')).length;
            expect(automaticLabelCount).toBeGreaterThanOrEqual(3);

            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Starbucks');
            await waitForBatchedUpdatesWithAct();

            // Entering one is the point where the expense stops being scanned, so none of the three is automatic now.
            expect(screen.queryAllByText(translateLocal('common.automatic'))).toHaveLength(automaticLabelCount - 3);

            // Clearing it hands all three back to SmartScan, so the labels come back.
            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), '');
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryAllByText(translateLocal('common.automatic'))).toHaveLength(automaticLabelCount);
        });

        it('drops the "Automatic" label while a field is focused, and brings it back if the field is left empty', async () => {
            await renderScanConfirmation();

            const automaticLabelCount = screen.getAllByText(translateLocal('common.automatic')).length;

            // Focusing is the user taking the field over, so the label goes before the first keystroke.
            fireEvent(screen.getByLabelText(translateLocal('iou.amount')), 'focus');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryAllByText(translateLocal('common.automatic'))).toHaveLength(automaticLabelCount - 1);

            // Leaving it without entering anything hands the field back to SmartScan.
            fireEvent(screen.getByLabelText(translateLocal('iou.amount')), 'blur');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryAllByText(translateLocal('common.automatic'))).toHaveLength(automaticLabelCount);

            fireEvent(screen.getByLabelText(translateLocal('common.merchant')), 'focus');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryAllByText(translateLocal('common.automatic'))).toHaveLength(automaticLabelCount - 1);
        });

        it('swaps the "Automatic" label for the currency button once the amount is the user\'s to enter', async () => {
            await renderScanConfirmation();

            const currencyButton = new RegExp(translateLocal('common.selectCurrency'));

            // Blank and unfocused the amount belongs to SmartScan, so the row carries the label and none of the controls.
            expect(screen.queryByLabelText(currencyButton)).not.toBeOnTheScreen();

            fireEvent(screen.getByLabelText(translateLocal('iou.amount')), 'focus');
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(currencyButton)).toBeOnTheScreen();

            // Blurring an amount the user never entered hands the field back, and the controls go with the label.
            fireEvent(screen.getByLabelText(translateLocal('iou.amount')), 'blur');
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText(currencyButton)).not.toBeOnTheScreen();

            // Entering another of the three fields also makes the amount the user's, so the controls stay put.
            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Starbucks');
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByLabelText(currencyButton)).toBeOnTheScreen();
        });

        it('hands a cleared date back to SmartScan instead of emptying it', async () => {
            await renderScanConfirmation();

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {created: '2025-01-15', isCreatedSet: true});
            });
            expect(screen.getByLabelText(translateLocal('common.date'))).toHaveDisplayValue('2025-01-15');

            fireEvent(screen.getByLabelText(translateLocal('common.date')), 'onInputChange', '');
            await waitForBatchedUpdatesWithAct();

            // The field reads as "Automatic" again, while the transaction keeps a date to fall back on.
            expect(screen.getByLabelText(translateLocal('common.date'))).toHaveDisplayValue('');
            expect(screen.queryByText(translateLocal('common.error.fieldRequired'))).not.toBeOnTheScreen();

            const draft = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            expect(draft?.created).toBe('2025-01-15');
            expect(draft?.isCreatedSet).toBe(false);
        });

        it('submits the entered amount, merchant and date instead of waiting for SmartScan', async () => {
            await renderScanConfirmation();

            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Starbucks');
            fireEvent.changeText(screen.getByLabelText(translateLocal('iou.amount')), '12.34');
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {created: '2025-01-15', isCreatedSet: true});
            });

            fireEvent.press(screen.getByText(translateLocal('iou.createExpense')));
            await waitForBatchedUpdatesWithAct();

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.[0].transactionParams).toEqual(
                expect.objectContaining({amount: 1234, merchant: 'Starbucks', created: '2025-01-15'}),
            );
        });

        describe('location at submit', () => {
            it('creates the expense with the position the scan screen cached, without reading the device again', async () => {
                // Given a scan on the confirm screen, location permission already granted, and a position the scan screen cached when it opened
                jest.mocked(check).mockResolvedValue(RESULTS.GRANTED);
                await act(async () => {
                    await Onyx.merge(ONYXKEYS.USER_LOCATION, {latitude: 40.7128, longitude: -74.006});
                });
                await renderScanConfirmation();

                // When the user submits the scan
                fireEvent.press(screen.getByText(translateLocal('iou.createExpense')));
                await waitForBatchedUpdatesWithAct();

                // Then the expense is created carrying the cached position, with no location read holding the tap up
                expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
                expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.[0].gpsPoint).toEqual({lat: 40.7128, long: -74.006});
                expect(getCurrentPosition).not.toHaveBeenCalled();
            });
        });
    });

    it('should create a split expense for each scanned receipt', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                ...DEFAULT_SPLIT_TRANSACTION,
                // A fresh scan has no amount typed in yet; a set amount alone would be a partially entered scan that blocks the split.
                isAmountSet: undefined,
                iouRequestType: 'scan',
                receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
                transactionID: '1',
            });
        });

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
                ...DEFAULT_SPLIT_TRANSACTION,
                isAmountSet: undefined,
                iouRequestType: 'scan',
                receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                transactionID: '2',
            });
        });

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <IOURequestStepConfirmationWithWritableReportOrNotFound
                                route={{
                                    key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                    name: 'Money_Request_Step_Confirmation',
                                    params: {
                                        action: 'create',
                                        iouType: 'split',
                                        transactionID: TRANSACTION_ID,
                                        reportID: REPORT_ID,
                                    },
                                }}
                                navigation={mockNavigation}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );
        fireEvent.press(await screen.findByText(translateLocal('iou.createExpenses', 2)));
        await waitFor(() => expect(startSplitBill).toHaveBeenCalledTimes(2));
    });

    describe('Tax Calculation Tests', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        it('should update tax amount when waypoints change in distance request', async () => {
            const policy = createPolicyWithTaxAndDistance();
            const initialWaypoints = createWaypoints('New York', 'Boston');
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    amount: 5000,
                    currency: 'USD',
                    comment: {
                        waypoints: initialWaypoints,
                        customUnit: {
                            customUnitRateID: 'altTaxRate',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-74.006, 40.7128],
                                    [-73.9851, 40.7589],
                                ],
                            },
                        },
                    },
                    merchant: 'Distance',
                    created: '2025-01-15',
                    taxCode: 'taxRate1',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    participants: [{isPolicyExpenseChat: true, selected: true, reportID: POLICY_CHAT_REPORT_ID}],
                });
            });

            const {rerender} = render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Get initial tax amount from transaction
            let transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            const initialTaxAmount = transaction?.taxAmount;
            expect(initialTaxAmount).toBeTruthy();
            expect(initialTaxAmount).toBeGreaterThan(0);

            // Update waypoints to simulate distance change
            const updatedWaypoints = createWaypoints('New York', 'Philadelphia');
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    comment: {
                        waypoints: updatedWaypoints,
                        customUnit: {
                            customUnitRateID: 'altTaxRate',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 70000,
                            geometry: {
                                coordinates: [
                                    [-74.006, 40.7128],
                                    [-75.1652, 39.9526],
                                ],
                            },
                        },
                    },
                    amount: 3500,
                });
            });

            rerender(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Get updated tax amount
            transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            const updatedTaxAmount = transaction?.taxAmount;

            // Tax amount should update based on new distance
            expect(updatedTaxAmount).toBeTruthy();
            expect(updatedTaxAmount).not.toBe(initialTaxAmount);
            expect(updatedTaxAmount).toBeGreaterThan(0);
        });

        it('should recalculate tax amount with foreign tax rate when currency changes', async () => {
            const policy = createPolicyWithTaxAndDistance();

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    amount: 10000,
                    currency: 'USD',
                    merchant: 'Test Merchant',
                    created: '2025-01-15',
                    taxCode: 'taxRate1',
                    taxAmount: 476,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{isPolicyExpenseChat: true, selected: true, reportID: POLICY_CHAT_REPORT_ID}],
                });
            });

            const {rerender} = render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Verify initial tax with default rate (5%)
            let transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            expect(transaction?.taxCode).toBe('taxRate1');
            expect(transaction?.taxAmount).toBe(476);

            // Change currency to EUR (should trigger foreign tax default)
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    currency: 'EUR',
                });
            });

            rerender(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Get tax after currency change
            transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            // Tax code should change to foreign default (taxRate2 - 10%)
            expect(transaction?.taxCode).toBe('taxRate2');

            // Tax amount should be recalculated with the new 10% rate (not zero, and different from 5% rate)
            expect(transaction?.taxAmount).toBeDefined();
            expect(transaction?.taxAmount).toBeGreaterThan(0);
            expect(transaction?.taxAmount).not.toBe(476);

            // With 10% tax on 10000: taxAmount = (10000 - 10000/1.10) = 909
            expect(transaction?.taxAmount).toBe(909);
        });

        it('should zero out tax when re-selecting distance rate without reclaimable configured', async () => {
            const policy = createPolicyWithTaxAndDistance();
            const waypoints = createWaypoints('New York', 'Boston');

            // Add a second rate WITHOUT taxClaimablePercentage (simulating no reclaimable amount entered)
            if (policy.customUnits?.[CONST.CUSTOM_UNITS.NAME_DISTANCE]) {
                policy.customUnits[CONST.CUSTOM_UNITS.NAME_DISTANCE].rates = {
                    ...policy.customUnits[CONST.CUSTOM_UNITS.NAME_DISTANCE].rates,
                    altTaxRate2: {
                        name: 'Rate Without Reclaimable',
                        customUnitRateID: 'altTaxRate2',
                        enabled: true,
                        currency: 'USD',
                        rate: 100,
                        attributes: {
                            taxRateExternalID: 'taxRate2',
                            // Note: taxClaimablePercentage intentionally omitted to test the bug
                        },
                    },
                };
            }

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    amount: 5000,
                    currency: 'USD',
                    comment: {
                        waypoints,
                        customUnit: {
                            customUnitRateID: 'altTaxRate2',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-74.006, 40.7128],
                                    [-73.9851, 40.7589],
                                ],
                            },
                        },
                    },
                    merchant: 'Distance',
                    created: '2025-01-15',
                    taxCode: 'taxRate2',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    participants: [{isPolicyExpenseChat: true, selected: true, reportID: POLICY_CHAT_REPORT_ID}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Read tax amount - should be zero since taxClaimablePercentage is not configured
            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            // taxClaimablePercentage defaults to 0, so tax should calculate correctly consistently with how it is calculated in the backend
            expect(transaction?.taxAmount).toBeDefined();
            expect(transaction?.taxAmount).toBe(0);

            // Tax code should be taxRate2 (from the distance rate configuration)
            expect(transaction?.taxCode).toBe('taxRate2');
        });

        it('should handle edge case: tax calculation with changing distance rates', async () => {
            const policy = createPolicyWithTaxAndDistance();
            const waypoints = createWaypoints('San Francisco', 'Los Angeles');

            // Add a second rate to the policy
            if (policy.customUnits?.[CONST.CUSTOM_UNITS.NAME_DISTANCE]) {
                policy.customUnits[CONST.CUSTOM_UNITS.NAME_DISTANCE].rates = {
                    ...policy.customUnits[CONST.CUSTOM_UNITS.NAME_DISTANCE].rates,
                    altTaxRate2: {
                        name: 'Higher Rate',
                        customUnitRateID: 'altTaxRate2',
                        enabled: true,
                        currency: 'USD',
                        rate: 100,
                        attributes: {
                            taxRateExternalID: 'taxRate2',
                            taxClaimablePercentage: 1,
                        },
                    },
                };
            }

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    amount: 5000,
                    currency: 'USD',
                    comment: {
                        waypoints,
                        customUnit: {
                            customUnitRateID: 'altTaxRate',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-122.4194, 37.7749],
                                    [-118.2437, 34.0522],
                                ],
                            },
                        },
                    },
                    merchant: 'Distance',
                    created: '2025-01-15',
                    taxCode: 'taxRate1',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    participants: [{isPolicyExpenseChat: true, selected: true, reportID: POLICY_CHAT_REPORT_ID}],
                });
            });

            const {rerender} = render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Get initial tax
            let transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            const initialTaxAmount = transaction?.taxAmount;
            const initialTaxCode = transaction?.taxCode;

            // Switch to higher rate
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    comment: {
                        waypoints,
                        customUnit: {
                            customUnitRateID: 'altTaxRate2',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-122.4194, 37.7749],
                                    [-118.2437, 34.0522],
                                ],
                            },
                        },
                    },
                    amount: 7500,
                    taxCode: 'taxRate2',
                });
            });

            rerender(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // Get updated tax
            transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);

            const updatedTaxAmount = transaction?.taxAmount;
            const updatedTaxCode = transaction?.taxCode;

            // Tax should update appropriately with new rate
            expect(updatedTaxAmount).toBeDefined();
            expect(updatedTaxAmount).toBeGreaterThan(0);
            expect(updatedTaxCode).toBe('taxRate2');
            expect(updatedTaxAmount).not.toBe(initialTaxAmount);
            expect(updatedTaxCode).not.toBe(initialTaxCode);
        });
    });

    describe('Report selection guard tests', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        function getConfirmButtonRegex() {
            // Covers all likely labels, e.g. "Create $10.00 expense" and "Create 3 expenses"
            return /^Create .*expense/i;
        }

        it.each([true, false])('sends an invoice to a contact without opening a DM or an uncreated report (existing DM: %s)', async (hasExistingDM) => {
            // Given a contact selected from Inbox, with an optimistic invoice ID that does not exist yet
            const invoiceChatReportID = hasExistingDM ? '123456789' : '123456790';
            const transactionID = hasExistingDM ? 'tx-invoice-existing-dm' : 'tx-invoice-new-contact';
            const dmReportID = '987654321';
            let unmount: (() => void) | undefined;
            jest.mocked(getIsNarrowLayout).mockReturnValue(true);
            const isReportTopmostSplitNavigatorSpy = jest.spyOn(IsReportTopmostSplitNavigator, 'default').mockReturnValue(true);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                        id: POLICY_ID,
                        name: 'Invoice workspace',
                        type: CONST.POLICY.TYPE.TEAM,
                        role: CONST.POLICY.ROLE.ADMIN,
                        ownerAccountID: ACCOUNT_ID,
                        owner: ACCOUNT_LOGIN,
                        outputCurrency: 'USD',
                        invoice: {companyName: 'Test Company', companyWebsite: 'https://example.com'},
                    });
                    if (hasExistingDM) {
                        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${dmReportID}`, {
                            reportID: dmReportID,
                            type: CONST.REPORT.TYPE.CHAT,
                            participants: {[ACCOUNT_ID]: {}, [PARTICIPANT_ACCOUNT_ID]: {}},
                        });
                    }
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: invoiceChatReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test invoice',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [
                            {accountID: PARTICIPANT_ACCOUNT_ID, login: 'recipient@user.com', selected: true},
                            {policyID: POLICY_ID, isSender: true, selected: false},
                        ],
                    });
                });

                const rendered = render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.INVOICE,
                                                transactionID,
                                                reportID: invoiceChatReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );
                unmount = rendered.unmount;
                await waitForBatchedUpdatesWithAct();
                // Allow speculative mounting to run before checking that no uncreated report is opened.
                await act(async () => {
                    await new Promise((resolve) => {
                        setTimeout(resolve, CONST.MAX_TRANSITION_DURATION_MS * 2);
                    });
                });
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReportID}`)).toBeUndefined();
                expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalled();

                // When the user sends the invoice through the confirmation page
                fireEvent.press(screen.getByRole('button', {name: /^Send invoice/i}));
                await waitForBatchedUpdatesWithAct();

                // Then submission creates the invoice chat before opening it, never the contact's ordinary DM
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReportID}`)).toEqual(
                    expect.objectContaining({reportID: invoiceChatReportID, chatType: CONST.REPORT.CHAT_TYPE.INVOICE, policyID: POLICY_ID}),
                );
                expect(jest.mocked(Navigation.dismissModalWithReport).mock.calls.map(([report]) => report?.reportID)).toEqual([invoiceChatReportID]);
                expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalled();
                expect(Navigation.revealRouteBeforeDismissingModal).not.toHaveBeenCalled();
                expect(jest.mocked(Navigation.navigate).mock.calls.map(([route]) => route)).not.toEqual(expect.arrayContaining([expect.stringContaining(dmReportID)]));
            } finally {
                unmount?.();
                await waitForBatchedUpdatesWithAct();
                isReportTopmostSplitNavigatorSpy.mockRestore();
                jest.mocked(getIsNarrowLayout).mockReturnValue(false);
            }
        });

        it('uses the transaction optimistic report ID for a brand-new P2P pre-mount and pay destination', async () => {
            // Given a brand-new P2P recipient with no existing chat, so the screen must reuse the
            // transaction's optimistic report ID rather than one a builder would otherwise mint
            const optimisticP2PReportID = 'optimistic-p2p-report-1';
            const transactionID = 'tx-new-p2p';
            let sendMoney: ((paymentMethod: PaymentMethodType | undefined) => Promise<void>) | undefined;
            const originalBuildConfirmAction = ConfirmAction.default;
            const buildConfirmActionSpy = jest.spyOn(ConfirmAction, 'default').mockImplementation((params) => {
                sendMoney = params.onSendMoney;
                return originalBuildConfirmAction(params);
            });
            const submitWithDismissFirstSpy = jest.spyOn(SubmitWithDismissFirst, 'submitWithDismissFirst').mockImplementation((params) => {
                params.executeWrite({shouldHandleNavigation: false});
            });
            const getChatByParticipantsSpy = jest.spyOn(ReportUtils, 'getChatByParticipants').mockReturnValue(undefined);
            const getReusableP2PReportIDSpy = jest.spyOn(IOUUtils, 'getReusableP2PReportID').mockReturnValue(optimisticP2PReportID);
            jest.mocked(getIsNarrowLayout).mockReturnValue(true);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: optimisticP2PReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.PAY,
                                                transactionID,
                                                reportID: optimisticP2PReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );

                // When the screen renders and resolves the P2P destination
                await waitForBatchedUpdatesWithAct();

                expect(getReusableP2PReportIDSpy).toHaveBeenCalledWith(expect.objectContaining({accountID: PARTICIPANT_ACCOUNT_ID}), optimisticP2PReportID);
                // Then it pre-mounts the report at the transaction's own optimistic ID, not a different one
                await waitFor(
                    () =>
                        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(
                            ROUTES.REPORT_WITH_ID.getRoute(optimisticP2PReportID, undefined, undefined, undefined, undefined, true),
                        ),
                    {timeout: 2000},
                );

                // When the user sends money
                await act(async () => {
                    await sendMoney?.(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
                });

                // Then submission also uses that same optimistic report ID, so the pre-mounted screen ends up
                // subscribed to the report that actually gets created
                expect(submitWithDismissFirstSpy).toHaveBeenCalledWith(expect.objectContaining({destinationReportID: optimisticP2PReportID}));
                expect(mockSendMoneyElsewhere).toHaveBeenCalledWith(expect.objectContaining({optimisticChatReportID: optimisticP2PReportID}));
            } finally {
                buildConfirmActionSpy.mockRestore();
                submitWithDismissFirstSpy.mockRestore();
                getChatByParticipantsSpy.mockRestore();
                getReusableP2PReportIDSpy.mockRestore();
                jest.mocked(getIsNarrowLayout).mockReturnValue(false);
            }
        });

        it('still reveals the pay destination when its wide pre-mount is the topmost report', async () => {
            // Given a wide pre-mount of the pay destination, which puts it on top of a background Reports stack
            const optimisticP2PReportID = 'optimistic-p2p-report-2';
            const transactionID = 'tx-wide-pay';
            let sendMoney: ((paymentMethod: PaymentMethodType | undefined) => Promise<void>) | undefined;
            const originalBuildConfirmAction = ConfirmAction.default;
            const buildConfirmActionSpy = jest.spyOn(ConfirmAction, 'default').mockImplementation((params) => {
                sendMoney = params.onSendMoney;
                return originalBuildConfirmAction(params);
            });
            const submitWithDismissFirstSpy = jest.spyOn(SubmitWithDismissFirst, 'submitWithDismissFirst').mockImplementation(() => {});
            const getChatByParticipantsSpy = jest.spyOn(ReportUtils, 'getChatByParticipants').mockReturnValue(undefined);
            const getReusableP2PReportIDSpy = jest.spyOn(IOUUtils, 'getReusableP2PReportID').mockReturnValue(optimisticP2PReportID);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: optimisticP2PReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.PAY,
                                                transactionID,
                                                reportID: optimisticP2PReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );
                await waitForBatchedUpdatesWithAct();
                jest.mocked(Navigation.getPreMountedFullscreenRouteKey).mockReturnValue('Report-wide-pre-mount-1');
                jest.mocked(Navigation.getTopmostReportId).mockReturnValue(optimisticP2PReportID);

                // When the user sends money
                await act(async () => {
                    await sendMoney?.(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
                });

                // Then it goes through the reveal instead of the plain path that dismisses first and drops the pre-mount
                expect(submitWithDismissFirstSpy).toHaveBeenCalledWith(expect.objectContaining({destinationReportID: optimisticP2PReportID}));
            } finally {
                buildConfirmActionSpy.mockRestore();
                submitWithDismissFirstSpy.mockRestore();
                getChatByParticipantsSpy.mockRestore();
                getReusableP2PReportIDSpy.mockRestore();
                jest.mocked(Navigation.getPreMountedFullscreenRouteKey).mockReturnValue(undefined);
                jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);
            }
        });

        it('keeps the narrow pay path when the narrow pre-insert is the topmost report', async () => {
            // Given a narrow pre-insert of the pay destination, which already sits under the RHP as the topmost report
            const optimisticP2PReportID = 'optimistic-p2p-report-3';
            const transactionID = 'tx-narrow-pay';
            let sendMoney: ((paymentMethod: PaymentMethodType | undefined) => Promise<void>) | undefined;
            const originalBuildConfirmAction = ConfirmAction.default;
            const buildConfirmActionSpy = jest.spyOn(ConfirmAction, 'default').mockImplementation((params) => {
                sendMoney = params.onSendMoney;
                return originalBuildConfirmAction(params);
            });
            const submitWithDismissFirstSpy = jest.spyOn(SubmitWithDismissFirst, 'submitWithDismissFirst').mockImplementation(() => {});
            const getChatByParticipantsSpy = jest.spyOn(ReportUtils, 'getChatByParticipants').mockReturnValue(undefined);
            const getReusableP2PReportIDSpy = jest.spyOn(IOUUtils, 'getReusableP2PReportID').mockReturnValue(optimisticP2PReportID);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: optimisticP2PReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.PAY,
                                                transactionID,
                                                reportID: optimisticP2PReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );
                await waitForBatchedUpdatesWithAct();
                jest.mocked(Navigation.getIsFullscreenPreInsertedUnderRHP).mockReturnValue(true);
                jest.mocked(Navigation.getTopmostReportId).mockReturnValue(optimisticP2PReportID);

                // When the user sends money
                await act(async () => {
                    await sendMoney?.(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
                });

                // Then sendMoney navigates on its own as it did before wide pre-mounts, because only a wide pre-mount hides the topmost report
                expect(submitWithDismissFirstSpy).not.toHaveBeenCalled();
            } finally {
                buildConfirmActionSpy.mockRestore();
                submitWithDismissFirstSpy.mockRestore();
                getChatByParticipantsSpy.mockRestore();
                getReusableP2PReportIDSpy.mockRestore();
                jest.mocked(Navigation.getIsFullscreenPreInsertedUnderRHP).mockReturnValue(false);
                jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);
            }
        });

        it('keeps the IOU report as pre-mount destination when the flow starts from it, instead of the participant chat', async () => {
            // Given an existing 1:1 chat and an IOU report under it, and a flow started from that IOU report to add another expense.
            // The chat has exactly the current user and the participant, so the 1:1 chat lookup finds it.
            const chatReportID = 'p2p-chat-1';
            const iouReportID = 'p2p-iou-report-1';
            const transactionID = 'tx-from-iou-report';
            jest.mocked(getIsNarrowLayout).mockReturnValue(true);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
                        reportID: chatReportID,
                        type: CONST.REPORT.TYPE.CHAT,
                        participants: {[ACCOUNT_ID]: {}, [PARTICIPANT_ACCOUNT_ID]: {}},
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
                        reportID: iouReportID,
                        chatReportID,
                        type: CONST.REPORT.TYPE.IOU,
                        ownerAccountID: ACCOUNT_ID,
                        managerID: PARTICIPANT_ACCOUNT_ID,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: iouReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: PARTICIPANT_ACCOUNT_ID, reportID: chatReportID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID,
                                                reportID: iouReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );

                // When the screen renders and resolves the pre-mount destination
                await waitForBatchedUpdatesWithAct();

                // Then the IOU report the flow started from is pre-inserted, not the participant chat the lookup resolved
                await waitFor(() => expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(iouReportID)), {timeout: 2000});
                expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalledWith(expect.stringContaining(chatReportID));
            } finally {
                jest.mocked(getIsNarrowLayout).mockReturnValue(false);
            }
        });

        it('pre-mounts the picked workspace chat when the expense was moved away from the route workspace chat', async () => {
            // Given a global create from the Inbox, where the route was seeded with the default workspace chat and the
            // "To" picker (only editable from global create) then moved the expense to another workspace chat.
            // The route still points at the default chat, so the screen can't resolve a report and has to rely on the participant.
            const routeWorkspaceChatReportID = 'route-workspace-chat';
            const pickedWorkspaceChatReportID = 'picked-workspace-chat';
            const transactionID = 'tx-picked-workspace';
            jest.mocked(getIsNarrowLayout).mockReturnValue(true);
            const isReportTopmostSplitNavigatorSpy = jest.spyOn(IsReportTopmostSplitNavigator, 'default').mockReturnValue(true);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${routeWorkspaceChatReportID}`, {
                        reportID: routeWorkspaceChatReportID,
                        policyID: 'route-policy',
                        type: CONST.REPORT.TYPE.CHAT,
                        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${pickedWorkspaceChatReportID}`, {
                        reportID: pickedWorkspaceChatReportID,
                        policyID: POLICY_ID,
                        type: CONST.REPORT.TYPE.CHAT,
                        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: pickedWorkspaceChatReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: 0, reportID: pickedWorkspaceChatReportID, policyID: POLICY_ID, isPolicyExpenseChat: true, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID,
                                                reportID: routeWorkspaceChatReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );

                // When the screen renders and resolves the pre-mount destination
                await waitForBatchedUpdatesWithAct();

                // Then the picked workspace chat - where the expense lands - is pre-inserted, so dismissing reveals it
                // directly instead of flashing the screen underneath before navigating there
                await waitFor(() => expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(pickedWorkspaceChatReportID)), {
                    timeout: 2000,
                });
                expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalledWith(expect.stringContaining(routeWorkspaceChatReportID));
            } finally {
                isReportTopmostSplitNavigatorSpy.mockRestore();
                jest.mocked(getIsNarrowLayout).mockReturnValue(false);
            }
        });

        it('pre-mounts the workspace chat picked on the receipt being viewed when there are multiple receipts', async () => {
            // Given a global create with two receipts, where the first one is still on the default workspace chat the route
            // was seeded with and the "To" picker moved only the second one to another workspace chat. The picker writes to the
            // receipt being viewed, so the route's (first) transaction no longer reflects where the expenses are submitted.
            const routeWorkspaceChatReportID = 'route-workspace-chat';
            const pickedWorkspaceChatReportID = 'picked-workspace-chat';
            const firstTransactionID = 'tx-first-receipt';
            const secondTransactionID = 'tx-second-receipt';
            jest.mocked(getIsNarrowLayout).mockReturnValue(true);
            const isReportTopmostSplitNavigatorSpy = jest.spyOn(IsReportTopmostSplitNavigator, 'default').mockReturnValue(true);
            const baseTransaction = {
                amount: 1000,
                isAmountSet: true,
                currency: 'USD',
                merchant: 'Test',
                created: '2025-01-15',
                isFromGlobalCreate: true,
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            };

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${routeWorkspaceChatReportID}`, {
                        reportID: routeWorkspaceChatReportID,
                        policyID: 'route-policy',
                        type: CONST.REPORT.TYPE.CHAT,
                        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${pickedWorkspaceChatReportID}`, {
                        reportID: pickedWorkspaceChatReportID,
                        policyID: POLICY_ID,
                        type: CONST.REPORT.TYPE.CHAT,
                        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${firstTransactionID}`, {
                        ...baseTransaction,
                        transactionID: firstTransactionID,
                        reportID: routeWorkspaceChatReportID,
                        participants: [{accountID: 0, reportID: routeWorkspaceChatReportID, policyID: 'route-policy', isPolicyExpenseChat: true, selected: true}],
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${secondTransactionID}`, {
                        ...baseTransaction,
                        transactionID: secondTransactionID,
                        reportID: pickedWorkspaceChatReportID,
                        participants: [{accountID: 0, reportID: pickedWorkspaceChatReportID, policyID: POLICY_ID, isPolicyExpenseChat: true, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID: firstTransactionID,
                                                reportID: routeWorkspaceChatReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );
                await waitForBatchedUpdatesWithAct();
                jest.mocked(Navigation.preInsertFullscreenUnderRHP).mockClear();

                // When the user moves on to the second receipt, the one whose workspace was changed
                const nextReceiptButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
                fireEvent.press(nextReceiptButton);
                await waitForBatchedUpdatesWithAct();

                // Then the workspace chat picked for that receipt - where the expenses land - is pre-inserted, rather than the
                // first receipt's workspace chat, which would leave the user in a workspace the expenses were not submitted to
                await waitFor(() => expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(pickedWorkspaceChatReportID)), {
                    timeout: 2000,
                });
            } finally {
                isReportTopmostSplitNavigatorSpy.mockRestore();
                jest.mocked(getIsNarrowLayout).mockReturnValue(false);
            }
        });

        it('skips the P2P chat lookup entirely for a self-DM destination', async () => {
            // Given a self-DM destination: the sole selected participant resolves to the current user's own self-DM and
            // carries accountID 0, so a P2P lookup here could only ever scan the whole report collection for a chat with
            // account 0 that can never exist. The sibling P2P tests above assert the lookup still runs for real recipients.
            const selfDMReportID = 'self-dm-report-1';
            const transactionID = 'tx-self-dm';
            const getChatByParticipantsSpy = jest.spyOn(ReportUtils, 'getChatByParticipants');

            try {
                await act(async () => {
                    await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                        reportID: selfDMReportID,
                        type: CONST.REPORT.TYPE.CHAT,
                        chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                        participants: {[ACCOUNT_ID]: {}},
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        isFromGlobalCreate: true,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: 0, isSelfDM: true, reportID: selfDMReportID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID,
                                                reportID: selfDMReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );

                // When the screen renders and resolves its destination
                await waitForBatchedUpdatesWithAct();

                // Then it never runs the P2P scan. The screen's reactive selector is the only caller that hands the
                // report collection in as an argument, so a two-argument call is that selector and nothing else.
                expect(getChatByParticipantsSpy.mock.calls.filter((call) => call.length > 1)).toHaveLength(0);

                // And it still resolved the destination as a self-DM one, so confirming tracks the expense
                fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

                await waitFor(() => expect(TrackExpense.planTrackExpense).toHaveBeenCalled());
            } finally {
                getChatByParticipantsSpy.mockRestore();
            }
        });

        it('should not fallback to route report when transaction report differs and is not usable', async () => {
            const routeReportID = '100';
            const transactionReportID = '200';
            const transactionID = 'tx-1';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
                id: POLICY_ID,
                harvesting: {enabled: false},
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${routeReportID}`, {
                    reportID: routeReportID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionReportID}`, {
                    reportID: transactionReportID,
                    policyID: POLICY_ID,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: transactionReportID,
                    amount: 1000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: routeReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            const requestMoneyMock = jest.mocked(TrackExpense.planRequestMoney);
            const params = requestMoneyMock.mock.calls.at(0)?.at(0);
            expect(params?.report).toBeUndefined();
        });

        it('should fallback to route report when transaction report matches the route and is not usable', async () => {
            const routeReportID = '101';
            const transactionID = 'tx-2';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
                id: POLICY_ID,
                harvesting: {enabled: false},
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                // Make the (route + transaction) report "processing" so shouldUseTransactionReport becomes false
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${routeReportID}`, {
                    reportID: routeReportID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: routeReportID,
                    amount: 1000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: routeReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            const requestMoneyMock = jest.mocked(TrackExpense.planRequestMoney);
            const params = requestMoneyMock.mock.calls.at(0)?.at(0);
            expect(params?.report?.reportID).toBe(routeReportID);
        });

        it('should use the transaction report when it is allowed, even if it differs from the route', async () => {
            const routeReportID = '102';
            const transactionReportID = '202';
            const transactionID = 'tx-3';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
                id: POLICY_ID,
                harvesting: {enabled: false},
            };

            const canAddTransactionSpy = jest.spyOn(require('@libs/ReportUtils'), 'canAddTransaction').mockReturnValue(true);

            try {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${routeReportID}`, {
                        reportID: routeReportID,
                        policyID: POLICY_ID,
                        type: CONST.REPORT.TYPE.CHAT,
                    });
                    // Make the transaction report not "processing"
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionReportID}`, {
                        reportID: transactionReportID,
                        policyID: POLICY_ID,
                        type: CONST.REPORT.TYPE.CHAT,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                        transactionID,
                        reportID: transactionReportID,
                        amount: 1000,
                        isAmountSet: true,
                        currency: 'USD',
                        merchant: 'Test',
                        created: '2025-01-15',
                        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                        participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                    });
                });

                render(
                    <OnyxListItemProvider>
                        <HTMLProviderWrapper>
                            <CurrentUserPersonalDetailsProvider>
                                <LocaleContextProvider>
                                    <IOURequestStepConfirmationWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID,
                                                reportID: routeReportID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                    />
                                </LocaleContextProvider>
                            </CurrentUserPersonalDetailsProvider>
                        </HTMLProviderWrapper>
                    </OnyxListItemProvider>,
                );

                await waitForBatchedUpdatesWithAct();
                fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

                await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
                const requestMoneyMock = jest.mocked(TrackExpense.planRequestMoney);
                const params = requestMoneyMock.mock.calls.at(0)?.at(0);
                expect(params?.report?.reportID).toBe(transactionReportID);
            } finally {
                canAddTransactionSpy.mockRestore();
            }
        });

        it('sends a quick-action expense started before an offline recipient synced to the existing chat with the real account', async () => {
            // Given a chat with a recipient created offline, who still has an optimistic accountID
            const chatReportID = '7001';
            const realAccountID = 50;
            const optimisticAccountID = 40;
            const login = 'new.login@example.com';
            const transactionID = 'tx-quick-action';
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [optimisticAccountID]: {accountID: optimisticAccountID, login, displayName: login, isOptimisticPersonalDetail: true},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
                    reportID: chatReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    participants: {
                        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [optimisticAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                });

                // And a second expense started from the FAB quick action for that chat, whose recipient the page fills in from the chat
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: chatReportID,
                    amount: 2000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    isFromGlobalCreate: true,
                    isFromFloatingActionButton: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: chatReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // When the first expense syncs while the page is open, replacing the optimistic accountID with the real one
            await act(async () => {
                await Onyx.update([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {[realAccountID]: {accountID: realAccountID, login, displayName: login}},
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`,
                        value: {participants: {[realAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}}},
                    },
                ]);
                await Onyx.update([
                    {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[optimisticAccountID]: null}},
                    {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, value: {participants: {[optimisticAccountID]: null}}},
                ]);
            });
            await waitForBatchedUpdatesWithAct();

            // And the user submits the second expense
            fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

            // Then the expense goes to the existing chat with the real account, so the chat isn't rebuilt as a new one
            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            const params = jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.at(0);
            expect(params?.participantParams.participant.accountID).toBe(realAccountID);
            expect(params?.participantParams.participant.login).toBe(login);
            expect(params?.report?.reportID).toBe(chatReportID);
        });

        it('sends an expense to an existing Expensify user to the existing chat when the server returns their account without a login', async () => {
            // Given a chat with an existing Expensify user who was picked offline, so they still have an optimistic accountID
            const chatReportID = '7002';
            const realAccountID = 51;
            const optimisticAccountID = 41;
            const login = 'existing.user@example.com';
            const transactionID = 'tx-existing-user';
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [optimisticAccountID]: {accountID: optimisticAccountID, login, displayName: login, isOptimisticPersonalDetail: true},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
                    reportID: chatReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    participants: {
                        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [optimisticAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                });

                // And a second expense to the same recipient, picked from the participant list while offline
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: chatReportID,
                    amount: 2000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    isFromGlobalCreate: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: optimisticAccountID, login, reportID: chatReportID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: chatReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // When the first expense syncs while the page is open, and the server returns the real account without its login
            await act(async () => {
                await Onyx.update([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {[realAccountID]: {accountID: realAccountID, displayName: 'Existing User'}},
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`,
                        value: {participants: {[realAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}}},
                    },
                ]);
                await Onyx.update([
                    {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[optimisticAccountID]: null}},
                    {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, value: {participants: {[optimisticAccountID]: null}}},
                ]);
            });
            await waitForBatchedUpdatesWithAct();

            // And the user submits the second expense
            fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

            // Then the expense goes to the existing chat with the real account, found through the chat because there is no login
            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            const params = jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.at(0);
            expect(params?.participantParams.participant.accountID).toBe(realAccountID);
            expect(params?.report?.reportID).toBe(chatReportID);
        });

        it('sends an expense to the existing chat when the recipient synced without a login before the page opened', async () => {
            // Given a second expense draft to an existing Expensify user who was picked offline, so the draft saved their optimistic accountID and their chat
            const chatReportID = '7004';
            const realAccountID = 53;
            const optimisticAccountID = 43;
            const login = 'synced.user@example.com';
            const transactionID = 'tx-synced-before-open';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: chatReportID,
                    amount: 2000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    isFromGlobalCreate: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: optimisticAccountID, login, reportID: chatReportID, selected: true}],
                });

                // And the first expense already synced, for example while the app was in the background, so the chat only lists the
                // real account and the server returned it without its login
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[realAccountID]: {accountID: realAccountID, displayName: 'Synced User'}});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
                    reportID: chatReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    participants: {
                        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [realAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                });
            });

            // When the confirmation page opens only after the sync
            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: chatReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdatesWithAct();

            // And the user submits the second expense
            fireEvent.press(await screen.findByText(getConfirmButtonRegex()));

            // Then the expense goes to the existing chat with the real account, found through the chat the draft saved
            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            const params = jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.at(0);
            expect(params?.participantParams.participant.accountID).toBe(realAccountID);
            expect(params?.report?.reportID).toBe(chatReportID);
        });

        it("keeps the recipient's split share when their optimistic accountID is replaced on sync", async () => {
            // Given a chat with a recipient created offline, who still has an optimistic accountID
            const chatReportID = '7003';
            const realAccountID = 52;
            const optimisticAccountID = 42;
            const login = 'split.login@example.com';
            const transactionID = 'tx-split-share';
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [optimisticAccountID]: {accountID: optimisticAccountID, login, displayName: login, isOptimisticPersonalDetail: true},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
                    reportID: chatReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    participants: {
                        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [optimisticAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                });

                // And a $30 split started from that chat, with $15 shares saved under the optimistic accountID
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: chatReportID,
                    amount: 3000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: optimisticAccountID, login, selected: true}],
                    splitShares: {
                        [ACCOUNT_ID]: {amount: 1500, isModified: false},
                        [optimisticAccountID]: {amount: 1500, isModified: false},
                    },
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SPLIT,
                                            transactionID,
                                            reportID: chatReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            // When the first expense syncs while the page is open, replacing the optimistic accountID with the real one
            await act(async () => {
                await Onyx.update([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {[realAccountID]: {accountID: realAccountID, login, displayName: login}},
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`,
                        value: {participants: {[realAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}}},
                    },
                ]);
                await Onyx.update([
                    {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[optimisticAccountID]: null}},
                    {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, value: {participants: {[optimisticAccountID]: null}}},
                ]);
            });
            await waitForBatchedUpdatesWithAct();

            // Then the draft's recipient and their $15 share both move to the real accountID, which the split row reads
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(draft?.participants?.at(0)?.accountID).toBe(realAccountID);
            expect(draft?.splitShares?.[realAccountID]?.amount).toBe(1500);
            expect(draft?.splitShares?.[optimisticAccountID]).toBeUndefined();
        });
    });

    describe('Unreported transaction tests', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        it('should route unreported manual expense to requestMoney and skip trackExpense', async () => {
            const transactionID = 'tx-unreported-1';

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 1000,
                    isAmountSet: true,
                    currency: 'USD',
                    merchant: 'Test Merchant',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(/^Create .*expense/i));

            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
            expect(TrackExpense.planTrackExpense).not.toHaveBeenCalled();
        });

        it('should route unreported distance expense to the self DM through trackExpense and never plan a distance request', async () => {
            // Given a distance expense started from global create and headed to the self DM, which is the only flow that
            // leaves the draft unreported (reportID 0) at confirmation
            const selfDMReportID = 'self-dm-report-dist';
            const transactionID = 'tx-unreported-dist';
            const policy = createPolicyWithTaxAndDistance();

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                    reportID: selfDMReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                    participants: {[ACCOUNT_ID]: {}},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    isFromGlobalCreate: true,
                    amount: 5000,
                    currency: 'USD',
                    comment: {
                        waypoints: createWaypoints('New York', 'Boston'),
                        customUnit: {
                            customUnitRateID: 'altTaxRate',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-74.006, 40.7128],
                                    [-73.9851, 40.7589],
                                ],
                            },
                        },
                    },
                    merchant: 'Distance',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    participants: [{accountID: 0, isSelfDM: true, reportID: selfDMReportID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.TRACK,
                                            transactionID,
                                            reportID: selfDMReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            // When the expense is confirmed
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(/^Create .*expense/i));
            await waitForBatchedUpdatesWithAct();

            // Then it is tracked in the self DM, since CreateDistanceRequest has no self DM target
            await waitFor(() => expect(TrackExpense.planTrackExpense).toHaveBeenCalled());
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        const renderUnreportedManualExpense = async (hasWorkspace: boolean, isStartedInSelfDM = false) => {
            const selfDMReportID = 'self-dm-report-row';
            const transactionID = 'tx-unreported-row';
            await act(async () => {
                if (hasWorkspace) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {...createPolicyWithTaxAndDistance(), type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN});
                    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
                }
                await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                    reportID: selfDMReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                    participants: {[ACCOUNT_ID]: {}},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    // An expense started in the self DM chat keeps that chat's ID; None or picking yourself sets the unreported one
                    reportID: isStartedInSelfDM ? selfDMReportID : CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 5000,
                    currency: 'USD',
                    merchant: 'Merchant',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    participants: [{accountID: 0, isSelfDM: true, reportID: selfDMReportID, selected: true}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.TRACK,
                                            transactionID,
                                            reportID: selfDMReportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdatesWithAct();
        };

        it('keeps the Report row, showing None, for an expense left off any report when there is a workspace to report it on', async () => {
            // Given a member of a group workspace whose draft expense Report > None moved to the self DM, which turns the
            // form into a track expense one
            // When the confirmation page shows that draft
            await renderUnreportedManualExpense(true);

            // Then the Report row is still there and reads None, because the expense is not saved yet and the user can
            // still decide to put it on a report
            expect(await screen.findByText('Report')).toBeOnTheScreen();
            expect(screen.getByText('None')).toBeOnTheScreen();
        });

        it('shows the Report row, reading None, for an expense started in the self DM when there is a workspace to report it on', async () => {
            // Given a member of a group workspace who started an expense in the self DM chat, so the draft carries that
            // chat's ID rather than the unreported one
            // When the confirmation page shows that draft
            await renderUnreportedManualExpense(true, true);

            // Then the Report row is there and reads None, because the choice to report an expense should not depend
            // on how the draft got to the self DM
            expect(await screen.findByText('Report')).toBeOnTheScreen();
            expect(screen.getByText('None')).toBeOnTheScreen();
        });

        it('hides the Report row for an expense left off any report when there is no workspace to report it on', async () => {
            // Given a user with no group workspace and a draft expense on the self DM
            // When the confirmation page shows that draft
            await renderUnreportedManualExpense(false);

            // Then the form is shown with no Report row, because the row would have nothing to offer
            expect(await screen.findByText(/^Create .*expense/i)).toBeOnTheScreen();
            expect(screen.queryByText('Report')).toBeNull();
            expect(screen.queryByText('None')).toBeNull();
        });
    });

    describe('Distance request tests', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        it('should plan the distance request with personalDetails for non-unreported distance expense', async () => {
            // Given a distance draft on a workspace expense report
            const transactionID = 'tx-dist-1';
            const policy = createPolicyWithTaxAndDistance();

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                    transactionID,
                    reportID: REPORT_ID,
                    amount: 5000,
                    currency: 'USD',
                    comment: {
                        waypoints: createWaypoints('New York', 'Boston'),
                        customUnit: {
                            customUnitRateID: 'altTaxRate',
                        },
                    },
                    routes: {
                        route0: {
                            distance: 100000,
                            geometry: {
                                coordinates: [
                                    [-74.006, 40.7128],
                                    [-73.9851, 40.7589],
                                ],
                            },
                        },
                    },
                    merchant: 'Distance',
                    created: '2025-01-15',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    participants: [{isPolicyExpenseChat: true, selected: true, reportID: POLICY_CHAT_REPORT_ID}],
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.SUBMIT,
                                            transactionID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            // When the expense is created from the confirmation page
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText(/^Create .*expense/i));

            // Then it is planned with the personal details and the plan is committed, since a plan on its own writes nothing
            await waitFor(() => expect(Split.planDistanceRequest).toHaveBeenCalled());
            const params = jest.mocked(Split.planDistanceRequest).mock.calls.at(0)?.at(0);
            expect(params?.personalDetails).toBeDefined();
            expect(Split.commitDistanceRequest).toHaveBeenCalledTimes(1);
        });
    });

    describe('Transaction navigation (prev/next)', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        it('keeps an amount entered on one receipt when traversing away and back (multi-scan)', async () => {
            // Given two scanned drafts confirmed together, on a surface that exposes the scan fields
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '1',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '2',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            const of = translateLocal('common.of');
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();

            // The Scan confirmation opens in compact mode, so the fields have to be revealed first
            async function revealFields() {
                fireEvent.press(screen.getByText(translateLocal('common.showMore')));
                await waitForBatchedUpdatesWithAct();
            }

            // When an amount is entered on the first receipt, leaving its merchant and date blank
            await revealFields();
            fireEvent.changeText(screen.getByLabelText(translateLocal('iou.amount')), '43');
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByLabelText(translateLocal('iou.amount'))).toHaveDisplayValue('43');

            // And confirming raises the required errors, which hold the first receipt's fields open
            fireEvent.press(screen.getByText(translateLocal('iou.createExpenses', 2)));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getAllByText(translateLocal('common.error.fieldRequired')).length).toBeGreaterThan(0);

            // And the user traverses to the second receipt
            const nextButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
            fireEvent.press(nextButton);
            expect(await screen.findByText(`2 ${of} 2`)).toBeOnTheScreen();
            await waitForBatchedUpdatesWithAct();

            // Then the second receipt stays collapsed, because the required errors belong to the first receipt (#101146)
            expect(screen.getByText(translateLocal('common.showMore'))).toBeOnTheScreen();
            expect(screen.queryByLabelText(translateLocal('iou.amount'))).not.toBeOnTheScreen();

            // And coming back re-opens the first receipt's fields and shows the amount that was entered, reseeded from the transaction rather than left blank
            const prevButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.previousExpense')});
            fireEvent.press(prevButton);
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByLabelText(translateLocal('iou.amount'))).toHaveDisplayValue('43.00');
        });

        it('keeps the fields of a manually filled receipt expanded when traversing away and back (multi-scan)', async () => {
            // Given two scanned drafts confirmed together, on a surface that exposes the scan fields
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '1',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '2',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            const of = translateLocal('common.of');
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();

            // When the user reveals the fields of the first receipt and fills in its amount, without confirming
            fireEvent.press(screen.getByText(translateLocal('common.showMore')));
            await waitForBatchedUpdatesWithAct();
            fireEvent.changeText(screen.getByLabelText(translateLocal('iou.amount')), '43');
            await waitForBatchedUpdatesWithAct();

            // And traverses to the second receipt, which has nothing filled in, so it opens collapsed as usual
            const nextButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
            fireEvent.press(nextButton);
            expect(await screen.findByText(`2 ${of} 2`)).toBeOnTheScreen();
            expect(screen.queryByLabelText(translateLocal('iou.amount'))).not.toBeOnTheScreen();

            // Then coming back to the first receipt shows its filled-in fields right away instead of hiding them behind "Show more"
            const prevButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.previousExpense')});
            fireEvent.press(prevButton);
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();
            expect(screen.getByLabelText(translateLocal('iou.amount'))).toHaveDisplayValue('43.00');
            expect(screen.queryByText(translateLocal('common.showMore'))).not.toBeOnTheScreen();
        });

        it('keeps a receipt expanded once the user opened it, even with nothing filled in, when traversing away and back (multi-scan)', async () => {
            // Given two scanned drafts confirmed together, on a surface that exposes the scan fields
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '1',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '2',
                    isAmountSet: undefined,
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            const of = translateLocal('common.of');
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();

            // When the user moves to the second receipt and opens its fields without entering anything
            const nextButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
            fireEvent.press(nextButton);
            expect(await screen.findByText(`2 ${of} 2`)).toBeOnTheScreen();
            fireEvent.press(screen.getByText(translateLocal('common.showMore')));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByLabelText(translateLocal('iou.amount'))).toBeOnTheScreen();

            // And goes back to the first receipt, which they never opened, so it is still collapsed
            const prevButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.previousExpense')});
            fireEvent.press(prevButton);
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();
            expect(screen.queryByLabelText(translateLocal('iou.amount'))).not.toBeOnTheScreen();

            // Then returning to the second receipt shows it still expanded, the way the user left it
            const nextButtonAgain = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
            fireEvent.press(nextButtonAgain);
            expect(await screen.findByText(`2 ${of} 2`)).toBeOnTheScreen();
            expect(screen.getByLabelText(translateLocal('iou.amount'))).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('common.showMore'))).not.toBeOnTheScreen();
        });

        it('switches the displayed transaction when pressing the Next and Previous buttons', async () => {
            // Given two scanned draft transactions, so the confirmation renders in its multi-transaction mode
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '1',
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    transactionID: '2',
                    iouRequestType: 'scan',
                    receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'split',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            const of = translateLocal('common.of');

            // The confirmation starts on the first of the two transactions
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();

            // When pressing the Next button
            const nextButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.nextExpense')});
            fireEvent.press(nextButton);

            // Then the second transaction is displayed (setCurrentTransactionID committed inside startTransition)
            expect(await screen.findByText(`2 ${of} 2`)).toBeOnTheScreen();

            // And pressing the Previous button returns to the first transaction
            const prevButton = screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('common.previousExpense')});
            fireEvent.press(prevButton);
            expect(await screen.findByText(`1 ${of} 2`)).toBeOnTheScreen();
        });
    });

    describe('Participant picker auto-open', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        /** Renders the confirmation for a manual expense with the given recipients. */
        async function renderManualConfirmation(participants: Participant[]) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    amount: 1000,
                    currency: 'USD',
                    created: '2025-08-29',
                    merchant: '(none)',
                    isFromGlobalCreate: true,
                    participants,
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'create',
                                            transactionID: TRANSACTION_ID,
                                            reportID: '',
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdatesWithAct();
        }

        function getParticipantsPageNavigations() {
            return jest.mocked(Navigation.navigate).mock.calls.filter(([route]) => route.includes('expense-participants'));
        }

        it('opens the participants page once, from the confirmation, when a new manual expense has no recipient', async () => {
            // Given a new manual expense with no recipient and no default one to fall back to
            await renderManualConfirmation([]);

            // Then the participants page is opened on its own, flagged so a pick returns to this confirmation
            const navigations = getParticipantsPageNavigations();
            expect(navigations).toHaveLength(1);
            const [participantsRoute] = navigations.at(0) ?? [];
            expect(participantsRoute).toContain('isFromConfirmation=true');

            // When the expense updates without gaining a recipient, e.g. after coming back from the page with no pick
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {merchant: 'Coffee'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then it is not opened again, since the user already dismissed it
            expect(getParticipantsPageNavigations()).toHaveLength(1);
        });

        it('does not open the participants page when the expense already has a recipient', async () => {
            // Given a manual expense that already has a recipient
            await renderManualConfirmation([{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}]);

            // Then there is nothing to pick, so the confirmation stays in front
            expect(getParticipantsPageNavigations()).toHaveLength(0);
        });
    });

    describe('Participant switch field resets', () => {
        const SOURCE_POLICY_ID = 'sourcePolicy';
        const DESTINATION_POLICY_ID = 'destinationPolicy';
        const SOURCE_CHAT_REPORT_ID = 'sourceChat';
        const DESTINATION_CHAT_REPORT_ID = 'destinationChat';
        const DESTINATION_DEFAULT_CATEGORY = 'Destination default category';

        function createPolicyExpenseChat(reportID: string, policyID: string) {
            return {
                reportID,
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                isOwnPolicyExpenseChat: true,
            };
        }

        function createWorkspaceParticipant(reportID: string, policyID: string): Participant {
            return {reportID, policyID, isPolicyExpenseChat: true, selected: true};
        }

        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}`, {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Source policy'), id: SOURCE_POLICY_ID});
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${DESTINATION_POLICY_ID}`, {
                    ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE, 'Destination policy'),
                    id: DESTINATION_POLICY_ID,
                    customUnits: {
                        [CONST.CUSTOM_UNITS.NAME_DISTANCE]: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            enabled: true,
                            defaultCategory: DESTINATION_DEFAULT_CATEGORY,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                            rates: {},
                        },
                    },
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_CHAT_REPORT_ID}`, createPolicyExpenseChat(SOURCE_CHAT_REPORT_ID, SOURCE_POLICY_ID));
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_CHAT_REPORT_ID}`, createPolicyExpenseChat(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID));
            });
        });

        /**
         * Renders the confirmation for a manual expense that is currently assigned to the source workspace and carries
         * a category and a tag from it.
         */
        async function renderConfirmationOnSourceWorkspace(extraTransactionData: Partial<Transaction> = {}) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    amount: 1000,
                    currency: 'USD',
                    created: '2025-08-29',
                    merchant: '(none)',
                    reportID: SOURCE_CHAT_REPORT_ID,
                    participants: [createWorkspaceParticipant(SOURCE_CHAT_REPORT_ID, SOURCE_POLICY_ID)],
                    category: 'Source category',
                    tag: 'Source tag',
                    ...extraTransactionData,
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: SOURCE_CHAT_REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
        }

        function getPolicyByID(policyID?: string) {
            return new Promise<OnyxEntry<Policy>>((resolve) => {
                if (!policyID) {
                    resolve(undefined);
                    return;
                }
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (value) => {
                        resolve(value);
                        connection.unsubscribe();
                    },
                });
            });
        }

        /** Picks the recipients the way the participants page does when it was opened from this confirmation. */
        async function selectParticipants(participants: Participant[]) {
            const transaction = await getDraftTransaction();
            // Mirror the real picker: resolve the chosen workspace's policy and pass it to onParticipantsAdded.
            const selectedPolicy = await getPolicyByID(participants.at(0)?.policyID);
            const {result} = renderHook(
                () =>
                    useConfirmationParticipantSelection({
                        transaction,
                        iouType: CONST.IOU.TYPE.SUBMIT,
                        reportID: SOURCE_CHAT_REPORT_ID,
                        policyID: SOURCE_POLICY_ID,
                        isDistanceRequest: transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE,
                        blockDistanceRequestIfNeeded: () => false,
                        onIOUTypeChange: jest.fn(),
                    }),
                {
                    wrapper: ({children}) => (
                        <OnyxListItemProvider>
                            <CurrentUserPersonalDetailsProvider>{children}</CurrentUserPersonalDetailsProvider>
                        </OnyxListItemProvider>
                    ),
                },
            );
            act(() => {
                result.current.handleParticipantsAdded(participants, selectedPolicy);
            });
            await waitForBatchedUpdatesWithAct();
        }

        function getDraftTransaction() {
            return new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`,
                    callback: (value) => {
                        resolve(value);
                        connection.unsubscribe();
                    },
                });
            });
        }

        it('resets the category and the tag when the expense is moved to another workspace', async () => {
            // Given a manual expense assigned to the source workspace with one of its categories and tags selected
            await renderConfirmationOnSourceWorkspace();

            // When a different workspace is selected in the participant picker
            await selectParticipants([createWorkspaceParticipant(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID)]);

            // Then the source workspace's category and tag are cleared, since they don't exist in the destination one
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.category).toBe('');
            expect(draftTransaction?.tag).toBe('');
        });

        it('restores the cleared category when the destination workspace still has it enabled', async () => {
            const SHARED_CATEGORY = 'Shared category';

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: SOURCE_CHAT_REPORT_ID,
                    category: SHARED_CATEGORY,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${DESTINATION_POLICY_ID}`, {
                    [SHARED_CATEGORY]: {name: SHARED_CATEGORY, enabled: true},
                });
            });
            await renderConfirmationOnSourceWorkspace({category: SHARED_CATEGORY});

            await selectParticipants([createWorkspaceParticipant(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID)]);

            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.category).toBe(SHARED_CATEGORY);
        });

        it('keeps the category and the tag when the same workspace is selected again', async () => {
            // Given a manual expense assigned to the source workspace with one of its categories and tags selected
            await renderConfirmationOnSourceWorkspace();

            // When the same workspace is selected again in the participant picker
            await selectParticipants([createWorkspaceParticipant(SOURCE_CHAT_REPORT_ID, SOURCE_POLICY_ID)]);

            // Then the already selected category and tag are left untouched
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.category).toBe('Source category');
            expect(draftTransaction?.tag).toBe('Source tag');
        });

        it('resets the category and the tag when a P2P recipient is selected', async () => {
            // Given a manual expense assigned to the source workspace with one of its categories and tags selected
            await renderConfirmationOnSourceWorkspace();

            // When a P2P recipient is selected in the participant picker
            await selectParticipants([{accountID: PARTICIPANT_ACCOUNT_ID, login: 'recipient@user.com', selected: true}]);

            // Then the workspace's category and tag no longer apply and are cleared
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.category).toBe('');
            expect(draftTransaction?.tag).toBe('');
        });

        it("applies the destination workspace's default distance category when the expense is moved to it", async () => {
            // Given a distance expense assigned to the source workspace, and a destination workspace with a default
            // category configured on its distance unit
            await renderConfirmationOnSourceWorkspace({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {waypoints: createWaypoints('New York', 'Boston')},
            });

            // When the destination workspace is selected in the participant picker
            await selectParticipants([createWorkspaceParticipant(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID)]);

            // Then the destination workspace's default category is applied instead of the source workspace's one
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.category).toBe(DESTINATION_DEFAULT_CATEGORY);
            expect(draftTransaction?.tag).toBe('');
        });

        it('moves every receipt of a multi-scan batch to the selected workspace', async () => {
            const SECOND_TRANSACTION_ID = '2';

            // Given two scanned receipts confirmed together, both assigned to the source workspace
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${SECOND_TRANSACTION_ID}`, {
                    transactionID: SECOND_TRANSACTION_ID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    amount: 0,
                    currency: 'USD',
                    created: '2025-08-29',
                    merchant: '(none)',
                    reportID: SOURCE_CHAT_REPORT_ID,
                    participants: [createWorkspaceParticipant(SOURCE_CHAT_REPORT_ID, SOURCE_POLICY_ID)],
                    category: 'Source category',
                    tag: 'Source tag',
                    receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
                });
            });
            await renderConfirmationOnSourceWorkspace({
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                amount: 0,
                receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
            });

            // When a different workspace is selected in the participant picker while the first receipt is on screen
            await selectParticipants([createWorkspaceParticipant(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID)]);

            // Then the receipt that isn't on screen is moved too, because submitting sends every receipt in the batch to
            // the visible receipt's recipient, so a different recipient on another receipt would be silently ignored
            const secondDraftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${SECOND_TRANSACTION_ID}`,
                    callback: (value) => {
                        resolve(value);
                        connection.unsubscribe();
                    },
                });
            });
            const firstDraftTransaction = await getDraftTransaction();
            for (const draftTransaction of [firstDraftTransaction, secondDraftTransaction]) {
                expect(draftTransaction?.participants?.at(0)?.policyID).toBe(DESTINATION_POLICY_ID);
                expect(draftTransaction?.reportID).toBe(DESTINATION_CHAT_REPORT_ID);
                expect(draftTransaction?.category).toBe('');
                expect(draftTransaction?.tag).toBe('');
            }
        });

        it('clears the draft vendor when switching to another workspace', async () => {
            // Given a manual workspace expense with a selected vendor from the source workspace
            await renderConfirmationOnSourceWorkspace({
                comment: {vendor: {externalID: 'vendor-1', name: 'Acme', wasManuallySet: true}},
            });

            // When a different workspace is selected in the participant picker
            await selectParticipants([createWorkspaceParticipant(DESTINATION_CHAT_REPORT_ID, DESTINATION_POLICY_ID)]);

            // Then the source workspace vendor is cleared so it cannot carry over to the new workspace
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.comment?.vendor).toBeUndefined();
        });

        it('clears the draft vendor when switching to a P2P chat', async () => {
            // Given a manual workspace expense with a selected vendor
            await renderConfirmationOnSourceWorkspace({
                comment: {vendor: {externalID: 'vendor-1', name: 'Acme', wasManuallySet: true}},
            });

            // When a P2P recipient is selected in the participant picker
            await selectParticipants([{accountID: PARTICIPANT_ACCOUNT_ID, login: 'recipient@user.com', selected: true}]);

            // Then the workspace vendor is cleared because P2P expenses do not support workspace vendors
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.comment?.vendor).toBeUndefined();
        });

        it('clears the draft vendor when switching to self DM', async () => {
            // Given a manual workspace expense with a selected vendor
            await renderConfirmationOnSourceWorkspace({
                comment: {vendor: {externalID: 'vendor-1', name: 'Acme', wasManuallySet: true}},
            });

            // When the self DM is selected in the participant picker
            await selectParticipants([{accountID: ACCOUNT_ID, login: ACCOUNT_LOGIN, isSelfDM: true, selected: true}]);

            // Then the workspace vendor is cleared because tracked self-DM expenses do not accept a vendor
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.comment?.vendor).toBeUndefined();
        });

        it('keeps the draft vendor when the same workspace is selected again', async () => {
            // Given a manual workspace expense with a selected vendor
            const selectedVendor = {externalID: 'vendor-1', name: 'Acme', wasManuallySet: true};
            await renderConfirmationOnSourceWorkspace({
                comment: {vendor: selectedVendor},
            });

            // When the same workspace is selected again in the participant picker
            await selectParticipants([createWorkspaceParticipant(SOURCE_CHAT_REPORT_ID, SOURCE_POLICY_ID)]);

            // Then the selected vendor remains intact
            const draftTransaction = await getDraftTransaction();
            expect(draftTransaction?.comment?.vendor).toEqual(selectedVendor);
        });
    });

    describe('Vendor field visibility', () => {
        const VENDOR_POLICY_ID = 'vendorPolicy';
        const VENDOR_CHAT_REPORT_ID = 'vendorWorkspaceChat';
        const P2P_CHAT_REPORT_ID = 'p2pChatReport';

        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${VENDOR_POLICY_ID}`, {
                    ...createRandomPolicy(10, CONST.POLICY.TYPE.CORPORATE, 'Vendor workspace'),
                    id: VENDOR_POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {
                                nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            },
                            data: {
                                vendors: [{id: 'v1', name: 'Acme Supplies', currency: 'USD', email: ''}],
                            },
                        },
                    },
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${VENDOR_CHAT_REPORT_ID}`, {
                    reportID: VENDOR_CHAT_REPORT_ID,
                    policyID: VENDOR_POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    isOwnPolicyExpenseChat: true,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${P2P_CHAT_REPORT_ID}`, {
                    reportID: P2P_CHAT_REPORT_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                });
            });
        });

        async function renderConfirmationForVendorVisibility(
            iouType: typeof CONST.IOU.TYPE.SUBMIT | typeof CONST.IOU.TYPE.INVOICE | typeof CONST.IOU.TYPE.CREATE,
            reportID: string,
            participants: Participant[],
            extraTransactionData: Partial<Transaction> = {},
        ) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    amount: 1000,
                    currency: 'USD',
                    created: '2025-08-29',
                    merchant: 'Coffee Shop',
                    reportID,
                    participants,
                    ...extraTransactionData,
                });
            });

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation--vendorVisibility',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType,
                                            transactionID: TRANSACTION_ID,
                                            reportID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();

            const showMoreButton = screen.queryByText(translateLocal('common.showMore'));
            if (showMoreButton) {
                fireEvent.press(showMoreButton);
                await waitForBatchedUpdatesWithAct();
            }
        }

        it('renders the Vendor field during manual workspace expense creation when the policy has the vendor feature', async () => {
            // Given a manual expense being created in a workspace chat whose policy has the vendor feature enabled
            await renderConfirmationForVendorVisibility(CONST.IOU.TYPE.SUBMIT, VENDOR_CHAT_REPORT_ID, [
                {reportID: VENDOR_CHAT_REPORT_ID, policyID: VENDOR_POLICY_ID, isPolicyExpenseChat: true, selected: true},
            ]);

            // Then the Vendor field is shown on the confirmation page
            expect(screen.getByText(translateLocal('common.vendor'))).toBeTruthy();
        });

        it('does not render the Vendor field for invoices', async () => {
            // Given an invoice being created with a workspace that has the vendor feature enabled
            await renderConfirmationForVendorVisibility(CONST.IOU.TYPE.INVOICE, VENDOR_CHAT_REPORT_ID, [
                {reportID: VENDOR_CHAT_REPORT_ID, policyID: VENDOR_POLICY_ID, isPolicyExpenseChat: true, iouType: CONST.IOU.TYPE.INVOICE, selected: true},
            ]);

            // Then the Vendor field is hidden because invoices do not use expense-level vendors
            expect(screen.queryByText(translateLocal('common.vendor'))).toBeNull();
        });

        it('does not render the Vendor field for non-workspace chats', async () => {
            // Given a manual expense being created in a non-workspace P2P chat
            await renderConfirmationForVendorVisibility(CONST.IOU.TYPE.SUBMIT, P2P_CHAT_REPORT_ID, [
                {accountID: PARTICIPANT_ACCOUNT_ID, reportID: P2P_CHAT_REPORT_ID, login: 'recipient@user.com', selected: true},
            ]);

            // Then the Vendor field is hidden because only workspace expenses have workspace vendors
            expect(screen.queryByText(translateLocal('common.vendor'))).toBeNull();
        });

        it('does not render the Vendor field for distance workspace creation', async () => {
            // Given a distance expense being created on a workspace with the vendor feature enabled
            await renderConfirmationForVendorVisibility(
                CONST.IOU.TYPE.SUBMIT,
                VENDOR_CHAT_REPORT_ID,
                [{reportID: VENDOR_CHAT_REPORT_ID, policyID: VENDOR_POLICY_ID, isPolicyExpenseChat: true, selected: true}],
                {
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    comment: {waypoints: createWaypoints('New York', 'Boston')},
                },
            );

            // Then the Vendor field is hidden because distance creation submits through useDistanceSubmission without vendor support
            expect(screen.queryByText(translateLocal('common.vendor'))).toBeNull();
        });
    });

    describe('Expense toggle choices', () => {
        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
                    id: POLICY_ID,
                    defaultBillable: false,
                    disabledFields: {defaultBillable: false},
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                    reportID: POLICY_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    isOwnPolicyExpenseChat: true,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    amount: 1000,
                    reportID: POLICY_CHAT_REPORT_ID,
                    participants: [{reportID: POLICY_CHAT_REPORT_ID, policyID: POLICY_ID, isPolicyExpenseChat: true, selected: true}],
                });
            });
        });

        it.each([true, false])('hides Billable on invoice confirmation when defaultBillable is %s', async (defaultBillable) => {
            // Given an invoice draft in a workspace with billable tracking enabled
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {defaultBillable});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    participants: [
                        {accountID: PARTICIPANT_ACCOUNT_ID, selected: true},
                        {policyID: POLICY_ID, isSender: true},
                    ],
                });
            });

            // When the invoice confirmation screen renders with the workspace defaults
            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <IOURequestStepConfirmationWithWritableReportOrNotFound
                                    route={{
                                        key: 'Money_Request_Step_Confirmation',
                                        name: 'Money_Request_Step_Confirmation',
                                        params: {
                                            action: CONST.IOU.ACTION.CREATE,
                                            iouType: CONST.IOU.TYPE.INVOICE,
                                            transactionID: TRANSACTION_ID,
                                            reportID: POLICY_CHAT_REPORT_ID,
                                        },
                                    }}
                                    navigation={mockNavigation}
                                />
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then invoice confirmation stays available without offering a Billable toggle
            expect(screen.getByRole('header', {name: 'Send invoice'})).toBeOnTheScreen();
            expect(screen.queryByRole('switch', {name: 'Billable', includeHiddenElements: true})).not.toBeOnTheScreen();
        });

        it.each([
            {label: 'Reimbursable', defaultValue: true},
            {label: 'Billable', defaultValue: false},
        ])('keeps the selected $label value after toggling and editing the draft', async ({label, defaultValue}) => {
            // Given a manual workspace expense with the policy defaults applied, as rendered in the manual tab
            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>
                                <ScreenWrapper testID="IOURequestStartPage">
                                    <IOURequestStepConfirmationContentWithWritableReportOrNotFound
                                        route={{
                                            key: 'Money_Request_Step_Confirmation',
                                            name: 'Money_Request_Step_Confirmation',
                                            params: {
                                                action: CONST.IOU.ACTION.CREATE,
                                                iouType: CONST.IOU.TYPE.SUBMIT,
                                                transactionID: TRANSACTION_ID,
                                                reportID: POLICY_CHAT_REPORT_ID,
                                            },
                                        }}
                                        navigation={mockNavigation}
                                        shouldHideHeader
                                    />
                                </ScreenWrapper>
                            </LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByRole('switch', {name: label, checked: defaultValue})).toBeOnTheScreen();

            // When the user chooses a value different from the policy default
            fireEvent.press(screen.getByRole('switch', {name: label}));
            await waitForBatchedUpdatesWithAct();

            // Then the choice survives the draft update instead of being reset by the policy defaults
            expect(screen.getByRole('switch', {name: label, checked: !defaultValue})).toBeOnTheScreen();

            // When another expense field changes without changing the transaction IDs
            fireEvent.changeText(screen.getByLabelText(translateLocal('common.merchant')), 'Updated merchant');
            await waitForBatchedUpdatesWithAct();

            // Then editing the draft also preserves the chosen value
            expect(screen.getByLabelText(translateLocal('common.merchant'))).toHaveDisplayValue('Updated merchant');
            expect(screen.getByRole('switch', {name: label, checked: !defaultValue})).toBeOnTheScreen();
        });
    });

    describe('Embedded on IOURequestStartPage', () => {
        // IOURequestStartPage renders its own ScreenWrapper and hands it the focus trap containers for the
        // header (which holds the Back button), the tab bar and the active tab. This stands in for that wrapper.
        //
        // These assert on which component owns the ScreenWrapper, which is a proxy for the fix rather than a test of
        // it: every ScreenWrapper mounts a FocusTrapForScreen, so no wrapper means no competing trap. The reported
        // Tab-order behaviour itself cannot be exercised here, because FocusTrapForScreen is a pass-through on the
        // native platform Jest resolves - a green run here is not coverage of the focus-trap regression.
        const PARENT_SCREEN_TEST_ID = 'IOURequestStartPage';
        const CONFIRMATION_SCREEN_TEST_ID = 'IOURequestStepConfirmation';

        beforeEach(async () => {
            await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        });

        /**
         * Renders the body the way the manual tab composes it (inside the start page's ScreenWrapper), or the
         * standalone RHP route, which brings its own.
         */
        async function renderConfirmation({isEmbedded, iouType = 'submit'}: {isEmbedded: boolean; iouType?: 'submit' | 'split' | 'pay'}) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    ...DEFAULT_SPLIT_TRANSACTION,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    amount: 1000,
                });
            });

            const Confirmation = isEmbedded ? IOURequestStepConfirmationContentWithWritableReportOrNotFound : IOURequestStepConfirmationWithWritableReportOrNotFound;
            const confirmation = (
                <Confirmation
                    route={{
                        key: 'Money_Request_Step_Confirmation--30aPPAdjWan56sE5OpcG',
                        name: 'Money_Request_Step_Confirmation',
                        params: {
                            action: 'create',
                            iouType,
                            transactionID: TRANSACTION_ID,
                            reportID: REPORT_ID,
                        },
                    }}
                    navigation={mockNavigation}
                    shouldHideHeader={isEmbedded}
                />
            );

            render(
                <OnyxListItemProvider>
                    <HTMLProviderWrapper>
                        <CurrentUserPersonalDetailsProvider>
                            <LocaleContextProvider>{isEmbedded ? <ScreenWrapper testID={PARENT_SCREEN_TEST_ID}>{confirmation}</ScreenWrapper> : confirmation}</LocaleContextProvider>
                        </CurrentUserPersonalDetailsProvider>
                    </HTMLProviderWrapper>
                </OnyxListItemProvider>,
            );

            await waitForBatchedUpdatesWithAct();
        }

        it('mounts no ScreenWrapper of its own when embedded, so the start page keeps sole ownership of the focus trap', async () => {
            // Given the body composed the way the manual tab composes it, inside the start page's ScreenWrapper
            await renderConfirmation({isEmbedded: true});

            // Then the confirmation content is on the screen
            expect(await screen.findByText(/^(Create|Split) /i)).toBeOnTheScreen();

            // And the only ScreenWrapper is the start page's, so no second FocusTrapForScreen is pushed onto the
            // shared trap stack to pause the trap holding the Back button and the tab bar
            expect(screen.getByTestId(PARENT_SCREEN_TEST_ID)).toBeOnTheScreen();
            expect(screen.queryByTestId(CONFIRMATION_SCREEN_TEST_ID)).not.toBeOnTheScreen();
        });

        it('mounts no ScreenWrapper of its own when embedded in the split expense flow either', async () => {
            // Given the same embedded composition for the split flow, which reuses the start page and this same body
            await renderConfirmation({isEmbedded: true, iouType: 'split'});

            // Then the split manual tab is covered by the same fix
            expect(await screen.findByText(/^(Create|Split) /i)).toBeOnTheScreen();
            expect(screen.getByTestId(PARENT_SCREEN_TEST_ID)).toBeOnTheScreen();
            expect(screen.queryByTestId(CONFIRMATION_SCREEN_TEST_ID)).not.toBeOnTheScreen();
        });

        it('keeps its own ScreenWrapper - and therefore its own focus trap - on the standalone route', async () => {
            // Given the standalone RHP route, with no parent owning its trap
            await renderConfirmation({isEmbedded: false});

            // Then it still wraps itself, so the standalone screen keeps trapping focus exactly as before
            expect(await screen.findByTestId(CONFIRMATION_SCREEN_TEST_ID)).toBeOnTheScreen();
        });

        /** Puts the draft in the state the inline amount field leaves it in: empty, or holding an amount the user typed */
        async function setDraftAmount(amount: number, isAmountSet: boolean) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {amount, isAmountSet});
            });
            await waitForBatchedUpdatesWithAct();
        }

        it('asks before discarding an amount the user typed when it opens the flow', async () => {
            // Given the confirmation embedded as the flow's first step, with its amount field still empty
            await renderConfirmation({isEmbedded: true});
            await setDraftAmount(0, false);
            expect(mockGetHasUnsavedChanges()).toBe(false);

            // When the user types an amount into the inline field
            await setDraftAmount(1000, true);

            // Then leaving would throw the amount away, so going back asks first
            expect(mockGetHasUnsavedChanges()).toBe(true);
        });

        it('does not ask before leaving the embedded form the user has not touched', async () => {
            // Given the confirmation embedded as the flow's first step, before the user entered an amount
            await renderConfirmation({isEmbedded: true});
            await setDraftAmount(0, false);

            // When the user goes back
            const hasUnsavedChanges = mockGetHasUnsavedChanges();

            // Then there is nothing to discard, so the flow closes without asking
            expect(hasUnsavedChanges).toBe(false);
        });

        it('does not ask on the standalone route, where going back keeps the draft for the step before', async () => {
            // Given the standalone confirmation, reached from an earlier step, with an amount the user typed
            await renderConfirmation({isEmbedded: false});
            await setDraftAmount(1000, true);

            // When the user goes back
            const hasUnsavedChanges = mockGetHasUnsavedChanges();

            // Then nothing is lost, so the confirmation doesn't ask
            expect(hasUnsavedChanges).toBe(false);
        });

        it('stops asking as soon as the user creates the expense', async () => {
            // Given the embedded form holding an amount the user typed, so leaving it would ask
            await renderConfirmation({isEmbedded: true});
            expect(mockSuppressDiscardPrompt).not.toHaveBeenCalled();

            // When the user creates the expense
            fireEvent.press(await screen.findByText(/^Create .*expense/i));

            // Then the prompt is off within the press itself, since the submit can close the form before it marks itself as submitting
            expect(mockSuppressDiscardPrompt).toHaveBeenCalledTimes(1);
            await waitFor(() => expect(TrackExpense.planRequestMoney).toHaveBeenCalled());
        });

        it('stops asking as soon as the user pays', async () => {
            // Given the embedded Pay form holding an amount the user typed. Its Pay button opens a menu of payment methods, so the test keeps the confirm action that menu runs.
            let confirm: ReturnType<typeof ConfirmAction.default> | undefined;
            const originalBuildConfirmAction = ConfirmAction.default;
            const buildConfirmActionSpy = jest.spyOn(ConfirmAction, 'default').mockImplementation((params) => {
                confirm = originalBuildConfirmAction(params);
                return confirm;
            });
            const submitWithDismissFirstSpy = jest.spyOn(SubmitWithDismissFirst, 'submitWithDismissFirst').mockImplementation(() => {});

            try {
                await renderConfirmation({isEmbedded: true, iouType: 'pay'});
                expect(mockSuppressDiscardPrompt).not.toHaveBeenCalled();

                // When the user pays elsewhere
                act(() => confirm?.({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}));

                // Then the prompt is off within the confirm itself, since the payment closes the form before it marks itself as submitting
                expect(mockSuppressDiscardPrompt).toHaveBeenCalledTimes(1);
                await waitFor(() => expect(submitWithDismissFirstSpy).toHaveBeenCalled());
            } finally {
                buildConfirmActionSpy.mockRestore();
                submitWithDismissFirstSpy.mockRestore();
            }
        });
    });
});
