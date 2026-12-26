import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {
    buildNextStepMessage,
    buildOptimisticNextStepForPreventSelfApprovalsEnabled,
    getReportNextStep,
    buildOptimisticNextStep,
    shouldShowDynamicExternalWorkflowApproveErrorNextStep,
} from '@libs/NextStepUtils';
import {buildOptimisticEmptyReport, buildOptimisticExpenseReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {ReportNextStepMessageParams} from '@src/languages/TranslationTypes';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy, Report, ReportAction, Transaction, TransactionViolations} from '@src/types/onyx';
import type {ReportNextStep} from '@src/types/onyx/Report';
import {toCollectionDataSet} from '@src/types/utils/CollectionDataSet';

import {execFileSync} from 'child_process';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {formatPhoneNumber, getCurrencyDecimalsLocal, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

Onyx.init({keys: ONYXKEYS});

describe('libs/NextStepUtils', () => {
    describe('buildNextStep', () => {
        const currentUserEmail = 'current-user@expensify.com';
        const currentUserAccountID = 37;
        const strangeEmail = 'stranger@expensify.com';
        const strangeAccountID = 50;
        const ownerEmail = 'owner@expensify.com';
        const ownerAccountID = 99;
        const personalDetailsByLogins: PersonalDetailsByLogin = {
            [strangeEmail]: {accountID: strangeAccountID, login: strangeEmail},
            [currentUserEmail]: {accountID: currentUserAccountID, login: currentUserEmail},
            [ownerEmail]: {accountID: ownerAccountID, login: ownerEmail},
        };
        const policyID = '1';
        const policy: Policy = {
            // Important props
            id: policyID,
            owner: ownerEmail,
            harvesting: {
                enabled: false,
            },
            // Required props
            name: 'Policy',
            role: 'admin',
            type: 'team',
            outputCurrency: CONST.CURRENCY.USD,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        };
        const report = buildOptimisticExpenseReport({
            personalDetailsByLogins: {},
            rules: undefined,
            chatReportID: 'fake-chat-report-id-1',
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            policyID,
            payeeAccountID: 1,
            total: -500,
            currency: CONST.CURRENCY.USD,
            isASAPSubmitBetaEnabled: true,
        }) as Report;

        beforeAll(() => {
            const policyCollectionDataSet = toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [policy], (item) => item.id);

            Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: currentUserEmail, accountID: currentUserAccountID},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [strangeAccountID]: {
                        accountID: strangeAccountID,
                        login: strangeEmail,
                        avatar: '',
                    },
                    [currentUserAccountID]: {
                        accountID: currentUserAccountID,
                        login: currentUserEmail,
                        avatar: '',
                    },
                    [ownerAccountID]: {
                        accountID: ownerAccountID,
                        login: ownerEmail,
                        avatar: '',
                    },
                },
                ...policyCollectionDataSet,
            }).then(waitForBatchedUpdates);
        });

        beforeEach(() => {
            report.ownerAccountID = currentUserAccountID;
            report.managerID = currentUserAccountID;
            report.transactionCount = 1;
            Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy).then(waitForBatchedUpdates);
        });

        describe('it generates and optimistic nextStep once a report has been created', () => {
            test('Correct next steps message', () => {
                const emptyReport = buildOptimisticEmptyReport({
                    reportID: 'fake-empty-report-id-2',
                    accountID: currentUserAccountID,
                    login: currentUserEmail,
                    parentReport: {reportID: 'fake-parent-report-id-3'},
                    parentReportActionID: 'fake-parent-report-action-id-4',
                    policy,
                    timeOfCreation: '2025-03-31 13:23:11',
                    isASAPSubmitBetaEnabled: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    personalDetailsByLogins,
                });

                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: currentUserAccountID,
                };
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report: emptyReport,
                    policy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                expect(result).toMatchObject(expectedResult);
            });
        });

        describe('it generates an optimistic nextStep once a report has been opened', () => {
            test('Fix violations', () => {
                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: currentUserAccountID,
                };
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report,
                    policy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: true,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                    shouldFixViolations: true,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                expect(result).toMatchObject(expectedResult);
            });

            test('self review', () => {
                // Waiting for userSubmitter to submit expense(s).
                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: currentUserAccountID,
                };
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report,
                    policy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                expect(result).toMatchObject(expectedResult);
            });

            describe('scheduled submit enabled', () => {
                // Format: Waiting for userSubmitter's expense(s) to automatically submit on scheduledSubmitSettings

                test('daily', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit later today
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.TODAY,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });
                    expect(result).toMatchObject(expectedResult);
                });

                test('weekly', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit on Sunday
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });

                test('twice a month', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit on the 1st and 16th of each month
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });

                describe('monthly on the 2nd', () => {
                    const buildMonthlyOnThe2ndNextStep = () =>
                        buildOptimisticNextStep({
                            rules: undefined,
                            personalDetailsByLogins,
                            report,
                            policy: {
                                ...policy,
                                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY,
                                autoReportingOffset: 2,
                                harvesting: {
                                    enabled: true,
                                },
                            },
                            currentUserAccountIDParam: currentUserAccountID,
                            currentUserEmailParam: currentUserEmail,
                            hasViolations: false,
                            isASAPSubmitBetaEnabled: false,
                            predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                            shouldFixViolations: false,
                            isUnapprove: false,
                            isReopen: false,
                            isTrackIntentUser: false,
                        });

                    const expectedResultWithEtaDate = (dateTime: string): ReportNextStep => ({
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            dateTime,
                        },
                    });

                    afterEach(() => {
                        jest.useRealTimers();
                    });

                    test('is the 2nd of this month when the 2nd is still ahead', () => {
                        jest.useFakeTimers();
                        jest.setSystemTime(new Date('2026-01-01T12:00:00Z'));

                        expect(buildMonthlyOnThe2ndNextStep()).toMatchObject(expectedResultWithEtaDate('2026-01-02'));
                    });

                    test('is today when today is the 2nd', () => {
                        jest.useFakeTimers();
                        jest.setSystemTime(new Date('2026-01-02T12:00:00Z'));

                        expect(buildMonthlyOnThe2ndNextStep()).toMatchObject(expectedResultWithEtaDate('2026-01-02'));
                    });

                    test('is the 2nd of next month once the 2nd has passed', () => {
                        jest.useFakeTimers();
                        jest.setSystemTime(new Date('2026-01-15T12:00:00Z'));

                        expect(buildMonthlyOnThe2ndNextStep()).toMatchObject(expectedResultWithEtaDate('2026-02-02'));
                    });
                });

                test('monthly on the last day', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit on lastDayOfMonth of each month
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY,
                            autoReportingOffset: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });
                    expect(result).toMatchObject(expectedResult);
                });

                test('monthly on the last business day', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit on lastBusinessDayOfMonth of each month
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY,
                            autoReportingOffset: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });

                test('trip', () => {
                    // Waiting for userSubmitter's expense(s) to automatically submit at the end of their trip
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                        eta: {
                            etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP,
                        },
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                            harvesting: {
                                enabled: true,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });

                test('manual', () => {
                    // Waiting for userSubmitter to submit expense(s).
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {
                            ...policy,
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                            harvesting: {
                                enabled: false,
                            },
                        },
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });
        });

        describe('it generates an optimistic nextStep once a report has been submitted', () => {
            test('self review', () => {
                // Waiting for an admin to pay expense(s)
                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: ownerAccountID,
                };
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report,
                    policy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                expect(result).toMatchObject(expectedResult);
            });

            test('self review with bank account setup', () => {
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    achAccount: {
                        accountNumber: '123456789',
                    },
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: ownerAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);

                    // restore to previous state
                    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                        achAccount: null,
                    });
                });
            });

            test('another reviewer', () => {
                report.managerID = strangeAccountID;
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    employeeList: {
                        [currentUserEmail]: {
                            submitsTo: strangeEmail,
                        },
                    },
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: strangeAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            test('another owner', () => {
                report.ownerAccountID = strangeAccountID;
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    employeeList: {
                        [strangeEmail]: {
                            submitsTo: currentUserEmail,
                        },
                    },
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: currentUserAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        shouldFixViolations: false,
                        isUnapprove: true,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });
            test('submit and close approval mode', () => {
                report.ownerAccountID = strangeAccountID;
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                        icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.CLOSED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            test('approval mode enabled', () => {
                report.managerID = strangeAccountID;
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: ownerAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            test('advanced approval mode enabled', () => {
                report.managerID = strangeAccountID;
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: strangeAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });
                    expect(result).toMatchObject(expectedResult);
                });
            });
        });

        describe('it generates an optimistic nextStep once a report has been approved', () => {
            test('disabled reimbursements', () => {
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                        icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy: {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO},
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            test.each([
                ['the current spelling', CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL],
                ['the deprecated spelling', CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL],
            ])('manual reimbursements using %s', (_, reimbursementChoice) => {
                // Given a workspace that reimburses outside Expensify (Indirect)
                const manualPolicy = {...policy, reimbursementChoice};

                // When the report is approved
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report,
                    policy: manualPolicy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                // Then no further action is required, matching the next step the server returns for these workspaces
                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                    icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                };
                expect(result).toMatchObject(expectedResult);
            });

            test('a bill on a policy with manual reimbursements still waits for the payer', () => {
                // Given a bill on a policy that reimburses expense reports outside Expensify (Indirect)
                const manualPolicy = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL};
                const bill = {...report, type: CONST.REPORT.TYPE.BILL};

                // When the bill is approved
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report: bill,
                    policy: manualPolicy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                // Then the bill waits for the payer, as the server says, because manual reimbursement only skips expense reports
                expect(result).toMatchObject({messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, icon: CONST.NEXT_STEP.ICONS.HOURGLASS});
            });

            test('a submitted bill on a policy with approvals disabled waits for the policy payer', () => {
                // Given a submitted bill on a policy with approvals disabled and a payer different from the policy owner
                const optionalPolicy: Policy = {
                    ...policy,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    ownerAccountID,
                    achAccount: createMock<NonNullable<Policy['achAccount']>>({
                        reimburser: strangeEmail,
                    }),
                };
                const bill: Report = {
                    ...report,
                    type: CONST.REPORT.TYPE.BILL,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                };

                // When the optimistic next step is built for the submitted bill
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report: bill,
                    policy: optionalPolicy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                // Then the bill waits for the configured payer instead of the policy owner
                expect(result).toMatchObject({
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: strangeAccountID,
                });
            });

            test('non-payer still waits for an admin to pay', () => {
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    role: 'user',
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: ownerAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            test('payer', () => {
                // mock the report as approved
                const originalState = {stateNum: report.stateNum, statusNum: report.statusNum};
                report.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
                report.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;
                const expectedResult: ReportNextStep = {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: ownerAccountID,
                };
                const result = buildOptimisticNextStep({
                    rules: undefined,
                    personalDetailsByLogins,
                    report,
                    policy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: false,
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                    shouldFixViolations: false,
                    isUnapprove: false,
                    isReopen: false,
                    isTrackIntentUser: false,
                });

                expect(result).toMatchObject(expectedResult);

                // restore
                report.stateNum = originalState.stateNum;
                report.statusNum = originalState.statusNum;
            });

            test('payer with bank account setup', () => {
                return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                    achAccount: {
                        accountNumber: '123456789',
                    },
                }).then(() => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        actorAccountID: ownerAccountID,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });

            describe('it generates an optimistic nextStep once a report has been paid', () => {
                test('paid with wallet / outside of Expensify', () => {
                    const expectedResult: ReportNextStep = {
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                        icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                    };
                    const result = buildOptimisticNextStep({
                        rules: undefined,
                        personalDetailsByLogins,
                        report,
                        policy,
                        currentUserAccountIDParam: currentUserAccountID,
                        currentUserEmailParam: currentUserEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        predictedNextStatus: CONST.REPORT.STATUS_NUM.REIMBURSED,
                        shouldFixViolations: false,
                        isUnapprove: false,
                        isReopen: false,
                        isTrackIntentUser: false,
                    });

                    expect(result).toMatchObject(expectedResult);
                });
            });
        });
    });

    describe('shouldShowDynamicExternalWorkflowApproveErrorNextStep', () => {
        const createDEWApproveFailedAction = (automaticAction?: boolean): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> => ({
            actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
            reportActionID: '1',
            created: '2026-01-01 00:00:00.000',
            message: [],
            originalMessage: {
                message: 'DEW blocked approval',
                automaticAction,
            },
        });

        it('returns true for manual approve failures when the current user is the approver', () => {
            // Given a manual DEW approve failure surfaced as the HAS_DEW_APPROVE_FAILED reason, which is already approver-gated
            // When the next step is evaluated
            // Then the "fix the issues" next step is shown
            expect(shouldShowDynamicExternalWorkflowApproveErrorNextStep(createDEWApproveFailedAction(false), true)).toBe(true);
        });

        it('returns true when automaticAction is absent (treated as manual failure)', () => {
            // Given a DEW approve failure with no automaticAction flag
            // When the next step is evaluated
            // Then it is treated as a manual failure and the next step is shown
            expect(shouldShowDynamicExternalWorkflowApproveErrorNextStep(createDEWApproveFailedAction(), true)).toBe(true);
        });

        it('returns false for auto-approve failures so the normal workflow next step is kept', () => {
            // Given an auto-approval block, which the approver resolves by approving manually rather than by fixing issues
            // When the next step is evaluated
            // Then the normal workflow next step is kept
            expect(shouldShowDynamicExternalWorkflowApproveErrorNextStep(createDEWApproveFailedAction(true), true)).toBe(false);
        });

        // The "current user is not the approver" case is covered in ReportUtilsTest instead: the approver gate now lives in
        // getReasonAndReportActionThatRequiresAttention, so a non-approver never gets HAS_DEW_APPROVE_FAILED in the first place.
        it('returns false when there is no active DEW approve failure', () => {
            // Given no active DEW approve failure on the report
            // When the next step is evaluated
            // Then the next step is not shown
            expect(shouldShowDynamicExternalWorkflowApproveErrorNextStep(createDEWApproveFailedAction(false), false)).toBe(false);
        });
    });

    describe('getReportNextStep', () => {
        const currentUserEmail = 'current-user@expensify.com';
        const currentUserAccountID = 37;
        const currentUserPersonalDetails: PersonalDetails = {accountID: currentUserAccountID, login: currentUserEmail};
        const policyID = 'policy-1';

        beforeAll(() => {
            Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: currentUserEmail, accountID: currentUserAccountID},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [currentUserAccountID]: {
                        accountID: currentUserAccountID,
                        login: currentUserEmail,
                        avatar: '',
                    },
                },
            }).then(waitForBatchedUpdates);
        });

        it('returns the next step of an invoice only while a payment waits for the sender bank account', () => {
            // Given an invoice that waits for the sender to add a bank account
            const waitingNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
            };
            const invoice = {
                reportID: 'invoice-1',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                nextStep: waitingNextStep,
            } as Report;
            const getNextStep = (report: Report) =>
                getReportNextStep({
                    currentUserLogin: currentUserEmail,
                    currentUserEmail,
                    currentUserAccountID,
                    report,
                    reportOwnerPersonalDetails: currentUserPersonalDetails,
                    reportMetadata: undefined,
                    reportActions: [],
                    transactions: {},
                    violations: {},
                    policy: undefined,
                    rules: undefined,
                    areStrictPolicyRulesEnabled: false,
                    isReportArchived: false,
                    theme: undefined,
                    isOffline: false,
                });

            // When the next step is read, then the invoice shows it, because the sender must act before they can be paid
            expect(getNextStep(invoice)).toBe(waitingNextStep);

            // And an invoice with any other next step shows none
            expect(getNextStep({...invoice, nextStep: {...waitingNextStep, messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY}})).toBeUndefined();
        });

        it('returns the current next step when no special conditions are met', () => {
            const currentNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-1',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                nextStep: currentNextStep,
            } as Report;

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy: undefined,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });
            expect(result).toBe(currentNextStep);
        });

        it('returns the change workspace next step when the policy is archived', () => {
            const currentNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-archived',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                nextStep: currentNextStep,
            } as Report;

            const policy = createMock<Policy>({
                id: policyID,
                archivedDate: '2026-01-01 00:00:00',
            });

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE,
                icon: CONST.NEXT_STEP.ICONS.BOX,
            });
        });

        it('returns the no further action next step for an open, empty report when the owner cannot create expenses on the workspace', () => {
            // Given an open, empty report whose owner cannot create expenses on the workspace
            // When the report next step is resolved
            // Then it says no further action, because the owner can never add the expenses it waits for
            const currentNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-approve-only',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: 0,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                transactionCount: 0,
                nextStep: currentNextStep,
            };

            const policy = createMock<Policy>({
                id: policyID,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
            });

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
            });
        });

        it('returns the approve-only submit blocked next step when the owner cannot submit their own report', () => {
            const currentNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-approve-only',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                nextStep: currentNextStep,
            };

            const policy = createMock<Policy>({
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
            });

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED,
                icon: CONST.NEXT_STEP.ICONS.BOX,
            });
        });

        it('returns the current next step when the approve-only member is not the report owner', () => {
            const ownerLogin = 'owner@expensify.com';
            const currentNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: 99,
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-approve-only-other-owner',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: 99,
                managerID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                nextStep: currentNextStep,
            };

            const policy = createMock<Policy>({
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
            });

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: {accountID: 99, login: ownerLogin},
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toBe(currentNextStep);
        });

        it('returns an optimistic fix issue next step when all transactions have submission-blocking violations', () => {
            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-2',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;

            const transaction = createMock<Transaction>({
                transactionID: 'txn-1',
                reportID: report.reportID,
                amount: -500,
                currency: CONST.CURRENCY.USD,
            });

            const transactionViolations: Record<string, TransactionViolations> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                    {
                        name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
            };

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {[transaction.transactionID]: transaction},
                violations: transactionViolations,
                policy: undefined,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toEqual({
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES,
                actorAccountID: report.ownerAccountID,
            });
        });

        it('returns an optimistic prevent self-approval next step when preventSelfApproval is enabled and submitter would submit to themselves', async () => {
            const policy: Policy = {
                id: policyID,
                name: 'Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: currentUserEmail,
                outputCurrency: CONST.CURRENCY.USD,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: currentUserEmail,
                preventSelfApproval: true,
                employeeList: {
                    [currentUserEmail]: {
                        email: currentUserEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: currentUserEmail,
                    },
                },
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-3',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {},
                violations: {},
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });
            expect(result).toEqual(buildOptimisticNextStepForPreventSelfApprovalsEnabled());
        });

        it('prioritizes the fix issue next step over the prevent self-approval next step when both conditions are true', async () => {
            const policy: Policy = {
                id: policyID,
                name: 'Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: currentUserEmail,
                outputCurrency: CONST.CURRENCY.USD,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: currentUserEmail,
                preventSelfApproval: true,
                employeeList: {
                    [currentUserEmail]: {
                        email: currentUserEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: currentUserEmail,
                    },
                },
            };

            const report: Report = {
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-4',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: 1,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;

            const transaction = createMock<Transaction>({
                transactionID: 'txn-2',
                reportID: report.reportID,
                amount: -500,
                currency: CONST.CURRENCY.USD,
            });

            const transactionViolations: Record<string, TransactionViolations> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                    {
                        name: CONST.VIOLATIONS.NO_ROUTE,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            const result = getReportNextStep({
                currentUserLogin: currentUserEmail,
                currentUserEmail,
                currentUserAccountID,
                report,
                reportOwnerPersonalDetails: currentUserPersonalDetails,
                reportMetadata: undefined,
                reportActions: [],
                transactions: {[transaction.transactionID]: transaction},
                violations: transactionViolations,
                policy,
                rules: undefined,
                areStrictPolicyRulesEnabled: false,
                isReportArchived: false,
                theme: undefined,
                isOffline: false,
            });

            expect(result).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: report.ownerAccountID,
            });
        });
    });

    describe('buildNextStepMessage', () => {
        describe.each([
            {reportType: CONST.REPORT.TYPE.BILL, approveTarget: 'approve the bill', payTarget: 'pay this bill'},
            {reportType: CONST.REPORT.TYPE.EXPENSE, approveTarget: 'approve expenses', payTarget: 'pay expenses'},
            {reportType: undefined, approveTarget: 'approve expenses', payTarget: 'pay expenses'},
        ])('approve and pay wording for report type $reportType', ({reportType, approveTarget, payTarget}) => {
            it.each([
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE, actorAccountID: 780072, expectedActor: '<strong>you</strong>'},
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE, actorAccountID: 780073, expectedActor: '<strong>Approver</strong>'},
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE, actorAccountID: -1, expectedActor: 'an admin'},
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, actorAccountID: 780072, expectedActor: '<strong>you</strong>'},
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, actorAccountID: 780073, expectedActor: '<strong>Approver</strong>'},
                {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, actorAccountID: -1, expectedActor: 'an admin'},
            ])('names the target of $messageKey for actor $actorAccountID', async ({messageKey, actorAccountID, expectedActor}) => {
                // Given bills and expense reports share the same approve and pay next steps from Auth.
                const otherActorAccountID = 780073;
                await IntlStore.load(CONST.LOCALES.EN);
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[otherActorAccountID]: {accountID: otherActorAccountID, displayName: 'Approver'}});
                await waitForBatchedUpdates();
                const nextStep: ReportNextStep = {
                    messageKey,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID,
                };

                // When the header renders that next step for this report type.
                const message = buildNextStepMessage(nextStep, translateLocal, undefined, 780072, formatPhoneNumber, reportType);

                // Then the message names the bill only for bills and keeps the actor's identity.
                const target = messageKey === CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE ? approveTarget : payTarget;
                expect(message).toBe(`<next-step>Waiting for ${expectedActor} to ${target}.</next-step>`);
            });
        });

        it('resolves the actor name through the provided translate function', async () => {
            const hiddenActorAccountID = 780070;
            // The actor has no displayName/login, so its name resolves to the hidden label provided by translate.
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[hiddenActorAccountID]: {accountID: hiddenActorAccountID, login: '', displayName: ''}});
            await waitForBatchedUpdates();
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: hiddenActorAccountID,
            };
            // The provided translate resolves the hidden actor label and renders the message body around the actor name.
            const translateWithHiddenMarker: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'common.hidden') {
                    return 'HiddenMarker';
                }
                if (path === 'nextStep.message.waitingToSubmit') {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    const params = parameters.at(0) as ReportNextStepMessageParams;
                    return `Waiting for ${String(params.actor)} to submit expenses.`;
                }
                return translateLocal(path, ...parameters);
            };

            // A currentUserAccountID different from the actor renders the actor as an OTHER_USER, so its name appears in the message.
            const message = buildNextStepMessage(nextStep, translateWithHiddenMarker, undefined, 999999, formatPhoneNumber);
            expect(message).toBe('<next-step>Waiting for HiddenMarker to submit expenses.</next-step>');
        });

        it.each([
            {requiredDepositCurrency: CONST.CURRENCY.USD, expectedAccount: 'USD bank account'},
            {requiredDepositCurrency: '<strong>USD</strong>', expectedAccount: '&lt;strong&gt;USD&lt;/strong&gt; bank account'},
            {requiredDepositCurrency: undefined, expectedAccount: 'bank account'},
        ])('renders the required deposit currency when it is available', ({requiredDepositCurrency, expectedAccount}) => {
            const currentUserAccountID = 780071;
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: currentUserAccountID,
                requiredDepositCurrency,
            };
            const translateWithDepositCurrency: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'nextStep.message.waitingForSubmitterAccount') {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    const params = parameters.at(0) as ReportNextStepMessageParams;
                    const currency = params.requiredDepositCurrency;
                    const account = typeof currency === 'string' ? `${currency} bank account` : 'bank account';
                    return `Waiting for <strong>you</strong> to add a ${account}.`;
                }
                return translateLocal(path, ...parameters);
            };

            const message = buildNextStepMessage(nextStep, translateWithDepositCurrency, undefined, currentUserAccountID, formatPhoneNumber);
            expect(message).toBe(`<next-step>Waiting for <strong>you</strong> to add a ${expectedAccount}.</next-step>`);
        });

        it('uses the provided phone number formatter when resolving an SMS actor login', async () => {
            const phoneActorAccountID = 780071;
            const phoneActorLogin = '18332403628@expensify.sms';
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[phoneActorAccountID]: {accountID: phoneActorAccountID, login: phoneActorLogin}});
            await waitForBatchedUpdates();
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: phoneActorAccountID,
            };
            const translateWithActorName: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'nextStep.message.waitingToSubmit') {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    const params = parameters.at(0) as ReportNextStepMessageParams;
                    return `Waiting for ${String(params.actor)} to submit expenses.`;
                }
                return translateLocal(path, ...parameters);
            };
            const formatPhoneNumberMock = jest.fn((phoneNumber: string) => `formatted:${phoneNumber}`);

            const message = buildNextStepMessage(nextStep, translateWithActorName, undefined, 999999, formatPhoneNumberMock);

            expect(formatPhoneNumberMock).toHaveBeenCalledWith(phoneActorLogin);
            expect(message).toBe(`<next-step>Waiting for formatted:${phoneActorLogin} to submit expenses.</next-step>`);
        });

        it.each([
            {
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL,
                expectedAutoExportMessage: 'This report will be exported after final approval.',
            },
            {
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                expectedAutoExportMessage: 'Reimbursable expenses will be exported when this report is paid.',
            },
        ])('appends the $autoExportMessageKey timing after the next step message', ({autoExportMessageKey, expectedAutoExportMessage}) => {
            // Given a next step from a workspace that auto-exports
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                autoExport: {messageKey: autoExportMessageKey},
            };

            // When the message is built
            const message = buildNextStepMessage(nextStep, translateLocal, undefined, 999999, formatPhoneNumber);

            // Then the export timing follows the main message
            expect(message).toBe(`<next-step>No further action required! ${expectedAutoExportMessage}</next-step>`);
        });

        it.each([undefined, null])('leaves the message unchanged when the auto-export timing is %s', (autoExport) => {
            // Given a next step without an export timing, which the backend sends as null to clear an earlier one
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
                autoExport,
            };

            // When the message is built
            const message = buildNextStepMessage(nextStep, translateLocal, undefined, 999999, formatPhoneNumber);

            // Then nothing is appended to it
            expect(message).toBe('<next-step>No further action required!</next-step>');
        });

        it('says a payment is on hold without a delivery date', () => {
            // Given a paid report whose payment Wise is reviewing, with a delivery date still in its next step
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                eta: {dateTime: '2026-08-15'},
            };

            // When the message is built
            const message = buildNextStepMessage(nextStep, translateLocal, undefined, 999999, formatPhoneNumber);

            // Then it says the payment is on hold and leaves the date out
            expect(message).toBe('<next-step>Payment on hold, look for another update.</next-step>');
        });

        it('renders a monthly automatic-submit eta using the day-of-month it encodes, not one shifted by UTC parsing', () => {
            // A date-only `eta.dateTime` must render as the same day it encodes regardless of the browser timezone.
            // Native `new Date('2026-08-15')` parses as UTC midnight and shows the 14th in UTC-negative timezones;
            // `parseISO` keeps it at local midnight so the ordinal day matches the workspace setting.
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: 999999,
                eta: {dateTime: '2026-08-15'},
            };
            // Echo the rendered eta (parameter index 2) so we can assert the ordinal day the user actually sees.
            const translateEta: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'nextStep.message.waitingForAutomaticSubmit') {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    const params = parameters.at(0) as ReportNextStepMessageParams;
                    return params.eta ?? '';
                }
                return translateLocal(path, ...parameters);
            };

            const message = buildNextStepMessage(nextStep, translateEta, undefined, 999999, formatPhoneNumber);
            expect(message).toBe('<next-step>15th</next-step>');
        });

        it.each([
            {
                name: 'weekly on a custom day',
                eta: {etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY, autoReportingOffset: 3},
                expectedETA: 'on Wednesday',
            },
            {
                name: 'weekly on the default day',
                eta: {etaKey: CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY, autoReportingOffset: 7},
                expectedETA: 'on Sunday',
            },
            {
                name: 'twice a month on custom days',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: 10,
                    autoReportingOffsetSecondSemiMonthly: 20,
                },
                expectedETA: 'on the 10th and 20th of each month',
            },
            {
                name: 'twice a month on a custom day and the last day',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: 10,
                    autoReportingOffsetSecondSemiMonthly: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
                },
                expectedETA: 'on the 10th and the last day of each month',
            },
            {
                name: 'twice a month on the default days',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: 15,
                    autoReportingOffsetSecondSemiMonthly: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
                },
                expectedETA: 'on the 15th and the last day of each month',
            },
            {
                name: 'twice a month with omitted offsets',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                },
                expectedETA: 'on the 15th and the last day of each month',
            },
            {
                name: 'twice a month with reversed default days',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
                    autoReportingOffsetSecondSemiMonthly: 15,
                },
                expectedETA: 'on the 15th and the last day of each month',
            },
            {
                name: 'twice a month with reversed custom days',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: 20,
                    autoReportingOffsetSecondSemiMonthly: 10,
                },
                expectedETA: 'on the 10th and 20th of each month',
            },
            {
                name: 'twice a month explicitly on the 1st and 16th',
                eta: {
                    etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                    autoReportingOffset: 1,
                    autoReportingOffsetSecondSemiMonthly: 16,
                },
                expectedETA: 'on the 1st and 16th of each month',
            },
            {
                name: 'twice a month without schedule metadata',
                eta: {etaKey: CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY},
                expectedETA: 'on the 1st and 16th of each month',
            },
            {
                name: 'monthly on the last weekday',
                eta: {
                    dateTime: '2026-10-30',
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY,
                    autoReportingOffset: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH,
                },
                expectedETA: 'on the last Friday of the month',
            },
        ])('renders the automatic-submit eta for $name from the schedule the backend sends', async ({eta, expectedETA}) => {
            // Given English translations and a next step whose eta carries the workspace schedule next to the legacy etaKey or dateTime
            IntlStore.load(CONST.LOCALES.EN);
            await waitForBatchedUpdates();
            const nextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: 999999,
                eta,
            };
            const translateEta: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'nextStep.message.waitingForAutomaticSubmit') {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    const params = parameters.at(0) as ReportNextStepMessageParams;
                    return params.eta ?? '';
                }
                return translateLocal(path, ...parameters);
            };

            // When the message is built
            const message = buildNextStepMessage(nextStep, translateEta, undefined, 999999, formatPhoneNumber);

            // Then schedule metadata determines the displayed days, while older payloads retain their fallback
            expect(message).toBe(`<next-step>${expectedETA}</next-step>`);
        });

        describe('renders a monthly automatic-submit eta on the encoded day of month in every timezone', () => {
            // `buildNextStepMessage` renders a date-only `eta.dateTime` with date-fns, which uses the ambient system
            // timezone. Jest is pinned to UTC (`TZ=utc`) and V8 caches that at process start, so we cannot change the
            // timezone from inside this process. UTC is also the one zone where the bug is invisible, because UTC
            // midnight and local midnight coincide. To exercise real UTC-negative/positive offsets we run the same
            // parse+format expression used by buildNextStepMessage (see src/libs/NextStepUtils.ts:86) in a child
            // `node` process with a real `TZ`. `fixed` mirrors the shipped `parseISO` parsing; `legacy` mirrors the
            // old `new Date` parsing that caused the regression.
            const renderEtaDayInTimezone = (timezone: string): {fixed: string; legacy: string} => {
                const dateOnly = '2026-08-15';
                // Print the fixed (`parseISO`) and legacy (`new Date`) ordinals space-separated so the parent can read
                // them back as plain strings without an unsafe cast.
                const script = `const {format,parseISO}=require('date-fns');process.stdout.write([format(parseISO('${dateOnly}'),'do'),format(new Date('${dateOnly}'),'do')].join(' '));`;
                const out = execFileSync(process.execPath, ['-e', script], {env: {...process.env, TZ: timezone}, encoding: 'utf8'});
                const [fixed, legacy] = out.split(' ');
                return {fixed, legacy};
            };

            it.each([
                ['Asia/Tokyo', 'positive'],
                ['Europe/Paris', 'positive'],
                ['UTC', 'zero'],
                ['America/New_York', 'negative'],
                ['America/Los_Angeles', 'negative'],
                ['Pacific/Honolulu', 'negative'],
            ])('renders the encoded day (15th) in %s (%s UTC offset)', (timezone, offsetSign) => {
                const {fixed, legacy} = renderEtaDayInTimezone(timezone);

                // The shipped fix renders the encoded day in every timezone.
                expect(fixed).toBe('15th');

                // In UTC-negative zones the old `new Date` parsing shifts the day back by one. Asserting it here both
                // documents the regression and guarantees the child really ran in a UTC-negative zone. Otherwise this
                // would read '15th' and fail loudly instead of the test silently degrading into a UTC-only no-op.
                if (offsetSign === 'negative') {
                    expect(legacy).toBe('14th');
                }
            });
        });
    });

    describe('buildOptimisticNextStep', () => {
        const currentUserEmail = 'current-user@expensify.com';
        const currentUserAccountID = 37;
        const policyID = 'submit-and-close-policy';

        const policy: Policy = {
            id: policyID,
            name: 'Submit and Close Policy',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: currentUserEmail,
            outputCurrency: CONST.CURRENCY.USD,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            approver: currentUserEmail,
            harvesting: {
                enabled: false,
            },
            employeeList: {
                [currentUserEmail]: {
                    email: currentUserEmail,
                    role: CONST.POLICY.ROLE.ADMIN,
                    submitsTo: currentUserEmail,
                },
            },
        };

        beforeAll(async () => {
            const policyCollectionDataSet = toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [policy], (item) => item.id);

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: currentUserEmail, accountID: currentUserAccountID},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [currentUserAccountID]: {
                        accountID: currentUserAccountID,
                        login: currentUserEmail,
                        avatar: '',
                    },
                },
                ...policyCollectionDataSet,
            });
            await waitForBatchedUpdates();
        });

        const getOpenSubmitAndCloseReport = (): Report =>
            ({
                ...buildOptimisticExpenseReport({
                    personalDetailsByLogins: {},
                    rules: undefined,
                    chatReportID: 'chat-track-intent',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    policyID,
                    payeeAccountID: currentUserAccountID,
                    total: -500,
                    currency: CONST.CURRENCY.USD,
                    isASAPSubmitBetaEnabled: true,
                }),
                ownerAccountID: currentUserAccountID,
                managerID: currentUserAccountID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                transactionCount: 1,
            }) as Report;

        it('returns WAITING_TO_MARK_AS_DONE when isTrackIntentUser is true for an open submit-and-close report', () => {
            const report = getOpenSubmitAndCloseReport();

            const result = buildOptimisticNextStep({
                rules: undefined,
                personalDetailsByLogins: undefined,
                report,
                policy,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                shouldFixViolations: false,
                isUnapprove: false,
                isReopen: false,
                isTrackIntentUser: true,
            });

            expect(result?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE);
        });

        it('returns WAITING_TO_SUBMIT when isTrackIntentUser is false for the same report', () => {
            const report = getOpenSubmitAndCloseReport();

            const result = buildOptimisticNextStep({
                rules: undefined,
                personalDetailsByLogins: undefined,
                report,
                policy,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                shouldFixViolations: false,
                isUnapprove: false,
                isReopen: false,
                isTrackIntentUser: false,
            });

            expect(result?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT);
        });

        it.each([
            {
                description: 'clears the after-final-approval export timing on final approval',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                total: -500,
                shouldKeepAutoExport: false,
            },
            {
                description: 'keeps the when-paid export timing on final approval',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                total: -500,
                shouldKeepAutoExport: true,
            },
            {
                description: 'clears the when-paid export timing on final approval when there is no reimbursable spend',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.APPROVED,
                total: 0,
                shouldKeepAutoExport: false,
            },
            {
                description: 'clears the when-paid export timing on payment',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -500,
                shouldKeepAutoExport: false,
            },
            {
                description: 'clears the export timing when the report goes back to open, like on retract or reject',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
                total: -500,
                shouldKeepAutoExport: false,
            },
            {
                description: 'clears the export timing when the report is closed',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.CLOSED,
                total: -500,
                shouldKeepAutoExport: false,
            },
            {
                description: 'keeps the after-final-approval export timing when the report moves to its next approver',
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: -500,
                shouldKeepAutoExport: true,
            },
        ])('$description', ({autoExportMessageKey, predictedNextStatus, total, shouldKeepAutoExport}) => {
            // Given a submitted report whose next step from the server includes an export timing
            const report: Report = {
                ...getOpenSubmitAndCloseReport(),
                total,
                reimbursableTotal: total,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                nextStep: {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    autoExport: {messageKey: autoExportMessageKey},
                },
            };

            // When the optimistic next step is built for the report's next status
            const result = buildOptimisticNextStep({
                rules: undefined,
                personalDetailsByLogins: undefined,
                report,
                policy,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                predictedNextStatus,
                shouldFixViolations: false,
                isUnapprove: false,
                isReopen: false,
                isTrackIntentUser: false,
            });

            // Then the timing is either left out, so merging keeps the server's value, or cleared alongside the rest of the step
            if (shouldKeepAutoExport) {
                expect(result).not.toHaveProperty('autoExport');
            } else {
                expect(result?.autoExport).toBeNull();
            }
        });
    });
});
