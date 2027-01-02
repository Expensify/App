import {getEnvironmentURL} from '@libs/Environment/Environment';
import {getForReportAction, getMovedFromOrToReportMessage, getMovedReportID} from '@libs/ModifiedExpenseMessage';
import {escapeTagName, isPolicyAdmin} from '@libs/PolicyUtils';
import * as ReportNameUtils from '@libs/ReportNameUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import {translate} from '@src/libs/Localize';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {OriginalMessageModifiedExpense} from '@src/types/onyx/OriginalMessage';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import {convertToDisplayString, translateLocal, formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Mock PolicyUtils so isPolicyAdmin are controllable in tests. ModifiedExpenseMessage
// uses named imports from this module; spies alone do not affect those references, so we need a module mock.
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<{escapeTagName: typeof escapeTagName; isPolicyAdmin: typeof isPolicyAdmin}>('@libs/PolicyUtils'),
    isPolicyAdmin: jest.fn<ReturnType<typeof isPolicyAdmin>, Parameters<typeof isPolicyAdmin>>(),
}));

// Mock ReportNameUtils so buildReportNameFromParticipantNames is controllable.
jest.mock('@libs/ReportNameUtils', () => ({
    ...jest.requireActual<typeof ReportNameUtils>('@libs/ReportNameUtils'),
    buildReportNameFromParticipantNames: jest.fn(),
}));

const MOVED_TO_REPORT_ID = '1';
const MOVED_FROM_REPORT_ID = '2';
const CURRENT_USER_LOGIN = 'test@example.com';
const CURRENT_USER_ACCOUNT_ID = 12345;
describe('ModifiedExpenseMessage', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        // The `getReportName` method is quite complex, and we don't need to test it here
        jest.spyOn(ReportNameUtils, 'getReportName').mockImplementation((report) => report?.reportName ?? '');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('rule field presence and ordering', () => {
        let environmentURL: string;
        const rulesPolicy = createMock<Policy>({id: '1234', areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE});

        beforeAll(async () => {
            environmentURL = await getEnvironmentURL();
        });

        function formatRulesAction(originalMessage: OriginalMessageModifiedExpense, policy: Policy | undefined = rulesPolicy): string {
            return getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction: {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, originalMessage},
                policy,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });
        }

        it('groups standalone personal fields before the ordered list and takes precedence over policy rules', () => {
            // Given interleaved personal list and standalone fields plus policy fields on the same action
            const originalMessage = createMock<OriginalMessageModifiedExpense>({
                policyID: '1234',
                personalRulesModifiedFields: {
                    merchant: 'Cafe',
                    reportName: 'Trips',
                    tax: {
                        // eslint-disable-next-line hosted/naming-convention -- matches the persisted tax field name
                        field_id_TAX: {name: 'VAT', externalID: '', value: '10'},
                    },
                    reimbursable: false,
                    category: 'Food &amp; Drink',
                    billable: false,
                    comment: 'Dinner',
                    description: 'Receipt',
                },
                policyRulesModifiedFields: {merchant: 'Ignored policy merchant'},
            });

            // When the real formatter builds the action message
            const result = formatRulesAction(originalMessage);

            // Then standalone ordering, list-only first positioning, decoding and personal precedence survive
            expect(result).toBe(
                `moved this expense to report "Trips", marked the expense as "non-reimbursable", marked the expense as "non-billable", set the merchant to "Cafe", tax rate to "VAT", category to "Food & Drink", description to "Dinner", and description to "Receipt" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`,
            );
        });

        it('decodes producer-escaped tag delimiters, empty entries and HTML through the real decoder', () => {
            // Given a tag escaped by the same producer used by Policy Tag actions
            const tag = `${escapeTagName('Department:West')}:Tag &amp; Travel::${String.raw`Path\\Folder`}`;
            const originalMessage = createMock<OriginalMessageModifiedExpense>({personalRulesModifiedFields: {tag}});

            // When the rule formatter processes the stored colon-delimited tag
            const result = formatRulesAction(originalMessage);

            // Then escaped colons stay within a tag, empty tags disappear and HTML decodes
            expect(result).toBe(
                `set the tag to "${String.raw`Department:West, Tag & Travel, Path\\Folder`}" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`,
            );
        });

        it('retains the existing decoder behavior for placeholder character collisions', () => {
            // Given tag names containing the characters used internally by getTagArrayFromName
            const originalMessage = createMock<OriginalMessageModifiedExpense>({personalRulesModifiedFields: {tag: '☢:☠'}});

            // When the real formatter passes them through the existing decoder
            const result = formatRulesAction(originalMessage);

            // Then the existing collision output is retained without replacing the decoder
            expect(result).toBe(`set the tag to "${String.raw`:, \\`}" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`);
        });

        it('keeps explicitly undefined fragments while omitted fields produce no fragment', () => {
            // Given the other optional values present with undefined to distinguish presence from omission
            const originalMessage = createMock<OriginalMessageModifiedExpense>({
                personalRulesModifiedFields: {
                    reportName: undefined,
                    reimbursable: undefined,
                    billable: undefined,
                    merchant: undefined,
                    tax: undefined,
                    category: undefined,
                    comment: undefined,
                    description: undefined,
                },
            });

            // When the formatter reads keys by presence rather than dropping undefined values
            const result = formatRulesAction(originalMessage);
            const emptyResult = formatRulesAction(createMock<OriginalMessageModifiedExpense>({personalRulesModifiedFields: {}}));

            // Then string interpolation, boolean truthiness, tax/category fallback and omission remain distinct
            expect(result).toBe(
                `moved this expense to report "undefined", marked the expense as "non-reimbursable", marked the expense as "non-billable", set the merchant to "undefined", tax rate to "", category to "", description to "undefined", and description to "undefined" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`,
            );
            expect(emptyResult).toBe('');
        });

        it('preserves present empty strings and renders a present undefined tag as empty', () => {
            // Given empty optional strings and an undefined tag that must remain a visible fragment
            const emptyMessage = createMock<OriginalMessageModifiedExpense>({
                personalRulesModifiedFields: {reportName: '', merchant: '', category: '', tag: '', comment: '', description: ''},
            });
            const undefinedTag = createMock<OriginalMessageModifiedExpense>({personalRulesModifiedFields: {merchant: 'Cafe', tag: undefined}});

            // When the real formatter is invoked for each producer outcome
            const emptyResult = formatRulesAction(emptyMessage);
            const undefinedResult = formatRulesAction(undefinedTag);

            // Then present empty and undefined tags render without dropping their list position
            expect(emptyResult).toBe(
                `moved this expense to report "", set the merchant to "", category to "", tag to "", description to "", and description to "" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`,
            );
            expect(undefinedResult).toBe(`set the merchant to "Cafe" and tag to "" via <a href="${environmentURL}/${ROUTES.SETTINGS_RULES}">personal expense rules</a>`);
        });

        it.each([true, false])('preserves full policy messages and route precedence for admin access %s', (isAdminAccessAllowed) => {
            // Given mixed policy standalone/list fields and an admin access decision
            jest.mocked(isPolicyAdmin).mockReturnValue(isAdminAccessAllowed);
            const originalMessage = createMock<OriginalMessageModifiedExpense>({
                policyID: '1234',
                policyRulesModifiedFields: {
                    tax: {
                        // eslint-disable-next-line hosted/naming-convention -- matches the persisted tax field name
                        field_id_TAX: {name: 'VAT', externalID: '', value: '10'},
                    },
                    billable: false,
                    merchant: 'Cafe',
                },
            });

            // When policy rules format with or without workspace rule access
            const result = formatRulesAction(originalMessage);

            // Then the tax is first only within the list and route selection follows access
            const route = isAdminAccessAllowed ? `${environmentURL}/workspaces/1234/rules` : CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL;
            expect(result).toBe(`marked the expense as "non-billable", set the tax rate to "VAT", and merchant to "Cafe" via <a href="${route}">workspace rules</a>`);
        });
    });

    describe('getMovedReportID', () => {
        describe('when the report action is a modified expense action', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    movedToReportID: MOVED_TO_REPORT_ID,
                    movedFromReport: MOVED_FROM_REPORT_ID,
                },
            };

            it('returns the movedToReportID when type is REPORT_MOVE_TYPE.TO and movedToReportID exists in reportAction', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.TO);
                expect(result).toEqual(MOVED_TO_REPORT_ID);
            });

            it('returns the movedFromReport when type is REPORT_MOVE_TYPE.FROM and movedFromReport exists in reportAction', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.FROM);
                expect(result).toEqual(MOVED_FROM_REPORT_ID);
            });
        });
        describe('when the report action is not a modified expense action', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    movedToReportID: MOVED_TO_REPORT_ID,
                    movedFromReport: MOVED_FROM_REPORT_ID,
                },
            };

            it('returns undefined for REPORT_MOVE_TYPE.TO  type', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.TO);
                expect(result).toBeUndefined();
            });

            it('returns undefined for REPORT_MOVE_TYPE.FROM type', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.FROM);
                expect(result).toBeUndefined();
            });
        });
        describe('when the original message is missing movedToReportID or movedFromReport', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {},
            };

            it('returns undefined for REPORT_MOVE_TYPE.TO type when movedToReportID is missing', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.TO);
                expect(result).toBeUndefined();
            });

            it('returns undefined for REPORT_MOVE_TYPE.FROM type when movedFromReport is missing', () => {
                const result = getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.FROM);
                expect(result).toBeUndefined();
            });
        });
    });

    describe('getMovedFromOrToReportMessage', () => {
        describe('when moving to a report', () => {
            it('returns "moved expense to personal space" message when moving an expense to selfDM', () => {
                const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, selfDMReport, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedToPersonalSpace');
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved expense to personal space" message when moving an expense to selfDM even when a policy is provided', () => {
                const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
                const policy: Policy = {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: CURRENT_USER_LOGIN,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, selfDMReport, CURRENT_USER_ACCOUNT_ID, policy, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedToPersonalSpace');
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved expense from personal space to chat with reportName" message when moving an expense to policy expense chat with only reportName', () => {
                const policyExpenseReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, policyExpenseReport, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', policyExpenseReport.reportName);
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved expense from personal space to policyName" message when moving an expense to policy expense chat with reportName and policyName', () => {
                const policyExpenseReport = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyName: 'Policy',
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, policyExpenseReport, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', policyExpenseReport.reportName, policyExpenseReport.policyName);
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved expense from personal space to workspaceName" using policy name from policy object when moving to policy expense chat', () => {
                const policyExpenseReport = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyName: 'Old Workspace Name',
                };
                const policy: Policy = {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: CURRENT_USER_LOGIN,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, policyExpenseReport, CURRENT_USER_ACCOUNT_ID, policy, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', policyExpenseReport.reportName, policy.name);
                expect(result).toEqual(expectedResult);
            });
            it('returns "changed the expense" message when moving an expense to policy expense chat without reportName', () => {
                const policyExpenseReport = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    reportName: '',
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, policyExpenseReport, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.changedTheExpense');
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved from personal space to workspaceName" using policy name even when reportName is empty', () => {
                const policyExpenseReport = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    reportName: '',
                    policyName: 'Old Workspace Name',
                };
                const policy: Policy = {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: CURRENT_USER_LOGIN,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, policyExpenseReport, CURRENT_USER_ACCOUNT_ID, policy, undefined);
                // When a valid policy provides a name, the movedFromPersonalSpace message is returned
                // even if the report has no reportName, because policyName is sufficient.
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', policyExpenseReport.reportName, policy.name);
                expect(result).toEqual(expectedResult);
            });
            it('returns "moved from personal space to reportName" message when moving an expense to a 1:1 DM', () => {
                const dmReportName = 'John Doe';
                const dmReport = createRandomReport(1, undefined);

                jest.mocked(ReportNameUtils.buildReportNameFromParticipantNames).mockImplementation(({currentUserAccountID}) => {
                    if (currentUserAccountID === CURRENT_USER_ACCOUNT_ID) {
                        return dmReportName;
                    }
                    return '';
                });

                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, dmReport, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', dmReportName);
                expect(result).toEqual(expectedResult);
            });
        });

        describe('when moving from a report', () => {
            const movedFromReport = {
                ...createRandomReport(1, undefined),
            };

            it('returns "moved expense from reportName" message', () => {
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, movedFromReport, undefined, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromReport', movedFromReport.reportName ?? '');
                expect(result).toEqual(expectedResult);
            });

            it('returns "moved expense from reportName" message even when a policy is provided (policy is unused for movedFrom path)', () => {
                const policy: Policy = {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: CURRENT_USER_LOGIN,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, movedFromReport, undefined, CURRENT_USER_ACCOUNT_ID, policy, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromReport', movedFromReport.reportName ?? '');
                expect(result).toEqual(expectedResult);
            });

            it('returns "moved an expense" when reportName is empty', () => {
                const reportWithoutName = {
                    ...createRandomReport(1, undefined),
                    reportName: '',
                };
                const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, reportWithoutName, undefined, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
                const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromReportNoName');

                expect(result).toEqual(expectedResult);
            });
        });

        it('returns undefined when neither movedToReport nor movedFromReport is provided', () => {
            const result = getMovedFromOrToReportMessage(translateLocal, formatPhoneNumber, undefined, undefined, CURRENT_USER_ACCOUNT_ID, undefined, undefined);
            expect(result).toBeUndefined();
        });
    });

    describe('getForAction', () => {
        describe('when a receipt is added', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    transactionID: '1234',
                    receiptAdded: true,
                },
            };

            it('returns the correct text message', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('added a receipt');
            });

            it('takes precedence over the field fragments when other fields are also present', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: {
                        ...reportAction,
                        originalMessage: {...reportAction.originalMessage, oldComment: 'old', newComment: 'new'},
                    },
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('added a receipt');
            });
        });

        describe('when a receipt is removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    transactionID: '1234',
                    receiptRemoved: true,
                },
            };

            it('returns the correct text message', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('removed a receipt');
            });

            it('takes precedence over the field fragments when other fields are also present', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: {
                        ...reportAction,
                        originalMessage: {...reportAction.originalMessage, oldComment: 'old', newComment: 'new'},
                    },
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('removed a receipt');
            });
        });

        describe('when the amount is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `changed the amount to $18.00 (previously $12.55)`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is changed from zero', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 0,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `changed the amount to $18.00 (previously $0.00)`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is set for the first time (oldAmount absent, e.g. receipt still scanning)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns "set the amount" instead of "changed the amount"', () => {
                const expectedResult = 'set the amount to $18.00';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when confirming a failed-scan placeholder amount (oldAmount and oldCurrency both absent)', () => {
            // Matches the actual shape returned by the backend for this edit (see #98783): only amount/currency are
            // persisted, oldAmount/oldCurrency are never included since there's no real previous value to report.
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 0,
                    currency: CONST.CURRENCY.USD,
                },
            };

            it('returns "set the amount" instead of falling back to the generic "changed the expense"', () => {
                const expectedResult = 'set the amount to $0.00';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is set for the first time and the merchant is also set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldCurrency: CONST.CURRENCY.USD,
                    oldMerchant: '',
                    merchant: 'Taco Bell',
                },
            };

            it('returns "set" for both amount and merchant', () => {
                const expectedResult = 'set the amount to $18.00 and the merchant to "Taco Bell"';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is changed and the description is removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                    newComment: '',
                    oldComment: 'this is for the shuttle',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the amount to $18.00 (previously $12.55)\nremoved the description (previously "this is for the shuttle")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is changed, the description is removed, and category is set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                    newComment: '',
                    oldComment: 'this is for the shuttle',
                    category: 'Benefits',
                    oldCategory: '',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the amount to $18.00 (previously $12.55)\nset the category to "Benefits"\nremoved the description (previously "this is for the shuttle")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when only the rate of a distance expense changes', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '1,234.56 mi @ $0.70 / mi',
                    oldMerchant: '1,234.56 mi @ $0.67 / mi',
                    amount: 86419,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 82716,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            // The backend groups the distance with a thousands separator, so the merchant only matches
            // DISTANCE_MERCHANT once that separator is allowed. Without it the message wrongly says "distance".
            it('says the rate changed even when the distance carries a thousands separator', () => {
                const expectedResult = 'changed the rate to 1,234.56 mi @ $0.70 / mi (previously 1,234.56 mi @ $0.67 / mi), which updated the amount to $864.19 (previously $827.16)';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when only the distance of a distance expense changes', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '2,345.67 mi @ $0.67 / mi',
                    oldMerchant: '1,234.56 mi @ $0.67 / mi',
                    amount: 157159,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 82716,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('says the distance changed', () => {
                const expectedResult = 'changed the distance to 2,345.67 mi @ $0.67 / mi (previously 1,234.56 mi @ $0.67 / mi), which updated the amount to $1,571.59 (previously $827.16)';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount and merchant are changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'Taco Bell',
                    oldMerchant: 'Big Belly',
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the amount to $18.00 (previously $12.55) and the merchant to "Taco Bell" (previously "Big Belly")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount and merchant are changed, the description is removed, and category is set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'Taco Bell',
                    oldMerchant: 'Big Belly',
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                    newComment: '',
                    oldComment: 'this is for the shuttle',
                    category: 'Benefits',
                    oldCategory: '',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult =
                    'changed the amount to $18.00 (previously $12.55) and the merchant to "Taco Bell" (previously "Big Belly")\nset the category to "Benefits"\nremoved the description (previously "this is for the shuttle")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount, comment and merchant are changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'Taco Bell',
                    oldMerchant: 'Big Belly',
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                    newComment: 'I bought it on the way',
                    oldComment: 'from the business trip',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult =
                    'changed the amount to $18.00 (previously $12.55), the description to "I bought it on the way" (previously "from the business trip"), and the merchant to "Taco Bell" (previously "Big Belly")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '',
                    oldMerchant: 'Big Belly',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `removed the merchant (previously "Big Belly")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is changed while the previous merchant was partial', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'KFC',
                    oldMerchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the merchant to "KFC"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is changed while the previous merchant was the default merchant', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'KFC',
                    oldMerchant: CONST.TRANSACTION.DEFAULT_MERCHANT,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the merchant to "KFC"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is cleared to PARTIAL_TRANSACTION_MERCHANT', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    oldMerchant: 'Old Merchant',
                },
            };

            it('returns the correct "removed" text message', () => {
                const expectedResult = `removed the merchant (previously "Old Merchant")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is changed from one valid merchant to another', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: 'New Merchant',
                    oldMerchant: 'Old Merchant',
                },
            };

            it('returns the correct "changed" text message', () => {
                const expectedResult = `changed the merchant to "New Merchant" (previously "Old Merchant")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant and the description are removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '',
                    oldMerchant: 'Big Belly',
                    newComment: '',
                    oldComment: 'mini shore',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `removed the description (previously "mini shore") and the merchant (previously "Big Belly")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant, the category and the description are removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '',
                    oldMerchant: 'Big Belly',
                    newComment: '',
                    oldComment: 'mini shore',
                    category: '',
                    oldCategory: 'Benefits',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `removed the description (previously "mini shore"), the merchant (previously "Big Belly"), and the category (previously "Benefits")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '',
                    merchant: 'Big Belly',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the merchant to "Big Belly"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant and the description are set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '',
                    merchant: 'Big Belly',
                    oldComment: '',
                    newComment: 'mini shore',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the description to "mini shore" and the merchant to "Big Belly"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant, the category and the description are set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '',
                    merchant: 'Big Belly',
                    oldComment: '',
                    newComment: 'mini shore',
                    oldCategory: '',
                    category: 'Benefits',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the description to "mini shore", the merchant to "Big Belly", and the category to "Benefits"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the created date is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    created: '2023-12-27',
                    oldCreated: '2023-12-26',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the date to 2023-12-27 (previously 2023-12-26)';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the date change added back or removed commute distance', () => {
            let environmentURL: string;
            const commuterPolicyID = 'commuterPolicy';
            const commuterPolicy = createMock<Policy>({id: commuterPolicyID});

            beforeAll(async () => {
                environmentURL = await getEnvironmentURL();
            });

            const buildDateChangeAction = (oldCreated: string, created: string, isAddedBack: boolean) => ({
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    created,
                    oldCreated,
                    commuterExclusionChange: {distance: '10.00', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, isAddedBack},
                },
            });

            it('says the new date added the commute back, linking an admin to the workspace distance settings', () => {
                // Given an admin of a workspace that only excludes commutes on weekdays
                jest.mocked(isPolicyAdmin).mockReturnValue(true);

                // When the date change that moved a distance expense onto a weekend is shown
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: buildDateChangeAction('2026-12-11', '2026-12-12', true),
                    policy: commuterPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then it says how much commute distance the new date added back, and links to the setting behind it
                expect(result).toBe(
                    `changed the date to 2026-12-12 (previously 2026-12-11), which added back 10.00 commuter miles based on <a href="${environmentURL}/${ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(commuterPolicyID)}">workspace distance settings</a>`,
                );
            });

            it('says the new date removed the commute, without a link for a member', () => {
                // Given a member, who can't open the workspace distance settings
                jest.mocked(isPolicyAdmin).mockReturnValue(false);

                // When the date change that moved a distance expense back to a weekday is shown
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: buildDateChangeAction('2026-12-12', '2026-12-14', false),
                    policy: commuterPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then it names the settings as plain text
                expect(result).toBe('changed the date to 2026-12-14 (previously 2026-12-12), which removed 10.00 commuter miles based on workspace distance settings');
            });

            it('says the new date added the commute back when the date change also switched the distance rate', () => {
                // Given an admin, and a date change that moved a distance expense onto a weekend that another rate covers,
                // so the server records the new distance and rate together with the date change in one action
                jest.mocked(isPolicyAdmin).mockReturnValue(true);
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        oldMerchant: '20.00 mi @ $0.70 / mi',
                        merchant: '30.00 mi @ $0.95 / mi',
                        oldAmount: 1400,
                        amount: 2850,
                        oldCurrency: CONST.CURRENCY.USD,
                        currency: CONST.CURRENCY.USD,
                        oldCreated: '2026-12-11',
                        created: '2026-12-12',
                        commuterExclusionChange: {distance: '10.00', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, isAddedBack: true},
                    },
                };

                // When that action is shown, which builds its message through the distance path because the rate also changed
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: commuterPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then the date line still says how much commute distance the new date added back, since that explains the new distance
                expect(result).toBe(
                    `changed the distance to 30.00 mi @ $0.95 / mi (previously 20.00 mi @ $0.70 / mi), which updated the amount to $28.50 (previously $14.00)\nchanged the date to 2026-12-12 (previously 2026-12-11), which added back 10.00 commuter miles based on <a href="${environmentURL}/${ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(commuterPolicyID)}">workspace distance settings</a>`,
                );
            });
        });

        describe('when the created date was not changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    created: '2023-12-27',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the expense';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the distance is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '1.00 mi @ $0.70 / mi',
                    merchant: '10.00 mi @ $0.70 / mi',
                    oldAmount: 70,
                    amount: 700,
                    oldCurrency: CONST.CURRENCY.USD,
                    currency: CONST.CURRENCY.USD,
                },
            };

            it('then the message says the distance is changed and shows the new and old merchant and amount', () => {
                const expectedResult = `changed the distance to ${reportAction.originalMessage.merchant} (previously ${reportAction.originalMessage.oldMerchant}), which updated the amount to $7.00 (previously $0.70)`;
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });

            it('uses the current currency for the old amount when oldCurrency is missing', () => {
                const reportActionWithoutOldCurrency = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        oldMerchant: '1.00 km @ €0.70 / km',
                        merchant: '10.00 km @ €0.70 / km',
                        oldAmount: 70,
                        amount: 700,
                        currency: CONST.CURRENCY.EUR,
                    },
                };
                const expectedResult = `changed the distance to ${reportActionWithoutOldCurrency.originalMessage.merchant} (previously ${reportActionWithoutOldCurrency.originalMessage.oldMerchant}), which updated the amount to €7.00 (previously €0.70)`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: reportActionWithoutOldCurrency,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the distance rate is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '56.36 mi @ $0.70 / mi',
                    merchant: '56.36 mi @ $0.99 / mi',
                    oldAmount: 3945,
                    amount: 5580,
                    oldCurrency: CONST.CURRENCY.USD,
                    currency: CONST.CURRENCY.USD,
                },
            };

            it('then the message says the rate is changed and shows the new and old merchant and amount', () => {
                const expectedResult = `changed the rate to ${reportAction.originalMessage.merchant} (previously ${reportAction.originalMessage.oldMerchant}), which updated the amount to $55.80 (previously $39.45)`;
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the date change also changes the distance rate', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '56.36 mi @ $0.70 / mi',
                    merchant: '56.36 mi @ $0.99 / mi',
                    oldAmount: 3945,
                    amount: 5580,
                    oldCurrency: CONST.CURRENCY.USD,
                    currency: CONST.CURRENCY.USD,
                    oldCreated: '2025-06-19',
                    created: '2026-06-19',
                },
            };

            it('then the message reports both the rate change and the date change', () => {
                const expectedResult = `changed the rate to ${reportAction.originalMessage.merchant} (previously ${reportAction.originalMessage.oldMerchant}), which updated the amount to $55.80 (previously $39.45)\nchanged the date to 2026-06-19 (previously 2025-06-19)`;
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });
        });

        describe('when moving an expense', () => {
            it('returns the movedFromOrToReportMessage message when provided', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                };

                const expectedResult = 'moved an expense';

                const movedFromReport = {
                    ...createRandomReport(1, undefined),
                    reportName: '',
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    movedFromReport,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the description is set with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldComment: '',
                    newComment: 'Flight to client meeting',
                    aiGenerated: true,
                },
            };

            it('returns the correct text message with AI attribution when setting description', () => {
                const expectedResult = 'set the description based on past activity to "Flight to client meeting"';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the description is changed with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldComment: 'Old description',
                    newComment: 'New description',
                    aiGenerated: true,
                },
            };

            it('returns the correct text message with AI attribution when changing description', () => {
                const expectedResult = 'changed the description based on past activity to "New description" (previously "Old description")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the description is changed to a URL', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldComment: '<a href="https://old.example.com" target="_blank">https://old.example.com</a>',
                    newComment: '<a href="https://new.example.com" target="_blank">https://new.example.com</a>',
                },
            };

            it('keeps the stored HTML link instead of converting it to Markdown', () => {
                const expectedResult =
                    'changed the description to "<a href="https://new.example.com" target="_blank">https://new.example.com</a>" (previously "<a href="https://old.example.com" target="_blank">https://old.example.com</a>")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                    source: CONST.CATEGORY_SOURCE.AI,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with AI attribution', () => {
                const expectedResult = `changed the category based on past activity to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed with MCC attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                    source: CONST.CATEGORY_SOURCE.MCC,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with MCC attribution for non-admin', () => {
                const expectedResult = `changed the category based on workspace rule to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct workspace rules link for admin', () => {
                // The shouldConvertToLowercase: !source parameter prevents buildMessageFragmentForValue
                // from calling .toLowerCase() on the entire HTML anchor tag, which would corrupt
                // the policyID in the href attribute and cause navigation to fail.

                const mockPolicy: Policy = {
                    id: 'AbC123XyZ789', // Mixed case to verify exact preservation
                    name: 'Test Policy',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: 'USD',
                };

                jest.mocked(isPolicyAdmin).mockReturnValue(true);

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: mockPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Verify the policyID in the URL exactly matches the policy.id (case-preserved)
                expect(result).toContain(`workspaces/${mockPolicy.id}/rules`);
                expect(result).toContain('href=');
                expect(result).toContain('workspace rules</a>');
            });
        });

        describe('when the category is set with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: '',
                    source: CONST.CATEGORY_SOURCE.AI,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with AI attribution', () => {
                const expectedResult = `set the category based on past activity to "Travel"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed from Uncategorized with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: '6403 Travel - Member Services',
                    oldCategory: 'Uncategorized',
                    source: CONST.CATEGORY_SOURCE.AI,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message without showing previously uncategorized', () => {
                const expectedResult = `set the category based on past activity to "6403 Travel - Member Services"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is cleared from Uncategorized (both missing)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: '',
                    oldCategory: 'Uncategorized',
                } as OriginalMessageModifiedExpense,
            };

            it('returns the generic changed expense message since no meaningful change occurred', () => {
                const expectedResult = `changed the expense`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is removed with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: '',
                    oldCategory: 'Travel',
                    source: CONST.CATEGORY_SOURCE.AI,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with AI attribution', () => {
                const expectedResult = `removed the category based on past activity (previously "Travel")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when policy rules modify an expense', () => {
            let environmentURL: string;
            const policyRulesPolicyId = '1234';

            beforeAll(async () => {
                environmentURL = await getEnvironmentURL();
            });

            const policyRulesPolicy = createMock<Policy>({id: policyRulesPolicyId, areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE});

            beforeEach(() => {
                // Default: current user has policy rule access (admin + rules enabled), so link points to workspace rules
                jest.mocked(isPolicyAdmin).mockReturnValue(true);
            });

            it('returns the correct text message with multiple overrides', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            category: 'Travel',
                            merchant: "McDonald's",
                            billable: true,
                            reimbursable: true,
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `marked the expense as "billable", marked the expense as "reimbursable", set the category to "Travel", and merchant to "McDonald's" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct text message when a rule set the amount', () => {
                // Given a modified expense action for a rule that set the amount, which the backend sends already formatted
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            amount: '$10.00',
                        },
                    } as OriginalMessageModifiedExpense,
                };

                // When the message is built
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then the amount reads like any other field the rule set, rather than crashing on a missing label
                const expectedResult = `set the amount to "$10.00" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('drops a field it has no label for instead of throwing', () => {
                // Given a rule that set a field this version has no label for, such as the vendor
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            merchant: "McDonald's",
                            vendorID: '42',
                        },
                    } as OriginalMessageModifiedExpense,
                };

                // When the message is built
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then only the fields with a label are listed, because an unlabelled one used to crash the report
                const expectedResult = `set the merchant to "McDonald's" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct text message with tax rate overrides', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            tax: {
                                // eslint-disable-next-line hosted/naming-convention
                                field_id_TAX: {
                                    externalID: '',
                                    name: 'New Tax Rate',
                                    value: '10',
                                },
                            },
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `set the tax rate to "New Tax Rate" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('does not throw when tax override is missing field_id_TAX', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: createMock<OriginalMessageModifiedExpense>({
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            tax: {},
                        },
                    }),
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `set the tax rate to "" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;
                expect(result).toEqual(expectedResult);
            });

            it('returns the correct text message with two overrides', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            category: 'Travel',
                            merchant: "McDonald's",
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `set the category to "Travel" and merchant to "McDonald's" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct text message with a single override', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            billable: true,
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `marked the expense as "billable" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct text message with boolean overrides', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: '1234',
                        policyRulesModifiedFields: {
                            reimbursable: true,
                            billable: true,
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                const expectedResult = `marked the expense as "reimbursable" and marked the expense as "billable" via <a href="${environmentURL}/workspaces/1234/rules">workspace rules</a>`;

                expect(result).toEqual(expectedResult);
            });

            it('shows the full vendor name and the help link when a rule sets a vendor before the workspace loads', () => {
                // Given a non-admin viewer, no loaded policy, and a rule that set a vendor whose name has angle brackets
                jest.mocked(isPolicyAdmin).mockReturnValue(false);
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: policyRulesPolicyId,
                        policyRulesModifiedFields: {
                            vendor: {externalID: 'v-acme-west', name: 'Acme <West>'},
                        },
                    } as OriginalMessageModifiedExpense,
                };

                // When the message is built without a policy
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Then the persisted full name is shown (escaped) and the link goes to the help page
                expect(result).toContain('set the vendor to "Acme &lt;West&gt;"');
                expect(result).toContain(CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL);
            });

            it('returns the correct text message with help link for non-admin', () => {
                jest.mocked(isPolicyAdmin).mockReturnValue(false);

                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        policyID: policyRulesPolicyId,
                        policyRulesModifiedFields: {
                            category: 'Travel',
                            merchant: "McDonald's",
                        },
                    } as OriginalMessageModifiedExpense,
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyRulesPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toContain(CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL);
                expect(result).toContain('workspace rules</a>');
                expect(result).toContain('set the category to "Travel" and merchant to "McDonald\'s"');
            });
        });

        describe('when the category is changed without source (backward compatibility)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message without attribution', () => {
                const expectedResult = `changed the category to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed with manual source', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                    source: CONST.CATEGORY_SOURCE.MANUAL,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message without attribution', () => {
                const expectedResult = `changed the category to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });
    });

    describe('getForReportAction', () => {
        describe('when the amount is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `changed the amount to $18.00 (previously $12.55)`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the same message when a valid policy is provided (policy does not affect amount changes)', () => {
                const expectedResult = `changed the amount to $18.00 (previously $12.55)`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: {
                        id: '123',
                        name: 'My Workspace',
                        role: CONST.POLICY.ROLE.ADMIN,
                        type: CONST.POLICY.TYPE.TEAM,
                        owner: 'test@example.com',
                        outputCurrency: CONST.CURRENCY.USD,
                    },
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is set for the first time (oldAmount absent, e.g. receipt still scanning)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldCurrency: CONST.CURRENCY.USD,
                },
            };

            it('returns "set the amount" instead of "changed the amount"', () => {
                const expectedResult = 'set the amount to $18.00';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the amount is set for the first time and then changed', () => {
            it('returns "set" for the first edit (oldAmount absent)', () => {
                const firstEditAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        amount: 1800,
                        currency: CONST.CURRENCY.USD,
                        oldCurrency: CONST.CURRENCY.USD,
                    },
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: firstEditAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('set the amount to $18.00');
            });

            it('returns "changed" for the second edit (oldAmount present)', () => {
                const secondEditAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        amount: 2500,
                        currency: CONST.CURRENCY.USD,
                        oldAmount: 1800,
                        oldCurrency: CONST.CURRENCY.USD,
                    },
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction: secondEditAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual('changed the amount to $25.00 (previously $18.00)');
            });
        });

        describe('when the amount is changed and the description is removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    amount: 1800,
                    currency: CONST.CURRENCY.USD,
                    oldAmount: 1255,
                    oldCurrency: CONST.CURRENCY.USD,
                    newComment: '',
                    oldComment: 'this is for the shuttle',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = 'changed the amount to $18.00 (previously $12.55)\nremoved the description (previously "this is for the shuttle")';

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is set', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '',
                    merchant: 'Big Belly',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `set the merchant to "Big Belly"`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the merchant is removed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    merchant: '',
                    oldMerchant: 'Big Belly',
                },
            };

            it('returns the correct text message', () => {
                const expectedResult = `removed the merchant (previously "Big Belly")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message', () => {
                const expectedResult = `changed the category to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the same message when a valid policy is provided (policy does not affect non-attributed category changes)', () => {
                const expectedResult = `changed the category to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: {
                        id: '123',
                        name: 'My Workspace',
                        role: CONST.POLICY.ROLE.ADMIN,
                        type: CONST.POLICY.TYPE.TEAM,
                        owner: 'test@example.com',
                        outputCurrency: CONST.CURRENCY.USD,
                    },
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed with AI attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                    source: CONST.CATEGORY_SOURCE.AI,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with AI attribution', () => {
                const expectedResult = `changed the category based on past activity to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the same AI-attributed message when a valid policy is provided (policy does not affect AI attribution)', () => {
                const expectedResult = `changed the category based on past activity to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: {
                        id: '123',
                        name: 'My Workspace',
                        role: CONST.POLICY.ROLE.ADMIN,
                        type: CONST.POLICY.TYPE.TEAM,
                        owner: 'test@example.com',
                        outputCurrency: CONST.CURRENCY.USD,
                    },
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the category is changed with MCC attribution', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    category: 'Travel',
                    oldCategory: 'Food',
                    source: CONST.CATEGORY_SOURCE.MCC,
                } as OriginalMessageModifiedExpense,
            };

            it('returns the correct text message with MCC attribution for non-admin (no policy)', () => {
                const expectedResult = `changed the category based on workspace rule to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the non-admin MCC message when a valid policy is provided but user is not an admin', () => {
                jest.mocked(isPolicyAdmin).mockReturnValue(false);

                const expectedResult = `changed the category based on workspace rule to "Travel" (previously "Food")`;

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: {
                        id: '123',
                        name: 'My Workspace',
                        role: CONST.POLICY.ROLE.USER,
                        type: CONST.POLICY.TYPE.TEAM,
                        owner: 'owner@example.com',
                        outputCurrency: CONST.CURRENCY.USD,
                    },
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                expect(result).toEqual(expectedResult);
            });

            it('returns the correct workspace rules link for admin', () => {
                const mockPolicy: Policy = {
                    id: 'AbC123XyZ789',
                    name: 'Test Policy',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: 'USD',
                };

                jest.mocked(isPolicyAdmin).mockReturnValue(true);

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: mockPolicy,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });

                // Verify the policyID in the URL exactly matches the policy.id (case-preserved)
                expect(result).toContain(`workspaces/${mockPolicy.id}/rules`);
                expect(result).toContain('href=');
                expect(result).toContain('workspace rules</a>');
            });
        });

        describe('when the distance is changed', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldMerchant: '1.00 mi @ $0.70 / mi',
                    merchant: '10.00 mi @ $0.70 / mi',
                    oldAmount: 70,
                    amount: 700,
                    oldCurrency: CONST.CURRENCY.USD,
                    currency: CONST.CURRENCY.USD,
                },
            };

            it('then the message says the distance is changed and shows the new and old merchant and amount', () => {
                const expectedResult = `changed the distance to ${reportAction.originalMessage.merchant} (previously ${reportAction.originalMessage.oldMerchant}), which updated the amount to $7.00 (previously $0.70)`;
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });
        });

        describe('when moving an expense', () => {
            it('returns the movedFromOrToReportMessage message when provided', () => {
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                };

                const expectedResult = 'moved an expense';

                const movedFromReport = {
                    ...createRandomReport(1, undefined),
                    reportName: '',
                };

                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    movedFromReport,
                    policy: undefined,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: 'test@example.com',
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual(expectedResult);
            });
        });

        it('returns the movedFromReport message unchanged when a policy is provided (policy does not affect the movedFrom path)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            };

            const movedFromReport = {
                ...createRandomReport(1, undefined),
                reportName: 'Some Report',
            };

            const policy: Policy = {
                id: '123',
                name: 'My Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: CURRENT_USER_LOGIN,
                outputCurrency: CONST.CURRENCY.USD,
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                movedFromReport,
                policy,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });
            const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromReport', 'Some Report');
            expect(result).toEqual(expectedResult);
        });

        it('returns "moved from personal space to workspaceName" using the policy name when moving to a policy expense chat with a valid policy', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            };

            const movedToReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyName: 'Old Workspace Name',
            };

            const policy: Policy = {
                id: '123',
                name: 'My Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: CURRENT_USER_LOGIN,
                outputCurrency: CONST.CURRENCY.USD,
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                movedToReport,
                policy,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });
            const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', movedToReport.reportName, policy.name);
            expect(result).toEqual(expectedResult);
        });

        it('returns "moved from personal space to workspaceName" using the report policyName when no policy object is provided', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            };

            const movedToReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyName: 'Report Workspace',
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                movedToReport,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });
            const expectedResult = translate(CONST.LOCALES.EN as 'en', 'iou.movedFromPersonalSpace', movedToReport.reportName, movedToReport.policyName);
            expect(result).toEqual(expectedResult);
        });
    });

    describe('when the report action is not a modified expense action', () => {
        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        };

        it('returns an empty string', () => {
            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual('');
        });

        it('returns an empty string even when a valid policy is provided', () => {
            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: CONST.CURRENCY.USD,
                },
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual('');
        });
    });

    describe('when there are no changes in the original message', () => {
        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            originalMessage: {},
        };

        it('returns the generic changed expense message', () => {
            const expectedResult = 'changed the expense';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });

        it('returns the generic changed expense message even when a valid policy is provided', () => {
            const expectedResult = 'changed the expense';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: CONST.CURRENCY.USD,
                },
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });
    });

    describe('when the billable field is changed', () => {
        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            originalMessage: {
                oldBillable: 'nonBillable',
                billable: 'billable',
            },
        };

        it('returns the correct translated text message', () => {
            const expectedResult = 'changed the expense to "billable" (previously "non-billable")';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });

        it.each([
            {oldValue: 'false', newValue: 'true', previous: 'non-billable', current: 'billable'},
            {oldValue: 'true', newValue: 'false', previous: 'billable', current: 'non-billable'},
            {oldValue: false, newValue: true, previous: 'non-billable', current: 'billable'},
            {oldValue: true, newValue: false, previous: 'billable', current: 'non-billable'},
            {oldValue: 'non-billable', newValue: 'billable', previous: 'non-billable', current: 'billable'},
            {oldValue: 'billable', newValue: 'non-billable', previous: 'billable', current: 'non-billable'},
            {oldValue: false, newValue: 'billable', previous: 'non-billable', current: 'billable'},
            {oldValue: 'billable', newValue: false, previous: 'billable', current: 'non-billable'},
            {oldValue: 'non-billable', newValue: true, previous: 'non-billable', current: 'billable'},
            {oldValue: 'true', newValue: 'non-billable', previous: 'billable', current: 'non-billable'},
        ])('formats billable changes saved as $oldValue and $newValue', ({oldValue, newValue, previous, current}) => {
            // Given expense history can contain status words, string booleans, or booleans
            const action = {...reportAction, originalMessage: {oldBillable: oldValue, billable: newValue}};

            // When the saved change is shown in the expense history
            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction: action,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            // Then both statuses match the underlying change regardless of how they were saved
            expect(result).toBe(`changed the expense to "${current}" (previously "${previous}")`);
        });

        it('returns the same message when a valid policy is provided (policy does not affect billable changes)', () => {
            const expectedResult = 'changed the expense to "billable" (previously "non-billable")';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: CONST.CURRENCY.USD,
                },
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });
    });

    describe('when the reimbursable field is changed', () => {
        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            originalMessage: {
                oldReimbursable: 'reimbursable',
                reimbursable: 'nonReimbursable',
            },
        };

        it('returns the correct translated text message', () => {
            const expectedResult = 'changed the expense to "non-reimbursable" (previously "reimbursable")';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });

        it.each([
            {oldValue: 'false', newValue: 'true', previous: 'non-reimbursable', current: 'reimbursable'},
            {oldValue: 'true', newValue: 'false', previous: 'reimbursable', current: 'non-reimbursable'},
            {oldValue: false, newValue: true, previous: 'non-reimbursable', current: 'reimbursable'},
            {oldValue: true, newValue: false, previous: 'reimbursable', current: 'non-reimbursable'},
            {oldValue: 'non-reimbursable', newValue: 'reimbursable', previous: 'non-reimbursable', current: 'reimbursable'},
            {oldValue: 'reimbursable', newValue: 'non-reimbursable', previous: 'reimbursable', current: 'non-reimbursable'},
            {oldValue: false, newValue: 'reimbursable', previous: 'non-reimbursable', current: 'reimbursable'},
            {oldValue: 'reimbursable', newValue: false, previous: 'reimbursable', current: 'non-reimbursable'},
            {oldValue: 'non-reimbursable', newValue: true, previous: 'non-reimbursable', current: 'reimbursable'},
            {oldValue: 'true', newValue: 'non-reimbursable', previous: 'reimbursable', current: 'non-reimbursable'},
        ])('formats reimbursable changes saved as $oldValue and $newValue', ({oldValue, newValue, previous, current}) => {
            // Given expense history can contain status words, string booleans, or booleans
            const action = {...reportAction, originalMessage: {oldReimbursable: oldValue, reimbursable: newValue}};

            // When the saved change is shown in the expense history
            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction: action,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            // Then both statuses match the underlying change regardless of how they were saved
            expect(result).toBe(`changed the expense to "${current}" (previously "${previous}")`);
        });

        it('returns the same message when a valid policy is provided (policy does not affect reimbursable changes)', () => {
            const expectedResult = 'changed the expense to "non-reimbursable" (previously "reimbursable")';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: CONST.CURRENCY.USD,
                },
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });
    });

    describe('when there are no changes but aiGenerated is true', () => {
        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            originalMessage: {aiGenerated: true},
        };

        it('returns the AI-attributed message', () => {
            const expectedResult = 'changed the expense based on past activity';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });

        it('returns the same AI-attributed message when a valid policy is provided', () => {
            const expectedResult = 'changed the expense based on past activity';

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: {
                    id: '123',
                    name: 'My Workspace',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    owner: 'test@example.com',
                    outputCurrency: CONST.CURRENCY.USD,
                },
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: 'test@example.com',
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual(expectedResult);
        });
    });

    describe('when attendees are changed', () => {
        it('returns the correct message with old and new attendees in the right order', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldAttendees: [{email: 'alice@example.com', displayName: 'Alice', avatarUrl: ''}],
                    newAttendees: [
                        {email: 'alice@example.com', displayName: 'Alice', avatarUrl: ''},
                        {email: 'bob@example.com', displayName: 'Bob', avatarUrl: ''},
                    ],
                },
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual('changed the attendees to Alice, Bob (previously Alice)');
        });

        it('returns "set" message when attendees are added from empty', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldAttendees: [],
                    newAttendees: [{email: 'alice@example.com', displayName: 'Alice', avatarUrl: ''}],
                },
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual('set the attendees to Alice');
        });

        it('returns "removed" message when attendees are cleared', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldAttendees: [{email: 'alice@example.com', displayName: 'Alice', avatarUrl: ''}],
                    newAttendees: [],
                },
            };

            const result = getForReportAction({
                convertToDisplayString,
                translate: translateLocal,
                reportAction,
                policy: undefined,
                policyTags: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                movedFromReportName: undefined,
            });

            expect(result).toEqual('removed the attendees (previously Alice)');
        });
    });

    describe('vendor changes', () => {
        // QBO policy with two named vendors used by the resolver. No `config` block — the resolver
        // must look up vendors regardless of the workspace's current export mode so historical
        // chat entries keep rendering the vendor name after an admin switches export modes away
        // from CC/DC. The fourth case below omits a vendor from the list to exercise the
        // externalID fallback path.
        const policyWithVendors = createMock<Policy>({
            id: 'p-1',
            name: 'My Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: 'test@example.com',
            outputCurrency: CONST.CURRENCY.USD,
            connections: {
                quickbooksOnline: {
                    data: {
                        vendors: [
                            {id: 'v-acme', name: 'Acme', currency: 'USD', email: ''},
                            {id: 'v-office', name: 'Office Supplies', currency: 'USD', email: ''},
                        ],
                    },
                },
            },
        });

        describe('when the vendor is set for the first time (oldVendor key stripped by Onyx null-merge)', () => {
            // Onyx merges with `shouldRemoveNestedNulls: true`, so the optimistic
            // `oldVendor: null` we write is stripped from storage. The rendered action
            // must still treat the missing key as a "set" rather than falling back to
            // the generic "changed the expense" message.
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    vendor: {externalID: 'v-acme', wasManuallySet: true},
                },
            };

            it('renders "set the vendor to X"', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithVendors,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual('set the vendor to "Acme"');
            });
        });

        describe('when the vendor is changed from one to another', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldVendor: {externalID: 'v-acme', wasManuallySet: false},
                    vendor: {externalID: 'v-office', wasManuallySet: true},
                },
            };

            it('renders "changed the vendor to Y (previously X)"', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithVendors,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual('changed the vendor to "Office Supplies" (previously "Acme")');
            });
        });

        describe('when the vendor is removed (vendor key stripped by Onyx null-merge)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    oldVendor: {externalID: 'v-acme', wasManuallySet: true},
                },
            };

            it('renders "removed the vendor X"', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithVendors,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual('removed the vendor (previously "Acme")');
            });
        });

        describe('when the vendor is set to an ID no longer in the QBO vendor list (e.g. deleted from QBO)', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    vendor: {externalID: 'v-deleted', wasManuallySet: false},
                },
            };

            it('falls back to rendering the externalID so the fragment still identifies which vendor was set', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithVendors,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual('set the vendor to "v-deleted"');
            });
        });

        describe('when the vendor is no longer in the list but a display name was persisted on the action', () => {
            const reportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                originalMessage: {
                    vendor: {externalID: 'v-deleted', name: 'Amazon', wasManuallySet: false},
                },
            };

            it('renders the persisted name instead of the raw externalID', () => {
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithVendors,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                expect(result).toEqual('set the vendor to "Amazon"');
            });
        });

        describe('Xero vendor changes (R4)', () => {
            // Xero policy with two named supplier contacts. The resolver reads
            // `connections.xero.data.contacts` (keyed Record).
            const policyWithXeroSuppliers = createMock<Policy>({
                id: 'p-1',
                name: 'My Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: 'test@example.com',
                outputCurrency: CONST.CURRENCY.USD,
                connections: {
                    xero: {
                        config: {isConfigured: true},
                        data: {
                            contacts: {
                                xcAcme: {id: 'xcAcme', name: 'Acme Xero', email: 'acme@example.com'},
                                xcOffice: {id: 'xcOffice', name: 'Office Supplies Xero', email: 'office@example.com'},
                            },
                        },
                    },
                },
            });

            it('renders "set the vendor to X" for a Xero workspace when the vendor is set for the first time', () => {
                // Given a Xero expense whose vendor is set for the first time
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        vendor: {externalID: 'xcAcme', wasManuallySet: true},
                    },
                };
                // When the modified expense message is built
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithXeroSuppliers,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                // Then it says "vendor" like every other integration
                expect(result).toEqual('set the vendor to "Acme Xero"');
            });

            it('renders "changed the vendor to Y (previously X)" when the vendor is changed on a Xero workspace', () => {
                // Given a Xero expense whose vendor is changed from one contact to another
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        oldVendor: {externalID: 'xcAcme', wasManuallySet: false},
                        vendor: {externalID: 'xcOffice', wasManuallySet: true},
                    },
                };
                // When the modified expense message is built
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithXeroSuppliers,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                // Then it says "vendor" like every other integration
                expect(result).toEqual('changed the vendor to "Office Supplies Xero" (previously "Acme Xero")');
            });

            it('falls back to rendering the externalID for a Xero vendor no longer in the contacts list', () => {
                // Given a Xero expense whose vendor was removed from the synced contacts
                const reportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    originalMessage: {
                        vendor: {externalID: 'xcDeleted', wasManuallySet: false},
                    },
                };
                // When the modified expense message is built
                const result = getForReportAction({
                    convertToDisplayString,
                    translate: translateLocal,
                    reportAction,
                    policy: policyWithXeroSuppliers,
                    policyTags: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    movedFromReportName: undefined,
                });
                // Then it shows the externalID under the "vendor" wording
                expect(result).toEqual('set the vendor to "xcDeleted"');
            });
        });
    });
});
