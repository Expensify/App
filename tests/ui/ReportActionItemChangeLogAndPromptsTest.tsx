import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import useThemeStyles from '@hooks/useThemeStyles';

import {openLink} from '@libs/actions/Link';
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import {setHasRadio} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {getIOUActionForReportID} from '@libs/ReportActionsUtils';
import type * as UrlType from '@libs/Url';

import PaymentContent from '@pages/inbox/report/actionContents/PaymentContent';
import ReportActionItem from '@pages/inbox/report/ReportActionItem';
import ReportActionItemMessage from '@pages/inbox/report/ReportActionItemMessage';
import ReportActionItemParentAction from '@pages/inbox/report/ReportActionItemParentAction';

import colors from '@styles/theme/colors';

import {onModalDidClose} from '@userActions/Modal';
import * as ReportActions from '@userActions/Report';

import type CONFIGType from '@src/CONFIG';
import type CONSTType from '@src/CONST';
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import * as ReportActionUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, DecisionName, Report, ReportAction} from '@src/types/onyx';
import type {OriginalMessage} from '@src/types/onyx/ReportAction';
import type ReportActionName from '@src/types/onyx/ReportActionName';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@react-navigation/native');

// Stub `@libs/actions/Link` without spreading `requireActual` — its transitive Navigation/ReportUtils
// chain races with the lightweight `useOnyx → SearchContext` import path and can hand consumers
// (e.g. ReportActionItemMessageWithExplain) the real `openLink` reference before the mock factory
// finishes wiring up. Reimplement only the URL helpers AnchorRenderer needs for internal-link detection.
jest.mock('@libs/actions/Link', () => {
    const Url = jest.requireActual<typeof UrlType>('@libs/Url');
    const CONSTreal = jest.requireActual<{default: typeof CONSTType}>('@src/CONST').default;
    const CONFIGreal = jest.requireActual<{default: typeof CONFIGType}>('@src/CONFIG').default;
    return {
        openLink: jest.fn(),
        openOldDotLink: jest.fn(),
        openExternalLink: jest.fn(),
        openTravelDotLink: jest.fn(),
        openReportFromDeepLink: jest.fn(),
        getTravelDotLink: jest.fn(),
        buildOldDotURL: jest.fn(),
        buildTravelDotURL: jest.fn(),
        getInternalNewExpensifyPath: (href: string) => {
            if (!href) {
                return '';
            }
            const attrPath = Url.getPathFromURL(href);
            return (Url.hasSameExpensifyOrigin(href, CONSTreal.NEW_EXPENSIFY_URL) ||
                Url.hasSameExpensifyOrigin(href, CONSTreal.STAGING_NEW_EXPENSIFY_URL) ||
                Url.hasSameExpensifyOrigin(href, CONSTreal.QA_NEW_EXPENSIFY_URL) ||
                href.startsWith(CONSTreal.DEV_NEW_EXPENSIFY_URL)) &&
                !CONSTreal.PATHS_TO_TREAT_AS_EXTERNAL.some((p) => attrPath.startsWith(p))
                ? attrPath
                : '';
        },
        getInternalExpensifyPath: (href: string) => {
            if (!href) {
                return '';
            }
            const attrPath = Url.getPathFromURL(href);
            const hasExpensifyOrigin = Url.hasSameExpensifyOrigin(href, CONFIGreal.EXPENSIFY.EXPENSIFY_URL) || Url.hasSameExpensifyOrigin(href, CONFIGreal.EXPENSIFY.STAGING_API_ROOT);
            if (!hasExpensifyOrigin || attrPath.startsWith(CONFIGreal.EXPENSIFY.CONCIERGE_URL_PATHNAME) || attrPath.startsWith(CONFIGreal.EXPENSIFY.DEVPORTAL_URL_PATHNAME)) {
                return '';
            }
            return attrPath;
        },
    };
});

jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const ACTOR_ACCOUNT_ID = 123456789;
const actorEmail = 'test@test.com';

const createReportAction = (actionName: ReportActionName, originalMessageExtras: Partial<OriginalMessage<ReportActionName>>) =>
    createMock<ReportAction>({
        reportActionID: '12345',
        actorAccountID: ACTOR_ACCOUNT_ID,
        created: '2025-07-12 09:03:17.653',
        actionName,
        automatic: true,
        shouldShow: true,
        avatar: '',
        person: [{type: 'TEXT', style: 'strong', text: 'Concierge'}],
        message: [{type: 'COMMENT', html: 'some message', text: 'some message'}],

        originalMessage: {
            ...originalMessageExtras,
        },
    });

describe('ReportActionItem', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
        jest.spyOn(ReportActionUtils, 'getIOUActionForReportID').mockImplementation(getIOUActionForReportID);
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        setHasRadio(true);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ACTOR_ACCOUNT_ID]: {
                    accountID: ACTOR_ACCOUNT_ID,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_9.png',
                    displayName: actorEmail,
                    login: actorEmail,
                },
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    function renderItemWithAction(action: ReportAction, isLatestConciergeFeedbackAction = false, report?: Report) {
        return render(
            <ComposeProviders
                components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
            >
                <ScreenWrapper testID="test">
                    <PortalProvider>
                        <ReportActionItem
                            reportsParentHierarchy={undefined}
                            chatReport={undefined}
                            report={report}
                            transactionThreadReport={undefined}
                            parentReportAction={undefined}
                            action={action}
                            displayAsGroup={false}
                            shouldDisplayNewMarker={false}
                            isFirstVisibleReportAction={false}
                            isLatestConciergeFeedbackAction={isLatestConciergeFeedbackAction}
                        />
                    </PortalProvider>
                </ScreenWrapper>
            </ComposeProviders>,
        );
    }

    describe('Workspace change log - settings and rates', () => {
        const policyLogWithRealData = [
            {
                testTitle: 'UPDATE_AUTO_REPORTING_FREQUENCY',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY,
                originalMessage: {oldFrequency: 'weekly', newFrequency: 'monthly'},
                assertion: /monthly/i,
            },
            {
                testTitle: 'IMPORT_CUSTOM_UNIT_RATES',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES,
                originalMessage: {customUnitName: 'Distance'},
                assertion: /Distance/,
            },
            {
                testTitle: 'ADD_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', rateName: 'Highway'},
                assertion: /Highway/,
            },
            {
                testTitle: 'DELETE_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', rateName: 'Highway'},
                assertion: /Highway/,
            },
            {
                testTitle: 'UPDATE_FEATURE_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED,
                originalMessage: {enabled: true, featureName: 'workflows'},
                assertion: /workflows/i,
            },
            {
                testTitle: 'UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED,
                originalMessage: {enabled: true},
                assertion: /auto-pay approved reports/i,
            },
            {
                testTitle: 'UPDATE_REIMBURSEMENT_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED,
                originalMessage: {enabled: true},
                assertion: /enabled reimbursements/i,
            },
            {
                testTitle: 'UPDATE_ACH_ACCOUNT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT,
                originalMessage: {maskedBankAccountNumber: '****1234', bankAccountName: 'Checking'},
                assertion: /Checking/,
            },
            {
                testTitle: 'UPDATE_AUTO_HARVESTING',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                originalMessage: {value: true},
                assertion: /enabled submissions/i,
            },
            {testTitle: 'SET_AUTO_JOIN', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN, originalMessage: {enabled: true}, assertion: /enabled pre-approval/i},
            {testTitle: 'UPDATE_TIME_ENABLED', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED, originalMessage: {enabled: true}, assertion: /time tracking/i},
            {
                testTitle: 'UPDATE_DEFAULT_TITLE_ENFORCED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED,
                originalMessage: {value: true},
                assertion: /Enforce default report titles/i,
            },
            {
                testTitle: 'UPDATE_DEFAULT_BILLABLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE,
                originalMessage: {oldDefaultBillable: 'NON_BILLABLE', newDefaultBillable: 'BILLABLE'},
                assertion: /BILLABLE/,
            },
            {
                testTitle: 'UPDATE_DEFAULT_REIMBURSABLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE,
                originalMessage: {oldDefaultReimbursable: 'REIMBURSABLE', newDefaultReimbursable: 'NON_REIMBURSABLE'},
                assertion: /NON_REIMBURSABLE/,
            },
            {
                testTitle: 'UPDATE_INVOICE_COMPANY_NAME',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME,
                originalMessage: {newValue: 'Acme Corp', oldValue: 'Old Corp'},
                assertion: /Acme Corp/,
            },
            {
                testTitle: 'UPDATE_INVOICE_COMPANY_WEBSITE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE,
                originalMessage: {newValue: 'https://acme.com', oldValue: 'https://old.com'},
                assertion: /acme\.com/,
            },
            {
                testTitle: 'UPDATE_IS_ATTENDEE_TRACKING_ENABLED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED,
                originalMessage: {enabled: true},
                assertion: /attendee tracking/i,
            },
            {testTitle: 'UPDATE_CATEGORIES', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES, originalMessage: {count: 5}, assertion: /updated 5 categories/i},
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AGE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
                originalMessage: {oldMaxExpenseAge: 30, newMaxExpenseAge: 60},
                assertion: /60/,
            },
            {
                testTitle: 'UPDATE_TAG_LIST_NAME',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME,
                originalMessage: {oldName: 'Projects', newName: 'Departments'},
                assertion: /Departments/,
            },
            {testTitle: 'UPDATE_TAG_LIST', actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST, originalMessage: {tagListName: 'Projects'}, assertion: /Projects/},
            {
                testTitle: 'UPDATE_TAG_LIST_REQUIRED',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED,
                originalMessage: {tagListsName: 'Projects', isRequired: true},
                assertion: /Projects/,
            },
            {
                testTitle: 'ADD_TAG (isTagModificationAction)',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG,
                originalMessage: {tagListName: 'Projects', tagName: 'Sprint1'},
                assertion: /Sprint1/,
            },
            {
                testTitle: 'ADD_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE,
                originalMessage: {name: 'Budget Rule', approverAccountID: 123, approverEmail: 'approver@test.com', field: 'amount', approverName: 'John'},
                assertion: /approver@test\.com/,
            },
            {
                testTitle: 'DELETE_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE,
                originalMessage: {name: 'Budget Rule', approverAccountID: 123, approverEmail: 'approver@test.com', field: 'amount', approverName: 'John'},
                assertion: /approver@test\.com/,
            },
            {
                testTitle: 'UPDATE_OWNERSHIP',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP,
                originalMessage: {oldOwnerEmail: 'old@test.com', oldOwnerName: 'Old Owner'},
                assertion: /Old Owner/,
            },
        ];

        it.each(policyLogWithRealData)('$testTitle action', async ({actionName, originalMessage, assertion}) => {
            const action = createReportAction(actionName, originalMessage);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(assertion)).toBeOnTheScreen();
        });

        const complexPolicyLogWithRealData = [
            {
                testTitle: 'UPDATE_CUSTOM_UNIT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                originalMessage: {customUnitName: 'Distance', updatedField: 'taxEnabled', newValue: true},
                assertion: /tax tracking on distance rates/i,
            },
            {
                testTitle: 'UPDATE_CUSTOM_UNIT_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                originalMessage: {customUnitName: 'Distance', customUnitRateName: 'Hwy', updatedField: 'rate', oldValue: '0.50', newValue: '0.55'},
                assertion: /Hwy/,
            },
            {
                testTitle: 'ADD_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD,
                originalMessage: {fieldName: 'Project', fieldType: 'dropdown'},
                assertion: /Project/,
            },
            {
                testTitle: 'UPDATE_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD,
                originalMessage: {updateType: 'updatedDefaultValue', fieldName: 'Project', defaultValue: 'General'},
                assertion: /General/,
            },
            {
                testTitle: 'DELETE_REPORT_FIELD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD,
                originalMessage: {fieldType: 'dropdown', fieldName: 'Project'},
                assertion: /Project/,
            },
            {
                testTitle: 'UPDATE_EMPLOYEE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                originalMessage: {email: 'emp@test.com', fields: [{field: 'role', oldValue: 'user', newValue: 'admin'}]},
                assertion: /emp@test\.com/,
            },
            {
                testTitle: 'UPDATE_DEFAULT_APPROVER',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER,
                originalMessage: {approver: {email: 'john@test.com', name: 'John', accountID: 123}},
                assertion: /john@test\.com/,
            },
            {
                testTitle: 'UPDATE_SUBMITS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO,
                originalMessage: {
                    members: [{email: 'member@test.com', name: 'Member', accountID: 789}],
                    isDefaultApprover: true,
                    approver: {email: 'approver@test.com', name: 'Approver', accountID: 123},
                },
                assertion: /member@test\.com/,
            },
            {
                testTitle: 'UPDATE_FORWARDS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO,
                originalMessage: {approvers: [{email: 'approver@test.com', name: 'Approver', accountID: 123}], forwardsTo: {email: 'fwd@test.com', name: 'Fwd', accountID: 456}},
                assertion: /fwd@test\.com/,
            },
            {
                testTitle: 'UPDATE_OVER_LIMIT_FORWARDS_TO',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                originalMessage: {
                    member: {email: 'member@test.com', name: 'Member', accountID: 789},
                    overLimitForwardsTo: {email: 'overlimit@test.com', name: 'Over Limit Approver', accountID: 456},
                    limit: 10000,
                    currency: 'USD',
                },
                assertion: /overlimit@test\.com/,
            },
            {
                testTitle: 'UPDATE_APPROVAL_LIMIT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                originalMessage: {member: {email: 'member@test.com', name: 'Member', accountID: 789}, limit: 20000, previousLimit: 10000, currency: 'USD'},
                assertion: /member@test\.com/,
            },
            {
                testTitle: 'UPDATE_AUTO_REIMBURSEMENT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
                originalMessage: {oldLimit: 0, newLimit: 50000, currency: 'USD'},
                assertion: /auto-pay/i,
            },
            {
                testTitle: 'UPDATE_ADDRESS',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS,
                originalMessage: {newAddress: {addressStreet: '123 Main', city: 'Boston', state: 'MA', zipCode: '02101', country: 'US'}},
                assertion: /Boston/,
            },
            {
                testTitle: 'UPDATE_MANUAL_APPROVAL_THRESHOLD',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD,
                originalMessage: {oldLimit: 10000, newLimit: 50000, currency: 'USD'},
                assertion: /manual approval/i,
            },
            {
                testTitle: 'UPDATE_DEFAULT_TITLE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE,
                originalMessage: {newDefaultTitle: 'Report #{reportNumber}', oldDefaultTitle: 'Report'},
                assertion: /reportNumber/,
            },
            {
                testTitle: 'UPDATE_TIME_RATE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE,
                originalMessage: {newRate: 3500, oldRate: 3000, currency: 'USD'},
                assertion: /hourly rate/i,
            },
            {
                testTitle: 'UPDATE_PROHIBITED_EXPENSES',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES,
                originalMessage: {newProhibitedExpenses: {alcohol: true}, oldProhibitedExpenses: {alcohol: false}},
                assertion: /prohibited/i,
            },
            {
                testTitle: 'UPDATE_APPROVER_RULE',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE,
                originalMessage: {field: 'amount', oldApproverEmail: 'old@test.com', newApproverEmail: 'new@test.com', name: 'Rule1', oldApproverName: 'Old', newApproverName: 'New'},
                assertion: /Rule1/,
            },
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
                originalMessage: {oldMaxExpenseAmountNoReceipt: 2500, newMaxExpenseAmountNoReceipt: 5000, currency: 'USD'},
                assertion: /receipt required/i,
            },
            {
                testTitle: 'UPDATE_MAX_EXPENSE_AMOUNT',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
                originalMessage: {oldMaxExpenseAmount: 100000, newMaxExpenseAmount: 500000, currency: 'USD'},
                assertion: /max expense amount/i,
            },
        ];

        it.each(complexPolicyLogWithRealData)('$testTitle action', async ({actionName, originalMessage, assertion}) => {
            const action = createReportAction(actionName, originalMessage);
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(assertion)).toBeOnTheScreen();
        });

        it('REMOVED_FROM_APPROVAL_CHAIN renders approval workflow message', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.REMOVED_FROM_APPROVAL_CHAIN, {
                submittersAccountIDs: [ACTOR_ACCOUNT_ID],
            });
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(/approval workflow/i)).toBeOnTheScreen();
        });
    });

    describe('Concierge feedback prompt', () => {
        const prompt = () => translateLocal('concierge.feedback.prompt');

        function createConciergeComment(moderationDecision?: DecisionName) {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.actorAccountID = CONST.ACCOUNT_ID.CONCIERGE;
            action.message = [{type: 'COMMENT', html: 'Here you go', text: 'Here you go', ...(moderationDecision ? {moderationDecision: {decision: moderationDecision}} : {})}];
            return action;
        }

        it('renders under the latest Concierge comment', async () => {
            renderItemWithAction(createConciergeComment(), true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });

        const THUMBS_UP_EMOJI_NAME = '+1';

        function buildThumbsUpReaction(timestamp: string) {
            return {
                [THUMBS_UP_EMOJI_NAME]: {
                    createdAt: timestamp,
                    oldestTimestamp: timestamp,
                    users: {[ACTOR_ACCOUNT_ID]: {id: String(ACTOR_ACCOUNT_ID), oldestTimestamp: timestamp, skinTones: {[CONST.EMOJI_DEFAULT_SKIN_TONE]: timestamp}}},
                },
            };
        }

        async function reactWithThumbsUp(action: ReportAction, timestamp: string) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${action.reportActionID}`, buildThumbsUpReaction(timestamp));
            });
        }

        async function clearReactions(action: ReportAction) {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${action.reportActionID}`, {});
            });
        }

        it('shows the acknowledgement in a second copy of the chat that did not take the press', async () => {
            // The side panel and the central pane each mount their own copy, and the reaction is what they share
            const action = createConciergeComment();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
            });

            renderItemWithAction(action, true);
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(prompt())).toBeOnTheScreen();

            await reactWithThumbsUp(action, DateUtils.getDBTime());

            expect(screen.getByText(translateLocal('concierge.feedback.thanks'))).toBeOnTheScreen();
            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('does not show the acknowledgement again when thumbs-up is added shortly after being removed', async () => {
            jest.useFakeTimers();

            try {
                // Given an unrated Concierge reply, the customer can leave feedback.
                const action = createConciergeComment();
                renderItemWithAction(action, true);
                await waitForBatchedUpdatesWithAct();

                // When the customer rates it, acknowledge their feedback for four seconds.
                await reactWithThumbsUp(action, '2025-07-12 09:03:18.000');
                expect(screen.getByText(translateLocal('concierge.feedback.thanks'))).toBeOnTheScreen();

                await act(async () => {
                    jest.advanceTimersByTime(4000);
                });
                expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();

                await clearReactions(action);
                expect(screen.getByText(prompt())).toBeOnTheScreen();

                // Then restoring the rating immediately does not repeat the acknowledgement.
                await reactWithThumbsUp(action, '2025-07-12 09:03:19.000');
                expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();
            } finally {
                jest.useRealTimers();
            }
        });

        it('does not acknowledge a rating that was already there when the chat was opened', async () => {
            const action = createConciergeComment();
            await reactWithThumbsUp(action, DateUtils.getDBTime());

            renderItemWithAction(action, true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(translateLocal('concierge.feedback.thanks'))).not.toBeOnTheScreen();
            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        const PARENT_REPORT_ID = 'parentChatReport';
        const THREAD_REPORT_ID = 'threadReport';

        async function setUpThreadOffConciergeComment(conciergeAction: ReportAction, threadReportNameValuePairs?: Record<string, unknown>) {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACTOR_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, {reportID: PARENT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {[conciergeAction.reportActionID]: conciergeAction});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                    reportID: THREAD_REPORT_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: PARENT_REPORT_ID,
                    parentReportActionID: conciergeAction.reportActionID,
                });
                if (threadReportNameValuePairs) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${THREAD_REPORT_ID}`, threadReportNameValuePairs);
                }
            });
        }

        function renderThreadParentAction(conciergeActionID: string) {
            const threadReport = {
                reportID: THREAD_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: conciergeActionID,
            } as Report;
            return render(
                <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItemParentAction
                                reportID={THREAD_REPORT_ID}
                                report={threadReport}
                                action={createReportAction(CONST.REPORT.ACTIONS.TYPE.CREATED, {})}
                                transactionThreadReport={undefined}
                                parentReportAction={undefined}
                                shouldDisplayReplyDivider={false}
                                isFirstVisibleReportAction={false}
                                reportsParentHierarchy={undefined}
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
        }

        it('offers the prompt on the message a thread hangs off once the rating is taken back', async () => {
            // The backend keeps its feedback marker on the thread after the reaction is removed, so the marker must not decide this message
            const conciergeAction = createConciergeComment();
            await setUpThreadOffConciergeComment(conciergeAction, {conciergeFeedbackForReportActionID: conciergeAction.reportActionID});

            renderThreadParentAction(conciergeAction.reportActionID);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });

        it('keeps the prompt off the message a thread hangs off while the rating is still there', async () => {
            const conciergeAction = createConciergeComment();
            await setUpThreadOffConciergeComment(conciergeAction, {conciergeFeedbackForReportActionID: conciergeAction.reportActionID});
            await reactWithThumbsUp(conciergeAction, DateUtils.getDBTime());

            renderThreadParentAction(conciergeAction.reportActionID);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('does not render while moderation has the message hidden', async () => {
            renderItemWithAction(createConciergeComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN), true);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(prompt())).not.toBeOnTheScreen();
        });

        it('renders once the user reveals the hidden message', async () => {
            renderItemWithAction(createConciergeComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN), true);
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(prompt())).toBeOnTheScreen();
        });
    });

    describe('ChatMessageContent moderation and actionable buttons', () => {
        function createModeratedComment(decision?: DecisionName, reportActionID = '12345') {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.reportActionID = reportActionID;
            action.message = [
                {
                    type: 'COMMENT',
                    html: 'flagged receipt',
                    text: 'flagged receipt',
                    ...(decision ? {moderationDecision: {decision}} : {}),
                },
            ];
            return action;
        }

        // The reaction response replaces the action object while leaving the moderation decision alone.
        function replaceActionLikeReactionResponse(action: ReportAction): ReportAction {
            return {
                ...action,
                created: '2026-11-23 12:00:00.000',
                message: Array.isArray(action.message) ? [...action.message] : action.message,
            };
        }

        function ModeratedReportActionItem({action}: {action: ReportAction}) {
            return (
                <ComposeProviders
                    components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
                >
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
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>
            );
        }

        it('flagged message shows "Reveal message" button when moderation decision is hidden', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'bad message', text: 'bad message', moderationDecision: {decision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN}}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Reveal message')).toBeOnTheScreen();
        });

        it('clicking "Reveal message" toggles to "Hide message"', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {});
            action.message = [{type: 'COMMENT', html: 'bad message', text: 'bad message', moderationDecision: {decision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN}}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Hide message')).toBeOnTheScreen();
        });

        it('keeps a revealed flagged attachment visible when a reaction replaces the action object', async () => {
            // Given a bullying flag hides the attachment until the receiver chooses to reveal it
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();

            // When the receiver reveals it and the reaction response merges a new action object with the same decision
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();
            rerender(<ModeratedReportActionItem action={replaceActionLikeReactionResponse(action)} />);
            await waitForBatchedUpdatesWithAct();

            // Then the reveal sticks, because the moderation decision did not change
            expect(screen.getByText('flagged receipt')).toBeOnTheScreen();
            expect(screen.getByText('Hide message')).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal('moderation.flaggedContent'))).not.toBeOnTheScreen();
        });

        it('requires a fresh reveal when the moderation decision changes, including a return to the revealed decision', async () => {
            // Given the receiver has revealed a pending-hide attachment
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            // When a moderator hides it, then the decision returns to pending hide
            const hiddenAction = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_HIDDEN);
            rerender(<ModeratedReportActionItem action={hiddenAction} />);
            await waitForBatchedUpdatesWithAct();

            // Then the new decision hides the attachment again
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();

            const pendingHideAgain = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE);
            rerender(<ModeratedReportActionItem action={pendingHideAgain} />);
            await waitForBatchedUpdatesWithAct();

            // Then returning to the previously revealed decision still requires a fresh reveal
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.getByText('Reveal message')).toBeOnTheScreen();
        });

        it('hides a different flagged action rendered by the same row', async () => {
            // Given the receiver revealed one flagged attachment
            const action = createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE, 'action-a');
            const {rerender} = render(<ModeratedReportActionItem action={action} />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Reveal message'));
            await waitForBatchedUpdatesWithAct();

            // When the row is reused for another attachment with the same decision
            rerender(<ModeratedReportActionItem action={createModeratedComment(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE, 'action-b')} />);
            await waitForBatchedUpdatesWithAct();

            // Then that attachment starts hidden, so a reveal does not leak across actions
            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
            expect(screen.queryByText('flagged receipt')).not.toBeOnTheScreen();
        });

        it.each([CONST.MODERATION.MODERATOR_DECISION_APPROVED, CONST.MODERATION.MODERATOR_DECISION_PENDING, CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE, undefined])(
            'keeps a comment visible when the moderation decision is %s',
            async (decision) => {
                // Given approved, pending, pending-remove, and an absent decision are not hide decisions
                const action = createModeratedComment(decision);

                // When the row mounts, because these decisions must stay visible from the first render
                render(<ModeratedReportActionItem action={action} />);
                await waitForBatchedUpdatesWithAct();

                // Then the comment stays visible and offers no reveal control
                expect(screen.getByText('flagged receipt')).toBeOnTheScreen();
                expect(screen.queryByText('Reveal message')).not.toBeOnTheScreen();
            },
        );

        it('actionable track expense whisper renders track expense buttons', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER, {
                transactionID: 'tx123',
            });
            action.message = [{type: 'COMMENT', html: 'Track this expense', text: 'Track this expense'}];
            renderItemWithAction(action);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('actionableMentionTrackExpense.submitToEmployer' as TranslationPaths))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('actionableMentionTrackExpense.nothing' as TranslationPaths))).toBeOnTheScreen();
        });
    });

    // Path: No FE flow creates IOU + reject/cancel/delete/approve actions; this defensive path is only
    // reachable from BE-emitted actions
    describe('IOUReportActionMessage edge subtypes', () => {
        const TEST_REPORT_ID = 'iouEdgeReport123';
        const TEST_TRANSACTION_ID = 'iouEdgeTx456';

        it.each([CONST.IOU.REPORT_ACTION_TYPE.REJECT, CONST.IOU.REPORT_ACTION_TYPE.CANCEL, CONST.IOU.REPORT_ACTION_TYPE.DELETE, CONST.IOU.REPORT_ACTION_TYPE.APPROVE])(
            'renders IOU display text for IOU + %s action when transaction exists in Onyx',
            async (subtype) => {
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`, {
                        transactionID: TEST_TRANSACTION_ID,
                        amount: 4200,
                        currency: 'USD',
                        reportID: TEST_REPORT_ID,
                        merchant: 'Test Merchant',
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, {
                        reportID: TEST_REPORT_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    });
                });

                const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                    type: subtype,
                    IOUTransactionID: TEST_TRANSACTION_ID,
                    amount: 4200,
                    currency: 'USD',
                });
                action.reportID = TEST_REPORT_ID;
                renderItemWithAction(action);
                await waitForBatchedUpdatesWithAct();

                // getIOUReportActionDisplayMessage only special-cases `type === 'pay'`. For all other action
                // types, the displayed text is picked from the REPORT's state (isSettled, isReportApproved)
                // and the action's structural shape (split bill, track expense).
                expect(screen.getByText(translateLocal('iou.expenseAmount', '-$42.00', 'Test Merchant'))).toBeOnTheScreen();
            },
        );

        it('renders flagged content text instead of IOU display when isHidden is true', async () => {
            const action = createReportAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                type: CONST.IOU.REPORT_ACTION_TYPE.REJECT,
                IOUTransactionID: TEST_TRANSACTION_ID,
                amount: 4200,
                currency: 'USD',
            });
            action.reportID = TEST_REPORT_ID;

            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider]}>
                    <ScreenWrapper testID="test">
                        <PortalProvider>
                            <ReportActionItemMessage
                                action={action}
                                displayAsGroup={false}
                                reportID={TEST_REPORT_ID}
                                isHidden
                            />
                        </PortalProvider>
                    </ScreenWrapper>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('moderation.flaggedContent'))).toBeOnTheScreen();
        });
    });
});
