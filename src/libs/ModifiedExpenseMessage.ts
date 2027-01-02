import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyCategories, PolicyTagLists, Report, ReportAction} from '@src/types/onyx';
import type {OriginalMessageModifiedExpense, PersonalRulesModifiedFields, PolicyRulesModifiedFields, RulesModifiedVendor} from '@src/types/onyx/OriginalMessage';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import lodashEscape from 'lodash/escape';
import isEmpty from 'lodash/isEmpty';

import {getDecodedCategoryName, isCategoryMissing} from './CategoryUtils';
import DateUtils from './DateUtils';
import {getEnvironmentURL} from './Environment/Environment';
import {formatList} from './Localize';
import Log from './Log';
import {arePolicyRulesEnabled, findVendorByID, getCleanedTagName, getCommaSeparatedTagNameWithSanitizedColons, getSortedTagKeys, isPolicyAdmin} from './PolicyUtils';
import {getOriginalMessage} from './ReportActionMessageUtils';
import {isModifiedExpenseAction} from './ReportActionTypeGuards';
import {buildReportNameFromParticipantNames, getPolicyExpenseChatName, getReportName} from './ReportNameUtils';
import {getPolicyName, getRootParentReport, isPolicyExpenseChat, isSelfDM} from './ReportUtils';
import {getFormattedAttendees, getTagArrayFromName} from './TransactionUtils';
import {isInvalidMerchantValue} from './ValidationUtils';
import {getCommuterDistanceForMessage} from './WorkspaceDisplayUtils';

let environmentURL: string;
getEnvironmentURL().then((url: string) => (environmentURL = url));

const EXPENSE_HISTORY_STATUS = {
    BILLABLE: 'billable',
    REIMBURSABLE: 'reimbursable',
} as const;

// Classic and older history items can store boolean values instead of status words.
function isExpenseStatusEnabled(value: string | boolean | undefined, enabledStatus: ValueOf<typeof EXPENSE_HISTORY_STATUS>): boolean {
    return value === true || value === 'true' || value === enabledStatus;
}

/**
 * Builds the partial message fragment for a modified field on the expense.
 */
function buildMessageFragmentForValue(
    translate: LocalizedTranslate,
    newValue: string,
    oldValue: string,
    valueName: string,
    valueInQuotes: boolean,
    setFragments: string[],
    removalFragments: string[],
    changeFragments: string[],
    shouldConvertToLowercase = true,
) {
    const newValueToDisplay = valueInQuotes ? `"${newValue}"` : newValue;
    const oldValueToDisplay = valueInQuotes ? `"${oldValue}"` : oldValue;

    const isCategoryField = valueName.includes(translate('common.category').toLowerCase());

    const displayValueName = shouldConvertToLowercase ? valueName.toLowerCase() : valueName;
    const isOldMerchantInvalid = valueName === translate('common.merchant') && isInvalidMerchantValue(oldValue);
    const isOldCategoryMissing = isCategoryField && isCategoryMissing(oldValue);
    const isNewCategoryMissing = isCategoryField && isCategoryMissing(newValue);

    if (!oldValue || isOldMerchantInvalid || isOldCategoryMissing) {
        if (!(isOldCategoryMissing && isNewCategoryMissing)) {
            const fragment = translate('iou.setTheRequest', displayValueName, newValueToDisplay);
            setFragments.push(fragment);
        }
    } else if (!newValue || newValue === CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT) {
        const fragment = translate('iou.removedTheRequest', displayValueName, oldValueToDisplay);
        removalFragments.push(fragment);
    } else {
        const fragment = translate('iou.updatedTheRequest', displayValueName, newValueToDisplay, oldValueToDisplay);
        changeFragments.push(fragment);
    }
}

/**
 * Builds the message fragment for a modified expense date, when both the old and new created dates are present.
 * A date change that added back or removed commute distance also says how much, and links to the workspace distance
 * settings when `workspaceDistanceSettingsLink` is passed.
 */
function buildDateChangeFragment(
    translate: LocalizedTranslate,
    oldCreated: string | undefined,
    created: string | undefined,
    setFragments: string[],
    removalFragments: string[],
    changeFragments: string[],
    commuterExclusionChange?: OriginalMessageModifiedExpense['commuterExclusionChange'],
    workspaceDistanceSettingsLink = '',
) {
    if (!oldCreated || !created) {
        return;
    }
    const formattedOldCreated = DateUtils.formatMachineDateWithUTCTimeZone(oldCreated, CONST.DATE.FNS_FORMAT_STRING);
    const dateFragments: string[] = [];
    buildMessageFragmentForValue(translate, created, formattedOldCreated, translate('common.date'), false, setFragments, removalFragments, dateFragments);
    for (const dateFragment of dateFragments) {
        changeFragments.push(
            commuterExclusionChange
                ? translate('distance.commuterExclusion.dateChange', {
                      dateFragment,
                      isAddedBack: commuterExclusionChange.isAddedBack,
                      ...getCommuterDistanceForMessage(translate, commuterExclusionChange.distance, commuterExclusionChange.unit),
                      workspaceDistanceSettingsLink,
                  })
                : dateFragment,
        );
    }
}

/**
 * Get the absolute value for a tax amount.
 */
function getTaxAmountAbsValue(taxAmount: number): number {
    // IOU requests cannot have negative values but they can be stored as negative values, let's return absolute value
    return Math.abs(taxAmount ?? 0);
}

/**
 * Get the message line for a modified expense.
 */
function getMessageLine(translate: LocalizedTranslate, prefix: string, messageFragments: string[]): string {
    if (messageFragments.length === 0) {
        return '';
    }
    return messageFragments.reduce((acc, value, index) => {
        if (index === messageFragments.length - 1) {
            if (messageFragments.length === 1) {
                return `${acc} ${value}`;
            }
            if (messageFragments.length === 2) {
                return `${acc} ${translate('common.and')} ${value}`;
            }
            return `${acc}, ${translate('common.and')} ${value}`;
        }
        if (index === 0) {
            return `${acc} ${value}`;
        }
        return `${acc}, ${value}`;
    }, prefix);
}

function getForDistanceRequest(translate: LocalizedTranslate, newMerchant: string, oldMerchant: string, newAmount: string, oldAmount: string): string {
    let changedField: 'distance' | 'rate' = 'distance';

    if (CONST.REGEX.DISTANCE_MERCHANT.test(newMerchant) && CONST.REGEX.DISTANCE_MERCHANT.test(oldMerchant)) {
        const oldValues = oldMerchant.split('@');
        const oldDistance = oldValues.at(0)?.trim() ?? '';
        const oldRate = oldValues.at(1)?.trim() ?? '';
        const newValues = newMerchant.split('@');
        const newDistance = newValues.at(0)?.trim() ?? '';
        const newRate = newValues.at(1)?.trim() ?? '';

        if (oldDistance === newDistance && oldRate !== newRate) {
            changedField = 'rate';
        }
    } else {
        Log.hmmm("Distance request merchant doesn't match NewDot format. Defaulting to showing as distance changed.", {newMerchant, oldMerchant});
    }
    const translatedChangedField = translate(`common.${changedField}`).toLowerCase();
    if (!oldMerchant.length) {
        return translate('iou.setTheDistanceMerchant', translatedChangedField, newMerchant, newAmount);
    }
    return translate('iou.updatedTheDistanceMerchant', translatedChangedField, newMerchant, oldMerchant, newAmount, oldAmount);
}

function getForExpenseMovedFromSelfDM(
    translate: LocalizedTranslate,
    destinationReport: OnyxEntry<Report>,
    currentUserAccountID: number | undefined,
    policy: OnyxEntry<Policy>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    const rootParentReport = getRootParentReport({report: destinationReport});
    // In OldDot, expenses could be moved to a self-DM. Return the corresponding message for this case.
    if (isSelfDM(rootParentReport)) {
        return translate('iou.movedToPersonalSpace');
    }
    // In NewDot, the "Move report" flow only supports moving expenses from self-DM to:
    // - A policy expense chat
    // - A 1:1 DM
    const reportName = isPolicyExpenseChat(rootParentReport)
        ? getPolicyExpenseChatName({report: rootParentReport, translate, formatPhoneNumber})
        : buildReportNameFromParticipantNames({report: rootParentReport, currentUserAccountID, translate, formatPhoneNumber});
    const policyName = getPolicyName({report: rootParentReport, returnEmptyIfNotFound: true, policy});
    // If we can't determine either the report name or policy name, return the default message
    if (isEmpty(policyName) && !reportName) {
        return translate('iou.changedTheExpense');
    }
    return translate('iou.movedFromPersonalSpace', reportName, !isEmpty(policyName) ? policyName : undefined);
}

function getMovedReportID(reportAction: OnyxEntry<ReportAction>, type: ValueOf<typeof CONST.REPORT.MOVE_TYPE>): string | undefined {
    if (!isModifiedExpenseAction(reportAction)) {
        return undefined;
    }
    const reportActionOriginalMessage = getOriginalMessage(reportAction);

    return type === CONST.REPORT.MOVE_TYPE.TO ? reportActionOriginalMessage?.movedToReportID : reportActionOriginalMessage?.movedFromReport;
}

function getMovedFromOrToReportMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    movedFromReport: OnyxEntry<Report> | undefined,
    movedToReport: OnyxEntry<Report> | undefined,
    currentUserAccountID: number | undefined,
    policy: OnyxEntry<Policy>,
    movedFromReportName: string | undefined,
): string | undefined {
    if (movedToReport) {
        return getForExpenseMovedFromSelfDM(translate, movedToReport, currentUserAccountID, policy, formatPhoneNumber);
    }

    if (movedFromReport) {
        const originReportName = getReportName(movedFromReport, movedFromReportName);
        return originReportName ? translate('iou.movedFromReport', originReportName) : translate('iou.movedFromReportNoName');
    }
}

/**
 * Resolves the display name of a vendor
 */
function resolveVendorName(policy: OnyxEntry<Policy>, entry: RulesModifiedVendor | null | undefined): string {
    if (!entry?.externalID) {
        return '';
    }
    return entry.name || findVendorByID(policy, entry.externalID)?.name || entry.externalID;
}

/**
 * The fields a rules modified message can name. The backend sends back whatever a rule applied, so a field with
 * no label here is left out rather than rendered without one.
 */
const RULES_MODIFIED_FIELDS_WITH_LABELS = new Set<string>(['amount', 'category', 'comment', 'description', 'merchant', 'tag', 'tax', 'vendor']);

function getRulesModifiedMessage(
    translate: LocalizedTranslate,
    fields: PolicyRulesModifiedFields | PersonalRulesModifiedFields,
    isPersonalRules: boolean,
    policy: OnyxEntry<Policy>,
    policyID?: string,
    hasPolicyRuleAccess?: boolean,
) {
    const modifiedFields: PersonalRulesModifiedFields = fields;
    const standaloneFragments: string[] = [];
    const listKeys: Array<Exclude<keyof PersonalRulesModifiedFields, 'reportName' | 'reimbursable' | 'billable'>> = [];

    // These clauses have their own verbs and must precede the list of fields that were set.
    for (const [key] of ObjectUtils.typedEntries(modifiedFields)) {
        if (key === 'reportName') {
            standaloneFragments.push(translate('iou.rulesModifiedFields.reportName', String(modifiedFields[key])));
        } else if (key === 'reimbursable') {
            standaloneFragments.push(translate('iou.rulesModifiedFields.reimbursable', !!modifiedFields[key]));
        } else if (key === 'billable') {
            standaloneFragments.push(translate('iou.rulesModifiedFields.billable', !!modifiedFields[key]));
        } else if (RULES_MODIFIED_FIELDS_WITH_LABELS.has(key)) {
            listKeys.push(key);
        }
    }

    const listFragment = listKeys.map((key, i) => {
        const isFirst = i === 0;

        if (key === 'tax') {
            const taxEntry = modifiedFields[key];
            const taxRateName = taxEntry?.field_id_TAX?.name ?? '';
            return translate('iou.rulesModifiedFields.tax', taxRateName, isFirst);
        }

        if (key === 'vendor') {
            return translate('iou.rulesModifiedFields.common', key, lodashEscape(resolveVendorName(policy, modifiedFields[key])), isFirst);
        }
        if (key === 'category') {
            return translate('iou.rulesModifiedFields.common', key, getDecodedCategoryName(modifiedFields[key] ?? ''), isFirst);
        }
        if (key === 'tag') {
            return translate('iou.rulesModifiedFields.common', key, getCommaSeparatedTagNameWithSanitizedColons(modifiedFields[key] ?? ''), isFirst);
        }

        // The backend saves description as comment, so display it with the description label.
        if (key === 'comment') {
            return translate('iou.rulesModifiedFields.common', 'description', String(modifiedFields[key]), isFirst);
        }

        return translate('iou.rulesModifiedFields.common', key, String(modifiedFields[key]), isFirst);
    });

    const fragments = [...standaloneFragments, ...listFragment];
    let route = policyID && hasPolicyRuleAccess ? `${environmentURL}/${ROUTES.WORKSPACE_RULES.getRoute(policyID)}` : CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL;
    if (isPersonalRules) {
        route = `${environmentURL}/${ROUTES.SETTINGS_RULES}`;
    }
    return fragments.length > 0 ? translate(isPersonalRules ? 'iou.rulesModifiedFields.formatPersonalRules' : 'iou.rulesModifiedFields.formatPolicyRules', formatList(fragments), route) : '';
}

/**
 * Get the report action message when expense has been modified.
 *
 * ModifiedExpense::getNewDotComment in Web-Expensify should match this.
 * If we change this function be sure to update the backend as well.
 */
function getForReportAction({
    translate,
    convertToDisplayString,
    reportAction,
    policy,
    movedFromReport,
    movedToReport,
    policyTags,
    policyCategories,
    currentUserAccountID,
    currentUserLogin,
    movedFromReportName,
    formatPhoneNumber,
}: {
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    reportAction: OnyxEntry<ReportAction>;
    policy: OnyxEntry<Policy>;
    movedFromReport?: OnyxEntry<Report>;
    movedToReport?: OnyxEntry<Report>;
    // Optional because the deprecated getReportName in ReportUtils.ts calls this without policyTags.
    // getReportName itself will be migrated away from Onyx.connect in a follow-up PR.
    // See https://github.com/Expensify/App/pull/75562
    policyTags?: OnyxEntry<PolicyTagLists>;
    policyCategories?: OnyxEntry<PolicyCategories>;
    currentUserAccountID: number | undefined;
    currentUserLogin: string;
    movedFromReportName: string | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}): string {
    if (!isModifiedExpenseAction(reportAction)) {
        return '';
    }

    const movedFromOrToReportMessage = getMovedFromOrToReportMessage(translate, formatPhoneNumber, movedFromReport, movedToReport, currentUserAccountID, policy, movedFromReportName);
    if (movedFromOrToReportMessage) {
        return movedFromOrToReportMessage;
    }

    const reportActionOriginalMessage = getOriginalMessage(reportAction);

    const removalFragments: string[] = [];
    const setFragments: string[] = [];
    const changeFragments: string[] = [];

    const isReportActionOriginalMessageAnObject = reportActionOriginalMessage && typeof reportActionOriginalMessage === 'object';

    if (isReportActionOriginalMessageAnObject && reportActionOriginalMessage.receiptAdded) {
        return translate('iou.addedReceipt');
    }

    if (isReportActionOriginalMessageAnObject && reportActionOriginalMessage.receiptRemoved) {
        return translate('iou.removedReceipt');
    }

    // oldCurrency isn't required here: confirming a failed-scan placeholder amount (e.g. re-entering 0 to clear the
    // scan error) has no real previous value, so neither the optimistic message nor the server's confirmed action
    // include oldAmount/oldCurrency for it. Falling through to hasModifiedAmount=false would otherwise hide the
    // amount entirely and render the generic "changed the expense" fallback instead of "set the amount to X".
    const hasModifiedAmount = isReportActionOriginalMessageAnObject && 'amount' in reportActionOriginalMessage && 'currency' in reportActionOriginalMessage;

    const hasModifiedMerchant = isReportActionOriginalMessageAnObject && 'oldMerchant' in reportActionOriginalMessage && 'merchant' in reportActionOriginalMessage;

    // Only admins can open the workspace distance settings, so members get plain text instead of a link
    const commuterExclusionChange = reportActionOriginalMessage?.commuterExclusionChange;
    const workspaceDistanceSettingsLink =
        commuterExclusionChange && policy?.id && isPolicyAdmin(policy, currentUserLogin) ? `${environmentURL}/${ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(policy.id)}` : '';

    if (hasModifiedAmount) {
        const currency = reportActionOriginalMessage?.currency;
        const oldCurrency = reportActionOriginalMessage?.oldCurrency ?? currency;
        const oldAmountValue = reportActionOriginalMessage?.oldAmount ?? 0;
        const oldAmount = convertToDisplayString(oldAmountValue, oldCurrency);

        const amount = convertToDisplayString(reportActionOriginalMessage?.amount ?? 0, currency);

        // Only Distance edits should modify amount and merchant (which stores distance) in a single transaction.
        // We check the merchant is in distance format (includes @) as a sanity check
        if (hasModifiedMerchant && (reportActionOriginalMessage?.merchant ?? '').includes('@')) {
            const distanceMessage = getForDistanceRequest(translate, reportActionOriginalMessage?.merchant ?? '', reportActionOriginalMessage?.oldMerchant ?? '', amount, oldAmount);

            // A date edit that moves the expense into a different mileage-rate window bundles the rate and the date
            // change into a single MODIFIED_EXPENSE action. getForDistanceRequest only describes the rate/distance
            // change, so append the date change here instead of letting it be dropped by the early return.
            const dateChangeFragments: string[] = [];
            buildDateChangeFragment(
                translate,
                reportActionOriginalMessage?.oldCreated,
                reportActionOriginalMessage?.created,
                [],
                [],
                dateChangeFragments,
                commuterExclusionChange,
                workspaceDistanceSettingsLink,
            );
            if (dateChangeFragments.length > 0) {
                return `${distanceMessage}${getMessageLine(translate, `\n${translate('iou.changed')}`, dateChangeFragments)}`;
            }

            return distanceMessage;
        }
        buildMessageFragmentForValue(
            translate,
            amount,
            reportActionOriginalMessage?.oldAmount !== undefined ? oldAmount : '',
            translate('iou.amount'),
            false,
            setFragments,
            removalFragments,
            changeFragments,
        );
    }

    const hasModifiedComment = isReportActionOriginalMessageAnObject && 'oldComment' in reportActionOriginalMessage && 'newComment' in reportActionOriginalMessage;
    if (hasModifiedComment) {
        let descriptionLabel = translate('common.description');

        // Add attribution suffix based on AI-generated descriptions
        if (reportActionOriginalMessage?.aiGenerated) {
            descriptionLabel += ` ${translate('iou.basedOnAI')}`;
        }

        buildMessageFragmentForValue(
            translate,
            reportActionOriginalMessage?.newComment ?? '',
            reportActionOriginalMessage?.oldComment ?? '',
            descriptionLabel,
            true,
            setFragments,
            removalFragments,
            changeFragments,
        );
    }

    buildDateChangeFragment(
        translate,
        reportActionOriginalMessage?.oldCreated,
        reportActionOriginalMessage?.created,
        setFragments,
        removalFragments,
        changeFragments,
        commuterExclusionChange,
        workspaceDistanceSettingsLink,
    );

    if (hasModifiedMerchant) {
        buildMessageFragmentForValue(
            translate,
            reportActionOriginalMessage?.merchant ?? '',
            reportActionOriginalMessage?.oldMerchant ?? '',
            translate('common.merchant'),
            true,
            setFragments,
            removalFragments,
            changeFragments,
        );
    }

    const hasModifiedCategory = isReportActionOriginalMessageAnObject && 'oldCategory' in reportActionOriginalMessage && 'category' in reportActionOriginalMessage;
    if (hasModifiedCategory) {
        let categoryLabel = translate('common.category').toLowerCase();

        // Add attribution suffix based on source
        if (reportActionOriginalMessage?.source === CONST.CATEGORY_SOURCE.AI) {
            categoryLabel += ` ${translate('iou.basedOnAI')}`;
        } else if (reportActionOriginalMessage?.source === CONST.CATEGORY_SOURCE.MCC) {
            const isAdmin = isPolicyAdmin(policy, currentUserLogin);

            // For admins, create a hyperlink to the workspace rules page
            if (isAdmin && policy?.id) {
                const rulesLink = `${environmentURL}/${ROUTES.WORKSPACE_RULES.getRoute(policy.id)}`;
                categoryLabel += ` ${translate('iou.basedOnMCC', {rulesLink})}`;
            } else {
                categoryLabel += ` ${translate('iou.basedOnMCC', {rulesLink: ''})}`;
            }
        }

        buildMessageFragmentForValue(
            translate,
            getDecodedCategoryName(reportActionOriginalMessage?.category ?? ''),
            getDecodedCategoryName(reportActionOriginalMessage?.oldCategory ?? ''),
            categoryLabel,
            true,
            setFragments,
            removalFragments,
            changeFragments,
            // Don't convert to lowercase when we have source attribution (to preserve any HTML links)
            false,
        );
    }

    const hasModifiedTag = isReportActionOriginalMessageAnObject && 'oldTag' in reportActionOriginalMessage && 'tag' in reportActionOriginalMessage;
    if (hasModifiedTag) {
        const policyTagsToUse = policyTags ?? CONST.POLICY.DEFAULT_TAG_LIST;
        const transactionTag = reportActionOriginalMessage?.tag ?? '';
        const oldTransactionTag = reportActionOriginalMessage?.oldTag ?? '';
        const splittedTag = getTagArrayFromName(transactionTag);
        const splittedOldTag = getTagArrayFromName(oldTransactionTag);
        const localizedTagListName = translate('common.tag');
        const sortedTagKeys = getSortedTagKeys(policyTagsToUse);

        for (const [index, policyTagKey] of sortedTagKeys.entries()) {
            const policyTagListName = policyTagsToUse[policyTagKey].name || localizedTagListName;

            const newTag = splittedTag.at(index) ?? '';
            const oldTag = splittedOldTag.at(index) ?? '';

            if (newTag !== oldTag) {
                buildMessageFragmentForValue(
                    translate,
                    getCleanedTagName(newTag),
                    getCleanedTagName(oldTag),
                    policyTagListName,
                    true,
                    setFragments,
                    removalFragments,
                    changeFragments,
                    policyTagListName === localizedTagListName,
                );
            }
        }
    }

    const hasModifiedTaxAmount = isReportActionOriginalMessageAnObject && 'oldTaxAmount' in reportActionOriginalMessage && 'taxAmount' in reportActionOriginalMessage;
    if (hasModifiedTaxAmount) {
        const currency = reportActionOriginalMessage?.currency;

        const taxAmount = convertToDisplayString(getTaxAmountAbsValue(reportActionOriginalMessage?.taxAmount ?? 0), currency);
        const oldTaxAmountValue = getTaxAmountAbsValue(reportActionOriginalMessage?.oldTaxAmount ?? 0);
        const oldTaxAmount = convertToDisplayString(oldTaxAmountValue, currency);
        buildMessageFragmentForValue(translate, taxAmount, oldTaxAmount, translate('iou.taxAmount'), false, setFragments, removalFragments, changeFragments);
    }

    const hasModifiedTaxRate = isReportActionOriginalMessageAnObject && 'oldTaxRate' in reportActionOriginalMessage && 'taxRate' in reportActionOriginalMessage;
    if (hasModifiedTaxRate) {
        buildMessageFragmentForValue(
            translate,
            reportActionOriginalMessage?.taxRate ?? '',
            reportActionOriginalMessage?.oldTaxRate ?? '',
            translate('iou.taxRate'),
            false,
            setFragments,
            removalFragments,
            changeFragments,
        );
    }

    const hasModifiedBillable = isReportActionOriginalMessageAnObject && 'oldBillable' in reportActionOriginalMessage && 'billable' in reportActionOriginalMessage;
    if (hasModifiedBillable) {
        const oldBillable = isExpenseStatusEnabled(reportActionOriginalMessage?.oldBillable, EXPENSE_HISTORY_STATUS.BILLABLE)
            ? translate('common.billable').toLowerCase()
            : translate('common.nonBillable').toLowerCase();
        const newBillable = isExpenseStatusEnabled(reportActionOriginalMessage?.billable, EXPENSE_HISTORY_STATUS.BILLABLE)
            ? translate('common.billable').toLowerCase()
            : translate('common.nonBillable').toLowerCase();
        buildMessageFragmentForValue(translate, newBillable, oldBillable, translate('iou.expense'), true, setFragments, removalFragments, changeFragments);
    }

    const hasModifiedReimbursable = isReportActionOriginalMessageAnObject && 'oldReimbursable' in reportActionOriginalMessage && 'reimbursable' in reportActionOriginalMessage;
    if (hasModifiedReimbursable) {
        const oldReimbursable = isExpenseStatusEnabled(reportActionOriginalMessage?.oldReimbursable, EXPENSE_HISTORY_STATUS.REIMBURSABLE)
            ? translate('iou.reimbursable').toLowerCase()
            : translate('iou.nonReimbursable').toLowerCase();
        const newReimbursable = isExpenseStatusEnabled(reportActionOriginalMessage?.reimbursable, EXPENSE_HISTORY_STATUS.REIMBURSABLE)
            ? translate('iou.reimbursable').toLowerCase()
            : translate('iou.nonReimbursable').toLowerCase();
        buildMessageFragmentForValue(translate, newReimbursable, oldReimbursable, translate('iou.expense'), true, setFragments, removalFragments, changeFragments);
    }

    // Onyx applies updates with `shouldRemoveNestedNulls: true`, so when we build an optimistic
    // MODIFIED_EXPENSE for a vendor "set" (no prior, `oldVendor: null`) or "remove" (no new,
    // `vendor: null`), the null-valued key is stripped on merge and only one of the two keys
    // survives in storage. Treat either key's presence as a vendor modification — requiring both
    // would let "add" and "remove" cases fall through to the generic "changed the expense"
    // fallback.
    const hasModifiedVendor = isReportActionOriginalMessageAnObject && ('oldVendor' in reportActionOriginalMessage || 'vendor' in reportActionOriginalMessage);
    if (hasModifiedVendor) {
        buildMessageFragmentForValue(
            translate,
            lodashEscape(resolveVendorName(policy, reportActionOriginalMessage?.vendor)),
            lodashEscape(resolveVendorName(policy, reportActionOriginalMessage?.oldVendor)),
            translate('common.vendor'),
            true,
            setFragments,
            removalFragments,
            changeFragments,
        );
    }

    const hasModifiedAttendees = isReportActionOriginalMessageAnObject && 'oldAttendees' in reportActionOriginalMessage && 'newAttendees' in reportActionOriginalMessage;
    if (hasModifiedAttendees) {
        const [oldAttendees, newAttendees] = getFormattedAttendees(formatPhoneNumber, reportActionOriginalMessage.oldAttendees, reportActionOriginalMessage.newAttendees);
        buildMessageFragmentForValue(translate, newAttendees, oldAttendees, translate('iou.attendees'), false, setFragments, removalFragments, changeFragments);
    }

    const hasPersonalRulesModifiedFields = isReportActionOriginalMessageAnObject && 'personalRulesModifiedFields' in reportActionOriginalMessage;
    if (hasPersonalRulesModifiedFields) {
        const personalRulesModifiedFields = reportActionOriginalMessage.personalRulesModifiedFields;
        if (personalRulesModifiedFields) {
            return getRulesModifiedMessage(translate, personalRulesModifiedFields, true, policy);
        }
    }

    const hasPolicyRulesModifiedFields = isReportActionOriginalMessageAnObject && 'policyRulesModifiedFields' in reportActionOriginalMessage && 'policyID' in reportActionOriginalMessage;
    if (hasPolicyRulesModifiedFields) {
        const policyRulesModifiedFields = reportActionOriginalMessage.policyRulesModifiedFields;

        if (policyRulesModifiedFields) {
            // Until the workspace loads, access can't be checked, so hasPolicyRuleAccess stays false and the message links to the help page.
            const hasPolicyRuleAccess = !!policy?.id && arePolicyRulesEnabled(policy, policyCategories) && isPolicyAdmin(policy, currentUserLogin);
            const policyRulesMessage = getRulesModifiedMessage(translate, policyRulesModifiedFields, false, policy, policy?.id ?? reportActionOriginalMessage.policyID, hasPolicyRuleAccess);
            // With nothing to format, fall through to the generic "changed the expense" message.
            if (policyRulesMessage) {
                return policyRulesMessage;
            }
        }
    }

    const message =
        getMessageLine(translate, `\n${translate('iou.changed')}`, changeFragments) +
        getMessageLine(translate, `\n${translate('iou.set')}`, setFragments) +
        getMessageLine(translate, `\n${translate('iou.removed')}`, removalFragments);

    if (message === '') {
        // If we don't have enough structured information to build a detailed message but we
        // know the change was AI-generated, fall back to an AI-attributed generic summary so
        // users can still understand that Concierge updated the expense automatically.
        if (reportActionOriginalMessage?.aiGenerated) {
            return `${translate('iou.changedTheExpense')} ${translate('iou.basedOnAI')}`;
        }

        return translate('iou.changedTheExpense');
    }
    return `${message.substring(1, message.length)}`;
}

export {getForReportAction, getMovedReportID, getMovedFromOrToReportMessage};
