import Icon from '@components/Icon';
import RenderHTML from '@components/RenderHTML';
import TextWithTooltip from '@components/TextWithTooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getIOUActionForTransactionID, wasActionTakenByCurrentUser} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {isSettled} from '@libs/ReportUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, TransactionViolation} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {StyleProp, ViewStyle} from 'react-native';

import {accountIDSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

type TransactionItemRowRBRInnerProps = {
    transaction: Transaction;
    violations?: TransactionViolation[];
    report?: Report;

    /** Styles for the RBR messages container */
    containerStyles?: StyleProp<ViewStyle>;

    /** Error message for missing required fields in the transaction */
    missingFieldError?: string;

    /** Whether to use the narrow (mobile) layout */
    shouldUseNarrowLayout?: boolean;

    /** Rendered after the messages, at the line's end. Shown only with the messages, so a row without them gets no empty line. */
    trailingContent?: React.ReactNode;
};

type TransactionItemRowRBRProps = TransactionItemRowRBRInnerProps & {
    /** The child report ID of the IOU action thread, used to detect thread errors without mounting the heavy inner component */
    transactionThreadReportID?: string;
};

function TransactionItemRowRBRInner({transaction, violations, report, containerStyles, missingFieldError, shouldUseNarrowLayout, trailingContent}: TransactionItemRowRBRInnerProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const theme = useTheme();
    const {environmentURL} = useEnvironment();
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${report?.policyID}`);
    const companyCardPageURL = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(report?.policyID)}`;
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const icons = useMemoizedLazyExpensifyIcons(['DotIndicator']);
    const iouAction = reportActions ? getIOUActionForTransactionID(Object.values(reportActions ?? {}), transaction.transactionID) : undefined;
    const transactionThreadId = iouAction?.childReportID;
    const [transactionThreadActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadId}`);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const [currentUserAccountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const isMarkAsCash = parentReport && currentUserLogin && violations ? isMarkAsCashActionForTransaction(currentUserLogin, currentUserAccountID, parentReport, violations, policy) : false;

    const canEdit = wasActionTakenByCurrentUser(iouAction, currentUserAccountID);
    const RBRMessages = ViolationsUtils.getRBRMessages({
        dateFnsLocale,
        transaction,
        transactionViolations: isSettled(report) ? [] : (violations ?? []),
        translate,
        convertToDisplayString,
        missingFieldError,
        transactionThreadActions: Object.values(transactionThreadActions ?? {}),
        tags: policyTags,
        companyCardPageURL,
        cardList,
        isMarkAsCash: isMarkAsCash || undefined,
        canEdit,
        policyVendors,
    });
    const hasHTMLTags = CONST.HTML_TAG_REGEX.test(RBRMessages);

    if (RBRMessages.length === 0) {
        return null;
    }

    const messages = (
        <View
            // Beside trailing content the messages only shrink, so a width set in `containerStyles` still applies.
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.userSelectNone, !!trailingContent && [styles.flexShrink1, styles.mnw0], containerStyles]}
            testID="TransactionItemRowRBR"
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
        >
            <Icon
                src={icons.DotIndicator}
                fill={theme.danger}
                height={variables.iconSizeExtraSmall}
                width={variables.iconSizeExtraSmall}
            />
            <View style={[styles.pre, styles.flexShrink1, {color: theme.danger}]}>
                {hasHTMLTags ? (
                    <RenderHTML html={`<rbr shouldShowEllipsis="1" ${shouldUseNarrowLayout ? '' : 'issmall'}>${RBRMessages}</rbr>`} />
                ) : (
                    <TextWithTooltip
                        text={RBRMessages}
                        shouldShowTooltip
                        style={[styles.textLabelError, shouldUseNarrowLayout ? styles.lh16 : styles.textMicro]}
                    />
                )}
            </View>
        </View>
    );

    if (!trailingContent) {
        return messages;
    }

    return (
        // The gap keeps messages that are cut short a column gap away from the trailing content.
        <View style={[styles.flexRow, styles.gap3]}>
            {messages}
            {trailingContent}
        </View>
    );
}

function TransactionItemRowRBR({
    transaction,
    violations,
    report,
    containerStyles,
    missingFieldError,
    transactionThreadReportID,
    shouldUseNarrowLayout,
    trailingContent,
}: TransactionItemRowRBRProps) {
    const [transactionThreadActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);

    const hasThreadErrors = transactionThreadActions ? Object.values(transactionThreadActions).some((action) => !isEmptyObject(action.errors)) : false;

    // When transactionThreadReportID is not provided (e.g. MoneyRequestReportView), we can't reliably detect thread errors,
    // so we skip the early-return and always mount the inner component to avoid suppressing RBR messages.
    if (transactionThreadReportID !== undefined && !violations?.length && !missingFieldError && isEmptyObject(transaction.errors) && !hasThreadErrors) {
        return null;
    }

    return (
        <TransactionItemRowRBRInner
            transaction={transaction}
            violations={violations}
            report={report}
            containerStyles={containerStyles}
            missingFieldError={missingFieldError}
            shouldUseNarrowLayout={shouldUseNarrowLayout}
            trailingContent={trailingContent}
        />
    );
}

export default TransactionItemRowRBR;
