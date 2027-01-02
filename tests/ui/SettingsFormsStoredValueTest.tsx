import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import * as API from '@libs/API';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {buildSpendRuleAST} from '@libs/SpendRulesUtils';

import DomainGroupEditNamePage from '@pages/domain/Groups/DomainGroupEditNamePage';
import DynamicEditNamePage from '@pages/settings/Agents/Fields/DynamicEditNamePage';
import DynamicEditPromptPage from '@pages/settings/Agents/Fields/DynamicEditPromptPage';
import StatusPage from '@pages/settings/Profile/CustomStatus/StatusPage';
import DisplayNamePage from '@pages/settings/Profile/DisplayNamePage';
import EditBankAccountNicknamePage from '@pages/settings/Wallet/EditBankAccountNicknamePage';
import PersonalCardEditNamePage from '@pages/settings/Wallet/PersonalCardEditNamePage';
import SageIntacctEditUserDimensionsPage from '@pages/workspace/accounting/intacct/import/SageIntacctEditUserDimensionsPage';
import NetSuiteCustomFormIDPage from '@pages/workspace/accounting/netsuite/advanced/NetSuiteCustomFormIDPage';
import NetSuiteImportCustomFieldEdit from '@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldEdit';
import CategoryGLCodePage from '@pages/workspace/categories/CategoryGLCodePage';
import CategoryPayrollCodePage from '@pages/workspace/categories/CategoryPayrollCodePage';
import DynamicCategoryDescriptionHintPage from '@pages/workspace/categories/DynamicCategoryDescriptionHintPage';
import DynamicCategoryFlagAmountsOverPage from '@pages/workspace/categories/DynamicCategoryFlagAmountsOverPage';
import WorkspaceCompanyCardEditCardNamePage from '@pages/workspace/companyCards/WorkspaceCompanyCardEditCardNamePage';
import CompanyCardTransactionStartDatePage from '@pages/workspace/companyCards/WorkspaceCompanyCardEditTransactionStartDatePage';
import WorkspaceCompanyCardsSettingsFeedNamePage from '@pages/workspace/companyCards/WorkspaceCompanyCardsSettingsFeedNamePage';
import WorkspaceCompanyCardStatementCloseDatePage from '@pages/workspace/companyCards/WorkspaceCompanyCardStatementCloseDatePage';
import PolicyCommuterExclusionsPage from '@pages/workspace/distanceRates/PolicyCommuterExclusionsPage';
import PolicyDistanceRateDateEditPage from '@pages/workspace/distanceRates/PolicyDistanceRateDateEditPage';
import PolicyDistanceRateEditPage from '@pages/workspace/distanceRates/PolicyDistanceRateEditPage';
import PolicyDistanceRateNameEditPage from '@pages/workspace/distanceRates/PolicyDistanceRateNameEditPage';
import PolicyDistanceRateTaxReclaimableEditPage from '@pages/workspace/distanceRates/PolicyDistanceRateTaxReclaimableEditPage';
import DynamicExpensifyCardLimitPage from '@pages/workspace/expensifyCard/DynamicExpensifyCardLimitPage';
import DynamicExpensifyCardLimitTypePage from '@pages/workspace/expensifyCard/DynamicExpensifyCardLimitTypePage';
import DynamicExpensifyCardNamePage from '@pages/workspace/expensifyCard/DynamicExpensifyCardNamePage';
import WorkspaceInvoicingDetailsName from '@pages/workspace/invoices/WorkspaceInvoicingDetailsName';
import WorkspaceInvoicingDetailsWebsite from '@pages/workspace/invoices/WorkspaceInvoicingDetailsWebsite';
import WorkspaceMemberCustomFieldPage from '@pages/workspace/members/WorkspaceMemberCustomFieldPage';
import EditPerDiemAmountPage from '@pages/workspace/perDiem/EditPerDiemAmountPage';
import EditPerDiemDestinationPage from '@pages/workspace/perDiem/EditPerDiemDestinationPage';
import EditPerDiemSubratePage from '@pages/workspace/perDiem/EditPerDiemSubratePage';
import ReportFieldsInitialValuePage from '@pages/workspace/reports/ReportFieldsInitialValuePage';
import ReportsDefaultTitle from '@pages/workspace/reports/ReportsDefaultTitle';
import EditAgentRulePage from '@pages/workspace/rules/AgentRules/EditAgentRulePage';
import EditMerchantTypeRulePage from '@pages/workspace/rules/MerchantTypeRules/EditMerchantTypeRulePage';
import RulesAutoApproveReportsUnderPage from '@pages/workspace/rules/RulesAutoApproveReportsUnderPage';
import RulesAutoPayReportsUnderPage from '@pages/workspace/rules/RulesAutoPayReportsUnderPage';
import RulesCustomPage from '@pages/workspace/rules/RulesCustomPage';
import RulesItemizedReceiptRequiredAmountPage from '@pages/workspace/rules/RulesItemizedReceiptRequiredAmountPage';
import RulesMaxExpenseAgePage from '@pages/workspace/rules/RulesMaxExpenseAgePage';
import RulesMaxExpenseAmountPage from '@pages/workspace/rules/RulesMaxExpenseAmountPage';
import RulesProhibitedDefaultPage from '@pages/workspace/rules/RulesProhibitedDefaultPage';
import RulesRandomReportAuditPage from '@pages/workspace/rules/RulesRandomReportAuditPage';
import RulesReceiptRequiredAmountPage from '@pages/workspace/rules/RulesReceiptRequiredAmountPage';
import RulesRequireFieldsPage from '@pages/workspace/rules/RulesRequireFieldsPage';
import RulesRequireReceiptsPage from '@pages/workspace/rules/RulesRequireReceiptsPage';
import EditSpendRulePage from '@pages/workspace/rules/SpendRules/EditSpendRulePage';
import DynamicTagGLCodePage from '@pages/workspace/tags/DynamicTagGLCodePage';
import DynamicWorkspaceEditTagsPage from '@pages/workspace/tags/DynamicWorkspaceEditTagsPage';
import NamePage from '@pages/workspace/taxes/NamePage';
import WorkspaceTaxesSettingsCustomTaxName from '@pages/workspace/taxes/WorkspaceTaxesSettingsCustomTaxName';
import WorkspaceTimeTrackingDefaultRatePage from '@pages/workspace/timeTracking/WorkspaceTimeTrackingDefaultRatePage';
import WorkspaceTravelBillingMonthlyLimitPage from '@pages/workspace/travel/WorkspaceTravelBillingMonthlyLimitPage';
import WorkspaceNamePage from '@pages/workspace/WorkspaceNamePage';
import WorkspaceOfficeLocationEditPage from '@pages/workspace/WorkspaceOfficeLocationEditPage';
import WorkspaceOverviewAddressPage from '@pages/workspace/WorkspaceOverviewAddressPage';
import WorkspaceOverviewClientIDPage from '@pages/workspace/WorkspaceOverviewClientIDPage';
import WorkspaceOverviewDescriptionPage from '@pages/workspace/WorkspaceOverviewDescriptionPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import {PortalProvider} from '@gorhom/portal';
import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The access checks are not what these tests are about, and they would hide a page whose workspace has only partly loaded
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

// A date is picked in a calendar, which these tests replace with typing
jest.mock('@components/DatePicker', () => {
    const {TextInput} = jest.requireActual<{TextInput: ComponentType<{accessibilityLabel: string; value?: string; onChangeText?: (value: string) => void}>}>('react-native');
    return ({label, value, onInputChange}: {label: string; value?: string; onInputChange?: (value: string) => void}) => (
        <TextInput
            accessibilityLabel={label}
            value={value}
            onChangeText={onInputChange}
        />
    );
});

// Jest can't build the HTML hint of the default report title page
jest.mock('@components/RenderHTML', () => () => null);

TestHelper.setupGlobalFetchMock();

const closeForm = jest.fn();
jest.spyOn(Navigation, 'goBack').mockImplementation(closeForm);
jest.spyOn(Navigation, 'dismissModal').mockImplementation(closeForm);
const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

const POLICY_ID = 'ABC123';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`;
const CATEGORIES_KEY = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`;
const FUND_ID = 77;
const CARD_ID = '55';
const CARDS_KEY = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${FUND_ID}_${CONST.EXPENSIFY_CARD.BANK}`;
const VISA = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const VISA_FEED = `${VISA}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${FUND_ID}`;
const AGENT_ACCOUNT_ID = 900;
const MEMBER_ACCOUNT_ID = 1;
const MEMBER_LOGIN = 'test@user.com';
const BANK_ACCOUNT_ID = '7';
const FIELD_ID = 'field_cost_center';

const GL_CODE = 'GL Code';
const PAYROLL_CODE = 'Payroll Code';

type StoredData = Record<string, unknown>;

type FormCase = {
    name: string;

    // The pages have different route types, and the test only passes their params through
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Page: ComponentType<any>;

    params?: Record<string, unknown>;

    /** What the device has before the page's data arrives, on top of the light copy of the workspace */
    before?: StoredData;

    /** What the server stores */
    after: StoredData;
};

const category = (fields: StoredData) => ({
    [CATEGORIES_KEY]: {Travel: {name: 'Travel', enabled: true, ...fields}},
});
const policy = (fields: StoredData) => ({[POLICY_KEY]: fields});
const card = (nameValuePairs: StoredData) => ({
    [CARDS_KEY]: {
        [CARD_ID]: {
            cardID: Number(CARD_ID),
            accountID: MEMBER_ACCOUNT_ID,
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            bank: CONST.EXPENSIFY_CARD.BANK,
            nameValuePairs,
        },
    },
});
const taxes = (name: string) => ({
    taxRates: {name, taxes: {TAX1: {name: 'Tax Rate 1', value: '5%'}}},
});
const reportField = (defaultValue: string) => ({
    fieldList: {
        [`expensify_${FIELD_ID}`]: {
            fieldID: FIELD_ID,
            name: 'Cost center',
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            target: CONST.REPORT_FIELD_TARGETS.EXPENSE,
            defaultValue,
            values: [],
            disabledOptions: [],
        },
    },
});
const title = (defaultValue: string) => ({
    fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {defaultValue}},
});

const tag = (fields: StoredData) => ({
    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`]: {Region: {name: 'Region', orderWeight: 0, required: false, tags: {North: {name: 'North', enabled: true, ...fields}}}},
});
const distanceRate = (attributes: StoredData, rate: StoredData = {}) =>
    policy({
        customUnits: {
            UNIT1: {
                customUnitID: 'UNIT1',
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                rates: {RATE1: {customUnitRateID: 'RATE1', name: 'Default', rate: 100, currency: CONST.CURRENCY.USD, attributes, ...rate}},
            },
        },
    });
const companyCard = (fields: StoredData) => ({
    [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${FUND_ID}_${VISA}`]: {
        [CARD_ID]: {cardID: Number(CARD_ID), accountID: MEMBER_ACCOUNT_ID, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: VISA, ...fields},
    },
});
const address = policy({address: {addressStreet: '1 Main Street', addressStreet2: '', city: 'Boston', state: 'MA', zipCode: '02101', country: 'US'}});

const cardFeed = (settings: StoredData, nickname?: string) => ({
    [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${FUND_ID}`]: {
        settings: {companyCards: {[VISA]: {liabilityType: 'corporate', preferredPolicy: POLICY_ID, ...settings}}, companyCardNicknames: {[VISA]: nickname}},
    },
    [`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${POLICY_ID}`]: VISA_FEED,
});
const travelLimit = (fields: StoredData) => ({
    [`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${FUND_ID}`]: {[CONST.TRAVEL.PROGRAM_TRAVEL_US]: {linkedPolicyIDs: [POLICY_ID], ...fields}},
});
const perDiem = (name: string, subRate: string) =>
    policy({
        customUnits: {
            U: {
                customUnitID: 'U',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                rates: {R: {customUnitRateID: 'R', name, currency: CONST.CURRENCY.USD, subRates: [{id: 'S', name: subRate, rate: 1500}]}},
            },
        },
    });
const customList = (transactionFieldID: string) =>
    policy({connections: {netsuite: {options: {config: {syncOptions: {customLists: [{listName: 'Region', internalID: '1', transactionFieldID, mapping: 'TAG'}]}}}}}});
const agentRule = (prompt: string) => policy({rules: {agentRules: {RULE1: {prompt, created: '2026-01-01 00:00:00'}}}});
const person = (details: StoredData) => ({
    [ONYXKEYS.SESSION]: {accountID: MEMBER_ACCOUNT_ID},
    [ONYXKEYS.IS_LOADING_APP]: false,
    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[MEMBER_ACCOUNT_ID]: {accountID: MEMBER_ACCOUNT_ID, ...details}},
});
const spendRule = (maxAmount: string) => ({
    [`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${FUND_ID}`]: {
        cardRules: {
            RULE1: buildSpendRuleAST({
                cardIDs: [CARD_ID],
                restrictionAction: CONST.SPEND_RULES.ACTION.ALLOW,
                merchantNames: [],
                merchantMatchTypes: [],
                categories: [],
                currencies: [],
                maxAmount,
            }),
        },
    },
});
const dimension = (mapping: string) => policy({connections: {intacct: {config: {mappings: {dimensions: [{dimension: 'Region', mapping}]}}}}});

const forms: FormCase[] = [
    {name: 'default report title that has only the fallback', Page: ReportsDefaultTitle, after: policy(title('{report:type} {report:startdate} {report:id}'))},
    {
        name: 'default hourly rate',
        Page: WorkspaceTimeTrackingDefaultRatePage,
        before: policy({units: {time: {enabled: true, rate: 10}}}),
        after: policy({units: {time: {enabled: true, rate: 25}}}),
    },
    {name: 'company address', Page: WorkspaceOverviewAddressPage, after: address},
    {
        name: 'agent name',
        Page: DynamicEditNamePage,
        params: {accountID: String(AGENT_ACCOUNT_ID)},
        after: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: {[AGENT_ACCOUNT_ID]: {accountID: AGENT_ACCOUNT_ID, displayName: 'Receipt helper'}}},
    },
    {
        name: 'NetSuite form ID',
        Page: NetSuiteCustomFormIDPage,
        params: {expenseType: CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE},
        after: policy({connections: {netsuite: {options: {config: {customFormIDOptions: {reimbursable: {expenseReport: '88'}}}}}}}),
    },
    {name: 'travel monthly limit', Page: WorkspaceTravelBillingMonthlyLimitPage, before: travelLimit({}), after: travelLimit({monthlySpendLimitPerUser: 10000})},
    {
        name: 'company card name',
        Page: WorkspaceCompanyCardEditCardNamePage,
        params: {cardID: CARD_ID, feed: VISA_FEED},
        before: companyCard({}),
        after: companyCard({nameValuePairs: {cardTitle: 'Office card'}}),
    },
    {name: 'company card feed name', Page: WorkspaceCompanyCardsSettingsFeedNamePage, before: cardFeed({}), after: cardFeed({}, 'Our Visa')},
    {
        name: 'statement close date',
        Page: WorkspaceCompanyCardStatementCloseDatePage,
        before: cardFeed({}),
        after: cardFeed({statementPeriodEndDay: CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH}),
    },
    {
        name: 'Sage Intacct dimension',
        Page: SageIntacctEditUserDimensionsPage,
        params: {dimensionName: 'Region'},
        before: dimension(CONST.SAGE_INTACCT_MAPPING_VALUE.TAG),
        after: dimension(CONST.SAGE_INTACCT_MAPPING_VALUE.REPORT_FIELD),
    },
    {name: 'tag GL code', Page: DynamicTagGLCodePage, params: {tagName: 'North', orderWeight: '0'}, before: tag({}), after: tag({[GL_CODE]: '7200'})},
    {
        name: 'tax reclaimable on a distance rate',
        Page: PolicyDistanceRateTaxReclaimableEditPage,
        params: {rateID: 'RATE1'},
        before: distanceRate({}),
        after: distanceRate({taxClaimablePercentage: 0.4}),
    },
    {name: 'merchant type rule', Page: EditMerchantTypeRulePage, params: {groupID: 'airlines'}, after: policy({mccGroup: {airlines: {groupID: 'airlines', category: 'Flights'}}})},
    {
        name: 'agent instructions',
        Page: DynamicEditPromptPage,
        params: {accountID: String(AGENT_ACCOUNT_ID)},
        after: {[`${ONYXKEYS.COLLECTION.AGENT}${AGENT_ACCOUNT_ID}`]: {prompt: 'Be brief'}},
    },
    {
        name: 'company card start date',
        Page: CompanyCardTransactionStartDatePage,
        params: {cardID: CARD_ID, feed: VISA_FEED},
        before: companyCard({}),
        after: companyCard({scrapeMinDate: '2026-03-04'}),
    },
    {
        name: 'workspace description',
        Page: WorkspaceOverviewDescriptionPage,
        after: policy({description: 'Our own description'}),
    },
    {
        name: 'client ID',
        Page: WorkspaceOverviewClientIDPage,
        after: policy({clientID: 'CLIENT-1'}),
    },
    {
        name: 'default report title',
        Page: ReportsDefaultTitle,
        before: policy(title('New Report')),
        after: policy(title('{report:type} {report:startdate}')),
    },
    {
        name: 'report field initial value',
        Page: ReportFieldsInitialValuePage,
        params: {reportFieldID: FIELD_ID},
        before: policy(reportField('')),
        after: policy(reportField('CC-100')),
    },
    {
        name: 'expense policy text',
        Page: RulesCustomPage,
        after: policy({customRules: 'No minibar'}),
    },
    {
        name: 'highest expense age',
        Page: RulesMaxExpenseAgePage,
        after: policy({maxExpenseAge: 45}),
    },
    {
        name: 'highest expense amount',
        Page: RulesMaxExpenseAmountPage,
        after: policy({maxExpenseAmount: 30000}),
    },
    {
        name: 'receipt amount',
        Page: RulesReceiptRequiredAmountPage,
        before: policy({maxExpenseAmountNoReceipt: 2500}),
        after: policy({
            maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
        }),
    },
    {
        name: 'itemized receipt amount',
        Page: RulesItemizedReceiptRequiredAmountPage,
        before: policy({maxExpenseAmountNoItemizedReceipt: 7500}),
        after: policy({
            maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
        }),
    },
    {
        name: 'require receipts',
        Page: RulesRequireReceiptsPage,
        before: policy({
            maxExpenseAmountNoReceipt: 2500,
            maxExpenseAmountNoItemizedReceipt: 7500,
        }),
        after: policy({
            maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
            maxExpenseAmountNoItemizedReceipt: 9000,
        }),
    },
    {
        name: 'flag receipt line items',
        Page: RulesProhibitedDefaultPage,
        after: policy({
            prohibitedExpenses: {gambling: true, adultEntertainment: true},
        }),
    },
    {
        name: 'require fields',
        Page: RulesRequireFieldsPage,
        after: policy({requiresCategory: true, requiresTag: true}),
    },
    {
        name: 'category GL code',
        Page: CategoryGLCodePage,
        params: {categoryName: 'Travel'},
        before: category({}),
        after: category({[GL_CODE]: '6100'}),
    },
    {
        name: 'category payroll code',
        Page: CategoryPayrollCodePage,
        params: {categoryName: 'Travel'},
        before: category({}),
        after: category({[PAYROLL_CODE]: 'P77'}),
    },
    {
        name: 'category description hint',
        Page: DynamicCategoryDescriptionHintPage,
        params: {categoryName: 'Travel'},
        before: category({}),
        after: category({commentHint: 'Which client?'}),
    },
    {
        name: 'category flag amount',
        Page: DynamicCategoryFlagAmountsOverPage,
        params: {categoryName: 'Travel'},
        before: category({}),
        after: category({maxExpenseAmount: 10000, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY}),
    },
    {
        name: 'member custom field',
        Page: WorkspaceMemberCustomFieldPage,
        params: {
            accountID: String(MEMBER_ACCOUNT_ID),
            customFieldType: 'customField1',
        },
        before: policy({
            employeeList: {
                [MEMBER_LOGIN]: {email: MEMBER_LOGIN, role: CONST.POLICY.ROLE.ADMIN},
            },
        }),
        after: policy({
            employeeList: {[MEMBER_LOGIN]: {employeeUserID: 'EMP-7'}},
        }),
    },
    {
        name: 'commuter exclusions',
        Page: PolicyCommuterExclusionsPage,
        after: policy({
            commuterExclusions: {
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 12,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
        }),
    },
    {
        name: 'tax name',
        Page: WorkspaceTaxesSettingsCustomTaxName,
        after: policy(taxes('GST')),
    },
    {
        name: 'tax rate name',
        Page: NamePage,
        params: {taxID: 'TAX1'},
        before: policy({
            taxRates: {taxes: {TAX1: {name: 'Old rate', value: '5%'}}},
        }),
        after: policy(taxes('GST')),
    },
    {
        name: 'invoice company name',
        Page: WorkspaceInvoicingDetailsName,
        after: policy({invoice: {companyName: 'Acme'}}),
    },
    {
        name: 'invoice website',
        Page: WorkspaceInvoicingDetailsWebsite,
        after: policy({invoice: {companyWebsite: 'https://www.acme.com'}}),
    },
    {
        name: 'Expensify Card limit',
        Page: DynamicExpensifyCardLimitPage,
        params: {cardID: CARD_ID},
        after: card({unapprovedExpenseLimit: 50000, limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY}),
    },
    {
        name: 'Expensify Card name',
        Page: DynamicExpensifyCardNamePage,
        params: {cardID: CARD_ID},
        after: card({cardTitle: 'Travel card'}),
    },
    {name: 'auto-approve limit', Page: RulesAutoApproveReportsUnderPage, after: policy({autoApproval: {limit: 50000, auditRate: 0.2}})},
    {name: 'auto-pay limit', Page: RulesAutoPayReportsUnderPage, after: policy({autoReimbursement: {limit: 50000}})},
    {name: 'auto-pay limit stored in the old field', Page: RulesAutoPayReportsUnderPage, after: policy({autoReimbursementLimit: 50000})},
    {name: 'random report audit', Page: RulesRandomReportAuditPage, after: policy({autoApproval: {limit: 50000, auditRate: 0.2}})},
    {name: 'workspace name', Page: WorkspaceNamePage, after: policy({name: 'Renamed workspace'})},
    {name: 'distance rate', Page: PolicyDistanceRateEditPage, params: {rateID: 'RATE1'}, before: distanceRate({}), after: distanceRate({}, {rate: 72.5})},
    {name: 'distance rate name', Page: PolicyDistanceRateNameEditPage, params: {rateID: 'RATE1'}, before: distanceRate({}), after: distanceRate({}, {name: 'Client visits'})},
    {name: 'invoice website stored in another format', Page: WorkspaceInvoicingDetailsWebsite, after: policy({invoice: {companyWebsite: 'www.acme.com'}})},
    {
        name: 'distance rate end date',
        Page: PolicyDistanceRateDateEditPage,
        params: {rateID: 'RATE1'},
        before: distanceRate({}, {endDate: '2026-01-01'}),
        after: distanceRate({}, {endDate: '2026-02-01'}),
    },
    {name: 'per diem destination', Page: EditPerDiemDestinationPage, params: {rateID: 'R', subRateID: 'S'}, before: perDiem('Boston', 'Lunch'), after: perDiem('Austin', 'Lunch')},
    {name: 'per diem subrate', Page: EditPerDiemSubratePage, params: {rateID: 'R', subRateID: 'S'}, before: perDiem('Boston', 'Lunch'), after: perDiem('Boston', 'Dinner')},
    {
        name: 'NetSuite custom list',
        Page: NetSuiteImportCustomFieldEdit,
        params: {importCustomField: CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_LISTS, valueIndex: '0', fieldName: 'transactionFieldID'},
        before: customList('field_1'),
        after: customList('field_2'),
    },
    {name: 'AI rule', Page: EditAgentRulePage, params: {ruleID: 'RULE1'}, before: agentRule('No alcohol'), after: agentRule('No alcohol before 6 pm')},
    {name: 'display name', Page: DisplayNamePage, before: person({firstName: 'Alex', lastName: ''}), after: person({lastName: 'Carter'})},
    {
        name: 'personal card name',
        Page: PersonalCardEditNamePage,
        params: {cardID: CARD_ID},
        before: {[ONYXKEYS.CARD_LIST]: {[CARD_ID]: {cardID: Number(CARD_ID), bank: VISA, cardName: 'Visa 1234', accountID: MEMBER_ACCOUNT_ID}}},
        after: {[ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES]: {[CARD_ID]: 'Holiday card'}},
    },
    {
        name: 'bank account nickname',
        Page: EditBankAccountNicknamePage,
        params: {bankAccountID: BANK_ACCOUNT_ID},
        before: {[ONYXKEYS.BANK_ACCOUNT_LIST]: {[BANK_ACCOUNT_ID]: {title: 'Checking', accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, bankAccountID: 7}}}},
        after: {[ONYXKEYS.BANK_ACCOUNT_LIST]: {[BANK_ACCOUNT_ID]: {title: 'Savings'}}},
    },
    {name: 'spend rule', Page: EditSpendRulePage, params: {ruleID: 'RULE1'}, before: spendRule('100.00'), after: spendRule('250.00')},
    {
        name: 'tag list name with special characters',
        Page: DynamicWorkspaceEditTagsPage,
        params: {orderWeight: '0'},
        before: {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`]: {Region: {name: 'Region', orderWeight: 0, required: false, tags: {}}}},
        after: {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`]: {Region: {name: 'Research &amp; Development', orderWeight: 0}}},
    },
    {
        name: 'Expensify Card limit type',
        Page: DynamicExpensifyCardLimitTypePage,
        params: {cardID: CARD_ID},
        after: card({
            limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
            isVirtual: true,
        }),
    },
];

const navigationRef = createNavigationContainerRef<Record<string, Record<string, unknown>>>();
const Stack = createPlatformStackNavigator<Record<string, Record<string, unknown>>>();

const store = async (data: StoredData = {}) => {
    await act(async () => {
        for (const [key, value] of Object.entries(data)) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the keys and values come from the table above
            await Onyx.merge(key as `${typeof ONYXKEYS.COLLECTION.POLICY}${string}`, value as Policy);
        }
    });
    await waitForBatchedUpdatesWithAct();
};

const openForm = async ({Page, params, before}: Pick<FormCase, 'Page' | 'params' | 'before'>) => {
    await TestHelper.signInWithTestUser(MEMBER_ACCOUNT_ID, MEMBER_LOGIN);
    const {name, owner} = createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE);
    await store({
        // The light copy of a workspace has its name and features, but not its settings
        [POLICY_KEY]: {
            name,
            owner,
            outputCurrency: CONST.CURRENCY.USD,
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            policyAccountID: FUND_ID,
            areRulesEnabled: true,
            areCategoriesEnabled: true,
            areTagsEnabled: true,
        },
        [`${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}${POLICY_ID}`]: FUND_ID,
    });
    await store(before);
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider, CurrentReportIDContextProvider, CurrencyListContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer ref={navigationRef}>
                        <Stack.Navigator>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.RULES_CUSTOM}
                                component={Page}
                                initialParams={{policyID: POLICY_ID, ...params}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    writeSpy.mockClear();
};

const save = async () => {
    fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: /^(Save|Apply|Confirm)/}));
    await waitForBatchedUpdatesWithAct();
};

describe('settings forms opened before their stored value has arrived', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it.each(forms)('$name: Save without an edit sends nothing after the value has arrived', async ({Page, params, before, after}) => {
        // Given a form that opened with a default or an empty value, because this device doesn't have the setting yet
        await openForm({Page, params, before});

        // When the setting arrives and the user presses Save without changing anything
        await store(after);
        await save();

        // Then the form closes and nothing is sent, because the first value would overwrite a setting that nobody changed
        await waitFor(() => expect(closeForm).toHaveBeenCalled());
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it.each(forms)('$name: Save without an edit sends nothing before the value has arrived', async ({Page, params, before}) => {
        // Given the same form, on a connection so slow that the setting has not arrived
        await openForm({Page, params, before});

        // When the user presses Save without changing anything
        await save();

        // Then nothing is sent, because the form can't know the real setting yet
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it('flag receipt line items: saving one switch keeps the others as they are stored', async () => {
        // Given an admin who switches one item on before the stored items have arrived
        await openForm({Page: RulesProhibitedDefaultPage});
        const switches = screen.getAllByRole(CONST.ROLE.SWITCH);
        const alcohol = switches.at(0);
        if (!alcohol) {
            throw new Error('Expected the page to have switches');
        }
        fireEvent.press(alcohol);

        // When the stored items arrive and the admin saves
        await store(
            policy({
                prohibitedExpenses: {gambling: true, adultEntertainment: true},
            }),
        );
        await save();

        // Then the change is sent together with the stored items, because all of them are saved as one set
        const params = writeSpy.mock.calls.at(0)?.at(1);
        expect(params).toEqual({
            policyID: POLICY_ID,
            prohibitedExpenses: JSON.stringify({
                alcohol: true,
                hotelIncidentals: false,
                gambling: true,
                tobacco: false,
                adultEntertainment: true,
                giftCard: false,
                handwrittenReceipt: false,
            }),
        });
    });

    it('company address: shows an address that arrives late', async () => {
        // Given the address page of a workspace whose address is not on this device yet
        await openForm({Page: WorkspaceOverviewAddressPage});

        // When the address arrives
        await store(address);

        // Then the page shows all of it, because a half-filled address could not be saved
        expect(screen.getByDisplayValue('1 Main Street')).toBeOnTheScreen();
        expect(screen.getByDisplayValue('Boston')).toBeOnTheScreen();
        expect(screen.getByDisplayValue('02101')).toBeOnTheScreen();
    });

    it('company address: editing the city keeps the zip that the user sees', async () => {
        // Given the address page with a complete address
        await openForm({Page: WorkspaceOverviewAddressPage, before: address});

        // When the user corrects the city
        fireEvent.changeText(screen.getByDisplayValue('Boston'), 'Boston East');
        await waitForBatchedUpdatesWithAct();

        // Then the zip stays. The page clears the zip it passes down on every such edit, and that is not a stored value.
        expect(screen.getByDisplayValue('02101')).toBeOnTheScreen();
    });

    it('company address: shows a city and zip that arrive after the user has edited the street', async () => {
        // Given an address page where only the street is on this device, and a user who corrects it
        await openForm({Page: WorkspaceOverviewAddressPage, before: policy({address: {addressStreet: '1 Main Street', country: 'US'}})});
        fireEvent.changeText(screen.getByDisplayValue('1 Main Street'), '2 Main Street');
        await waitForBatchedUpdatesWithAct();

        // When the rest of the address arrives
        await store(address);

        // Then it is shown next to the edited street, because the whole address is saved at once
        expect(screen.getByDisplayValue('2 Main Street')).toBeOnTheScreen();
        expect(screen.getByDisplayValue('Boston')).toBeOnTheScreen();
        expect(screen.getByDisplayValue('02101')).toBeOnTheScreen();
    });

    it('company address: keeps the country and state that the user chose', async () => {
        // Given a user who fills in the address before the stored one has arrived
        await openForm({Page: WorkspaceOverviewAddressPage, before: policy({address: {country: 'CA'}})});
        fireEvent.changeText(screen.getByLabelText('State / Province'), 'Ontario');
        await waitForBatchedUpdatesWithAct();

        // When the stored address arrives with another state
        await store(policy({address: {addressStreet: '1 Main Street', city: 'Montreal', state: 'Quebec', zipCode: 'H1A 0A1', country: 'CA'}}));

        // Then the user's state stays, and the city and zip of the other state are not combined with it
        expect(screen.getByDisplayValue('Ontario')).toBeOnTheScreen();
        expect(screen.queryByDisplayValue('Montreal')).not.toBeOnTheScreen();
        expect(screen.queryByDisplayValue('H1A 0A1')).not.toBeOnTheScreen();
    });

    it('company address: a zip that was removed on another device is not saved again', async () => {
        // Given the address page with a zip that another admin removes
        await openForm({Page: WorkspaceOverviewAddressPage, before: address});
        await store(policy({address: {zipCode: ''}}));

        // Then the page doesn't show it any more, because Save would bring it back
        expect(screen.getByDisplayValue('Boston')).toBeOnTheScreen();
        expect(screen.queryByDisplayValue('02101')).not.toBeOnTheScreen();
    });

    it('category flag amount: changing only the type keeps the stored amount', async () => {
        // Given a category with a limit of 0, which the page shows as an empty amount, and a user who picked another type
        await openForm({
            Page: DynamicCategoryFlagAmountsOverPage,
            params: {categoryName: 'Travel'},
            before: category({maxExpenseAmount: 0, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE}),
        });
        await store({[ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM_DRAFT]: {expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY}});

        // When the user saves
        await save();

        // Then the limit of 0 is sent with the new type, because an empty amount would remove the limit
        expect(writeSpy).toHaveBeenCalledTimes(1);
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({maxExpenseAmount: 0, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY}));
    });

    it('category flag amount: changing only the type before the amount has arrived does not remove the limit', async () => {
        // Given a category whose limit is not on this device yet, and a user who picked another type
        await openForm({Page: DynamicCategoryFlagAmountsOverPage, params: {categoryName: 'Travel'}, before: category({})});
        await store({[ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM_DRAFT]: {expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY}});

        // When the user saves
        await save();

        // Then nothing is sent, because the server would take the empty amount as "remove the limit"
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it('require receipts: an edited amount is saved when the switch is turned off on another device', async () => {
        // Given an admin who changes the amount, and another admin who then turns the requirement off
        await openForm({Page: RulesRequireReceiptsPage, before: policy({maxExpenseAmountNoReceipt: 2500, maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE})});
        fireEvent.changeText(screen.getByDisplayValue('25.00'), '50.00');
        await waitForBatchedUpdatesWithAct();
        await store(policy({maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}));

        // When the first admin saves
        await save();

        // Then their amount is sent, because it would otherwise disappear together with the switch
        expect(writeSpy).toHaveBeenCalledTimes(1);
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({maxExpenseAmountNoReceipt: 5000}));
    });

    it('require receipts: the conflict message goes away when a stored amount resolves the conflict', async () => {
        // Given an admin whose receipt amount is higher than the itemized one
        await openForm({Page: RulesRequireReceiptsPage, before: policy({maxExpenseAmountNoReceipt: 2500, maxExpenseAmountNoItemizedReceipt: 5000})});
        fireEvent.changeText(screen.getByDisplayValue('25.00'), '75.00');
        await waitForBatchedUpdatesWithAct();
        await save();
        const message = TestHelper.translateLocal('workspace.rules.requireReceipts.receiptAmountGreaterThanItemizedError');
        expect(screen.getByText(message)).toBeOnTheScreen();

        // When another admin raises the itemized amount above it
        await store(policy({maxExpenseAmountNoItemizedReceipt: 10000}));

        // Then the message is gone, because the two amounts no longer conflict
        expect(screen.queryByText(message)).not.toBeOnTheScreen();
    });

    it('flag receipt line items: an edit is not carried over to another workspace', async () => {
        // Given an admin who switched an item on without saving
        await openForm({Page: RulesProhibitedDefaultPage});
        const getFirstSwitch = () => screen.getAllByRole(CONST.ROLE.SWITCH).at(0);
        const firstSwitch = getFirstSwitch();
        if (!firstSwitch) {
            throw new Error('Expected the page to have switches');
        }
        fireEvent.press(firstSwitch);
        await waitForBatchedUpdatesWithAct();
        expect(getFirstSwitch()).toBeChecked();

        // When the same page shows another workspace
        act(() => navigationRef.setParams({policyID: 'DEF456'}));
        await waitForBatchedUpdatesWithAct();

        // Then the item is off, because Save would change a workspace that the admin didn't edit
        expect(getFirstSwitch()).not.toBeChecked();
    });

    it('office location: Save without an edit sends nothing after the office has moved', async () => {
        // Given the edit page of an office that another admin renames and moves
        const office = (name: string, officeAddress: StoredData) => policy({officeLocations: {OFFICE1: {name, address: {country: 'US', ...officeAddress}}}});
        await openForm({
            Page: WorkspaceOfficeLocationEditPage,
            params: {officeID: 'OFFICE1'},
            before: office('Main office', {addressStreet: '1 Main Street', city: 'Boston', state: 'MA', zipCode: '02101'}),
        });
        await store(office('South office', {addressStreet: '9 River Avenue', city: 'Austin', state: 'TX', zipCode: '73301'}));

        // When the user saves without an edit
        await save();

        // Then nothing is sent, because the address would be a mix of the old and the new one
        await waitFor(() => expect(closeForm).toHaveBeenCalled());
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it.each([
        {
            Page: RulesAutoApproveReportsUnderPage,
            fields: {autoApproval: {limit: 50000}},
        },
        {
            Page: RulesMaxExpenseAmountPage,
            fields: {maxExpenseAmount: 50000},
        },
        {
            Page: DynamicCategoryFlagAmountsOverPage,
            fields: {},
        },
        {
            Page: RulesAutoPayReportsUnderPage,
            fields: {autoReimbursement: {limit: 50000}},
        },
        {
            Page: RulesRequireReceiptsPage,
            fields: {maxExpenseAmountNoReceipt: 50000},
        },
        {
            Page: RulesReceiptRequiredAmountPage,
            fields: {maxExpenseAmountNoReceipt: 50000},
        },
        {
            Page: RulesItemizedReceiptRequiredAmountPage,
            fields: {maxExpenseAmountNoItemizedReceipt: 50000},
        },
        {
            Page: WorkspaceTimeTrackingDefaultRatePage,
            fields: {units: {time: {enabled: true, rate: 50}}},
        },
    ])('$Page.name preserves an untouched amount when currency precision changes', async ({Page, fields}) => {
        // Given an open form with USD amounts and a known zero-decimal currency
        await openForm({
            Page,
            params: {categoryName: 'Travel'},
            before: {
                ...category({maxExpenseAmount: 2500}),
                ...policy({
                    maxExpenseAmount: 2500,
                    maxExpenseAmountNoReceipt: 2500,
                    maxExpenseAmountNoItemizedReceipt: 75000,
                    units: {time: {enabled: true, rate: 10}},
                }),
                [ONYXKEYS.CURRENCY_LIST]: {
                    JPY: {decimals: 0, symbol: '¥'},
                },
            },
        });

        // When the actual currency and amount arrive before Save
        await store({
            ...policy({...fields, outputCurrency: 'JPY'}),
            ...category({maxExpenseAmount: 50000}),
        });
        await save();

        // Then automatic decimal removal must not count as a user edit
        expect(writeSpy.mock.calls.map((call) => call[1])).toEqual([]);
    });

    it('does not restore an office that stopped being primary while open', async () => {
        // Given office A is initially primary
        const office = (isDefault: boolean) =>
            policy({
                officeLocations: {
                    OFFICE1: {
                        name: 'Main',
                        isDefault,
                        address: {
                            country: 'US',
                            addressStreet: '1 Main Street',
                            city: 'Boston',
                            state: 'MA',
                            zipCode: '02101',
                        },
                    },
                    OFFICE2: {
                        name: 'Other',
                        isDefault: !isDefault,
                    },
                },
            });

        await openForm({
            Page: WorkspaceOfficeLocationEditPage,
            params: {officeID: 'OFFICE1'},
            before: office(true),
        });

        // When another administrator makes office B primary
        await store(office(false));
        await save();

        // Then saving office A must leave that choice alone
        expect(writeSpy.mock.calls.map((call) => call[1])).toEqual([]);
    });

    it('editing the city does not freeze an untouched ZIP', async () => {
        // Given the user has edited only the city
        await openForm({
            Page: WorkspaceOverviewAddressPage,
            before: address,
        });

        fireEvent.changeText(screen.getByDisplayValue('Boston'), 'Boston East');
        await waitForBatchedUpdatesWithAct();

        // When a newer ZIP arrives before Save
        await store(policy({address: {zipCode: '02102'}}));
        await save();

        // Then the city edit must preserve the latest ZIP
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(
            expect.objectContaining({
                zipCode: '02102',
            }),
        );
    });

    it('preserves a per diem amount that changes while the page is open', async () => {
        // Given a cached lunch rate of $15
        const data = (rate: number) =>
            policy({
                arePerDiemRatesEnabled: true,
                customUnits: {
                    U: {
                        customUnitID: 'U',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        rates: {
                            R: {
                                customUnitRateID: 'R',
                                name: 'Boston',
                                currency: 'USD',
                                subRates: [{id: 'S', name: 'Lunch', rate}],
                            },
                        },
                    },
                },
            });

        await openForm({
            Page: EditPerDiemAmountPage,
            params: {rateID: 'R', subRateID: 'S'},
            before: data(1500),
        });

        // When the latest rate arrives before the user saves
        await store(data(2500));
        await save();

        // Then the old amount must not replace the new one
        expect(writeSpy.mock.calls.map((call) => call[1])).toEqual([]);
    });

    it('does not restore an outdated domain security group name', async () => {
        // Given the user is a domain administrator looking at a cached name
        const data = (name: string) => ({
            [`${ONYXKEYS.COLLECTION.DOMAIN}${FUND_ID}`]: {
                [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${MEMBER_LOGIN}`]: MEMBER_ACCOUNT_ID,
                [`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1`]: {name},
            },
        });

        await openForm({
            Page: DomainGroupEditNamePage,
            params: {domainAccountID: FUND_ID, groupID: '1'},
            before: {
                ...data('Sales'),
                [ONYXKEYS.SESSION]: {accountID: MEMBER_ACCOUNT_ID},
            },
        });

        // When the current group name arrives
        await store(data('Marketing'));
        await save();

        // Then the old name must not be written back
        expect(writeSpy.mock.calls.map((call) => call[1])).toEqual([]);
    });

    it('does not overwrite a more recent personal status', async () => {
        // Given a signed-in user whose existing status is Busy
        await openForm({
            Page: StatusPage,
            before: {
                [ONYXKEYS.SESSION]: {accountID: MEMBER_ACCOUNT_ID},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [MEMBER_ACCOUNT_ID]: {
                        accountID: MEMBER_ACCOUNT_ID,
                        status: {
                            text: 'Busy',
                            emojiCode: '💬',
                            clearAfter: CONST.CUSTOM_STATUS_TYPES.NEVER,
                        },
                    },
                },
            },
        });

        expect(screen.getByDisplayValue('Busy')).toBeOnTheScreen();

        // When another device changes the status while the page stays open
        await store({
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                [MEMBER_ACCOUNT_ID]: {
                    status: {
                        text: 'Away',
                        emojiCode: '💬',
                        clearAfter: CONST.CUSTOM_STATUS_TYPES.NEVER,
                    },
                },
            },
        });
        await save();

        // Then Save must not replace Away with Busy
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({text: 'Away'}));
    });

    it('keeps an unsaved spend-rule maximum through a stored refresh', async () => {
        // Given an existing rule and an amount edited through its child form
        await openForm({
            Page: EditSpendRulePage,
            params: {ruleID: 'RULE1'},
            before: spendRule('100.00'),
        });

        await store({
            [ONYXKEYS.FORMS.SPEND_RULE_FORM]: {
                maxAmount: '175.00',
            },
        });

        expect(screen.getByText(/175/)).toBeOnTheScreen();

        // When the stored rule refreshes before the parent form is saved
        await store(spendRule('250.00'));

        // Then the user's pending edit must still be visible
        expect(screen.getByText(/175/)).toBeOnTheScreen();
    });

    it.each([
        {
            Page: RulesMaxExpenseAmountPage,
            removed: CONST.DISABLED_MAX_EXPENSE_VALUE,
        },
        {
            Page: DynamicCategoryFlagAmountsOverPage,
            removed: null,
        },
    ])('$Page.name allows explicitly clearing an existing zero limit', async ({Page, removed}) => {
        // Given zero is a stored limit distinct from a disabled limit
        await openForm({
            Page,
            params: {categoryName: 'Travel'},
            before: {
                ...category({
                    maxExpenseAmount: 0,
                    expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE,
                }),
                ...policy({maxExpenseAmount: 0}),
            },
        });

        // When the user explicitly edits the amount and clears it
        fireEvent.changeText(screen.getByLabelText('Amount'), '5');
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByDisplayValue('5'), '');
        await waitForBatchedUpdatesWithAct();
        await save();

        // Then the zero limit must be removed
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({maxExpenseAmount: removed}));
    });

    it('keeps the receipt conflict visible when the displayed amounts still conflict', async () => {
        // Given the user has created an invalid pair of displayed amounts
        await openForm({
            Page: RulesRequireReceiptsPage,
            before: policy({
                maxExpenseAmountNoReceipt: 2500,
                maxExpenseAmountNoItemizedReceipt: 5000,
            }),
        });

        fireEvent.changeText(screen.getByDisplayValue('25.00'), '75.00');
        await waitForBatchedUpdatesWithAct();
        await save();

        const message = TestHelper.translateLocal('workspace.rules.requireReceipts.receiptAmountGreaterThanItemizedError');

        expect(screen.getByText(message)).toBeOnTheScreen();

        // When only the stored version of the edited input changes
        await store(policy({maxExpenseAmountNoReceipt: 3000}));

        // Then the displayed $75 and $50 still conflict
        expect(screen.getByText(message)).toBeOnTheScreen();
    });

    it('does not normalize an untouched stored workspace name on Save', async () => {
        // Given the name arrives in its original stored representation
        await openForm({Page: WorkspaceNamePage});
        await store(policy({name: 'Acme '}));

        // When the user saves without editing
        await save();

        // Then trimming during submission must not create a rename
        expect(writeSpy.mock.calls.map((call) => call[1])).toEqual([]);
    });

    it('Expensify Card limit type: an edited date is saved when another device turns the expiration off', async () => {
        // Given an admin who changes the start date of a card that expires
        const limit = {limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY, isVirtual: true, unapprovedExpenseLimit: 50000};
        await openForm({
            Page: DynamicExpensifyCardLimitTypePage,
            params: {cardID: CARD_ID},
            before: card({...limit, validFrom: '2030-01-10 00:00:00', validThru: '2030-02-10 23:59:59', timeZone: {automatic: false, selected: 'UTC'}}),
        });
        fireEvent.changeText(screen.getByLabelText('Start date'), '2030-01-15');
        await waitForBatchedUpdatesWithAct();

        // When another admin removes the expiration
        await store(card({validFrom: null, validThru: null}));

        // Then the edited date stays, because it would otherwise disappear together with the switch
        expect(screen.getByDisplayValue('2030-01-15')).toBeOnTheScreen();
    });

    it('require receipts: a currency without decimals that arrives with the requirement turned off is not an edit', async () => {
        // Given the page opened with our defaults in a currency with decimals
        await openForm({
            Page: RulesRequireReceiptsPage,
            before: {...policy({maxExpenseAmountNoReceipt: 2500, maxExpenseAmountNoItemizedReceipt: 7500}), [ONYXKEYS.CURRENCY_LIST]: {JPY: {decimals: 0, symbol: '¥'}}},
        });

        // When the stored settings arrive in a currency without decimals, with both requirements off
        await store(policy({outputCurrency: 'JPY', maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE, maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}));
        await save();

        // Then the form closes without a change, because the user didn't turn anything on
        await waitFor(() => expect(closeForm).toHaveBeenCalled());
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it('highest expense amount: the currency list that arrives before a new amount is not an edit', async () => {
        // Given the amount page of a workspace in a currency without decimals, opened before the currency list has loaded
        await openForm({Page: RulesMaxExpenseAmountPage, before: policy({outputCurrency: 'JPY', maxExpenseAmount: 100000})});

        // When the currency list arrives, which makes the field drop its decimals by itself, and the stored amount changes after that
        await store({[ONYXKEYS.CURRENCY_LIST]: {JPY: {decimals: 0, name: 'Japanese Yen', symbol: '¥'}}});
        await store(policy({maxExpenseAmount: 200000}));
        await save();

        // Then nothing is sent, because the first amount would overwrite the stored one
        await waitFor(() => expect(closeForm).toHaveBeenCalled());
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it('company address: a zip that arrives after the user has edited the city is not saved as empty', async () => {
        // Given only the street and country of the address, in a country where the zip can be empty, and a user who fills in the city
        await openForm({Page: WorkspaceOverviewAddressPage, before: policy({address: {addressStreet: '1 Main Street', country: 'AE'}})});
        fireEvent.changeText(screen.getByLabelText('City'), 'Harbour City');
        await waitForBatchedUpdatesWithAct();

        // When the rest of the address arrives and the user saves
        await store(policy({address: {addressStreet: '1 Main Street', addressStreet2: '', city: 'Dubai', state: 'Dubai', zipCode: '12345', country: 'AE'}}));
        await save();

        // Then the new city is sent with the stored zip, because the user never touched the zip
        expect(writeSpy).toHaveBeenCalledTimes(1);
        expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({city: 'Harbour City', zipCode: '12345'}));
    });
});
