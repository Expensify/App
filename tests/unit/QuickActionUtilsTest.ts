import * as PolicyUtils from '@libs/PolicyUtils';
import {getQuickActionIcon, getQuickActionTitle, isQuickActionAllowed} from '@libs/QuickActionUtils';
import * as ReportUtils from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/Report';
import type IconAsset from '@src/types/utils/IconAsset';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Mock the PolicyUtils module
jest.mock('@libs/PolicyUtils');

const mockedPolicyUtils = jest.mocked(PolicyUtils);

describe('QuickActionUtils', () => {
    describe('isQuickActionAllowed', () => {
        describe('Preferred policy restrictions', () => {
            const requestManualAction = {
                action: CONST.QUICK_ACTIONS.REQUEST_MANUAL,
                isFirstQuickAction: false,
            };
            const splitManualAction = {
                action: CONST.QUICK_ACTIONS.SPLIT_MANUAL,
                isFirstQuickAction: false,
            };
            const sendMoneyAction = {
                action: CONST.QUICK_ACTIONS.SEND_MONEY,
                isFirstQuickAction: false,
            };
            const RORY_EMAIL = 'rory@expensifail.com';
            const RORY_ACCOUNT_ID = 3;
            const RORY_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'admin'};
            const VIT_ACCOUNT_ID = 4;
            const VIT_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'member'};

            beforeAll(() => {
                Onyx.init({
                    keys: ONYXKEYS,
                    initialKeyStates: {
                        [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    },
                });

                return waitForBatchedUpdates();
            });

            beforeEach(() => {
                jest.clearAllMocks();
            });

            const DMReport: Report = {
                reportID: '1234',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [RORY_ACCOUNT_ID]: RORY_PARTICIPANT,
                    [VIT_ACCOUNT_ID]: VIT_PARTICIPANT,
                },
            };

            it('should restrict REQUEST action on DMs', () => {
                const withoutRestrictionsResult = isQuickActionAllowed(requestManualAction, DMReport, undefined, false, undefined, false);
                const withRestrictionsResult = isQuickActionAllowed(requestManualAction, DMReport, undefined, false, undefined, true);

                expect(withoutRestrictionsResult).toBe(true);
                expect(withRestrictionsResult).toBe(false);
            });

            it('should restrict SPLIT action on DMs', () => {
                const withoutRestrictionsResult = isQuickActionAllowed(splitManualAction, DMReport, undefined, false, undefined, false);
                const withRestrictionsResult = isQuickActionAllowed(splitManualAction, DMReport, undefined, false, undefined, true);

                expect(withoutRestrictionsResult).toBe(true);
                expect(withRestrictionsResult).toBe(false);
            });

            it('should restrict SEND_MONEY action on DMs', () => {
                const withoutRestrictionsResult = isQuickActionAllowed(sendMoneyAction, DMReport, undefined, false, undefined, false);
                const withRestrictionsResult = isQuickActionAllowed(sendMoneyAction, DMReport, undefined, false, undefined, true);

                expect(withoutRestrictionsResult).toBe(true);
                expect(withRestrictionsResult).toBe(false);
            });

            it('should restrict SPLIT action on Group chats', () => {
                const groupChatReport: Report = LHNTestUtils.getFakeReport([1, 2, 3, 4]);

                const withoutRestrictionsResult = isQuickActionAllowed(splitManualAction, groupChatReport, undefined, false, undefined, false);
                const withRestrictionsResult = isQuickActionAllowed(splitManualAction, groupChatReport, undefined, false, undefined, true);

                expect(withoutRestrictionsResult).toBe(true);
                expect(withRestrictionsResult).toBe(false);
            });

            it('should restrict SPLIT action on user-created policy rooms', () => {
                const policyRoomReport = {
                    ...LHNTestUtils.getFakeReport([1, 2]),
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
                };

                const withoutRestrictionsResult = isQuickActionAllowed(splitManualAction, policyRoomReport, undefined, false, undefined, false);
                const withRestrictionsResult = isQuickActionAllowed(splitManualAction, policyRoomReport, undefined, false, undefined, true);

                expect(withoutRestrictionsResult).toBe(true);
                expect(withRestrictionsResult).toBe(false);
            });
        });

        describe('Policy with per diem', () => {
            const perDiemAction = {
                action: CONST.QUICK_ACTIONS.PER_DIEM,
            };
            const ownerAccountID = 1;
            const report: Report = {
                reportID: '1',
                isOwnPolicyExpenseChat: true,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                ownerAccountID,
            };
            beforeAll(() => {
                Onyx.init({
                    keys: ONYXKEYS,
                    initialKeyStates: {
                        [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                    },
                });

                return waitForBatchedUpdates();
            });
            beforeEach(() => {
                jest.clearAllMocks();
            });
            it('should allow per diem action when policy has per diem rates', () => {
                jest.spyOn(ReportUtils, 'canCreateRequest').mockReturnValue(true);
                const perDiemCustomUnit = {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    customUnitID: 'ABCDEF',
                    enabled: true,
                    rates: {
                        London: {
                            customUnitRateID: 'London',
                            name: 'London',
                        },
                    },
                };
                mockedPolicyUtils.getPerDiemCustomUnit.mockReturnValue(perDiemCustomUnit);
                const policy = createMock<Policy>({
                    id: '1',
                    arePerDiemRatesEnabled: true,
                    customUnits: {
                        ABCDEF: perDiemCustomUnit,
                    },
                });
                mockedPolicyUtils.isControlPolicy.mockReturnValue(true);
                mockedPolicyUtils.isPerDiemEnabled.mockReturnValue(true);

                expect(isQuickActionAllowed(perDiemAction, report, policy, false, undefined, false)).toBe(true);
            });
            it("should not allow per diem action when policy doesn't have per diem rates", () => {
                mockedPolicyUtils.getPerDiemCustomUnit.mockReturnValue(undefined);
                const policy = createMock<Policy>({
                    id: '1',
                    arePerDiemRatesEnabled: true,
                });
                expect(isQuickActionAllowed(perDiemAction, report, policy, false, undefined, false)).toBe(false);
            });
            it("should not allow per diem action when policy doesn't have per diem enabled", () => {
                mockedPolicyUtils.isControlPolicy.mockReturnValue(true);
                mockedPolicyUtils.isPerDiemEnabled.mockReturnValue(false);
                const policy = createMock<Policy>({
                    id: '1',
                    arePerDiemRatesEnabled: false,
                });
                expect(isQuickActionAllowed(perDiemAction, report, policy, false, undefined, false)).toBe(false);
            });
            it('should not allow per diem action when policy is not a control workspace', () => {
                const perDiemCustomUnit = {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    customUnitID: 'ABCDEF',
                    enabled: true,
                    rates: {
                        London: {
                            customUnitRateID: 'London',
                            name: 'London',
                        },
                    },
                };
                mockedPolicyUtils.isControlPolicy.mockReturnValue(false);
                mockedPolicyUtils.getPerDiemCustomUnit.mockReturnValue(perDiemCustomUnit);
                const policy = createMock<Policy>({
                    id: '1',
                    arePerDiemRatesEnabled: true,
                    customUnits: {
                        ABCDEF: perDiemCustomUnit,
                    },
                });

                expect(isQuickActionAllowed(perDiemAction, report, policy, false, undefined, false)).toBe(false);
            });
        });

        describe('Policy with time tracking', () => {
            it('should allow requestTime action when policy has time tracking enabled', () => {
                mockedPolicyUtils.isTimeTrackingEnabled.mockReturnValue(true);
                jest.spyOn(ReportUtils, 'canCreateRequest').mockReturnValue(true);
                expect(
                    isQuickActionAllowed(
                        {action: CONST.QUICK_ACTIONS.REQUEST_TIME},
                        {
                            reportID: '1',
                            isOwnPolicyExpenseChat: true,
                            type: CONST.REPORT.TYPE.EXPENSE,
                            policyID: '1',
                            ownerAccountID: 1,
                        },
                        createMock<Policy>({
                            id: '1',
                            units: {time: {enabled: true, rate: 1}},
                        }),
                        false,
                        undefined,
                        false,
                    ),
                ).toBe(true);
            });

            it('should not allow requestTime action when policy has time tracking disabled', () => {
                mockedPolicyUtils.isTimeTrackingEnabled.mockReturnValue(false);
                expect(
                    isQuickActionAllowed(
                        {action: CONST.QUICK_ACTIONS.REQUEST_TIME},
                        {
                            reportID: '1',
                            isOwnPolicyExpenseChat: true,
                            type: CONST.REPORT.TYPE.EXPENSE,
                            policyID: '1',
                            ownerAccountID: 1,
                        },
                        createMock<Policy>({
                            id: '1',
                        }),
                        false,
                        undefined,
                        false,
                    ),
                ).toBe(false);
            });
        });

        describe('Create bill quick action', () => {
            it('allows createBill without a report when the user can create bills and hides it otherwise', () => {
                // Given a Create bill quick action with no associated chat report
                const createBillAction = {action: CONST.QUICK_ACTIONS.CREATE_BILL};

                // When checking if the quick action is allowed with and without bill creation eligibility
                const allowed = isQuickActionAllowed(createBillAction, undefined, undefined, undefined, undefined, false, true);
                const disallowed = isQuickActionAllowed(createBillAction, undefined, undefined, undefined, undefined, false, false);

                // Then it is allowed only for users who can create bills
                expect(allowed).toBe(true);
                expect(disallowed).toBe(false);
            });
        });
    });

    describe('getQuickActionIcon and getQuickActionTitle', () => {
        it('returns the InvoiceGeneric icon and billPay.createBill title for createBill', () => {
            // Given the icon map passed by QuickActionMenuItem
            const defaultIcon: IconAsset = () => null;
            const invoiceGenericIcon: IconAsset = () => null;
            const icons = {
                CalendarSolid: defaultIcon,
                Car: defaultIcon,
                Task: defaultIcon,
                Coins: defaultIcon,
                Receipt: defaultIcon,
                Cash: defaultIcon,
                Transfer: defaultIcon,
                ReceiptScan: defaultIcon,
                MoneyCircle: defaultIcon,
                Clock: defaultIcon,
                InvoiceGeneric: invoiceGenericIcon,
            };

            // When resolving the icon and title for the Create bill quick action
            const icon = getQuickActionIcon(icons, CONST.QUICK_ACTIONS.CREATE_BILL);
            const title = getQuickActionTitle(CONST.QUICK_ACTIONS.CREATE_BILL);

            // Then they match the Create bill menu item
            expect(icon).toBe(invoiceGenericIcon);
            expect(title).toBe('billPay.createBill');
        });
    });
});
