import Icon from '@components/Icon';
import RenderHTML from '@components/RenderHTML';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionRBRMessages from '@hooks/useTransactionRBRMessages';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, TransactionViolation} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {StyleProp, ViewStyle} from 'react-native';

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
};

type TransactionItemRowRBRProps = TransactionItemRowRBRInnerProps & {
    /** The child report ID of the IOU action thread, used to detect thread errors without mounting the heavy inner component */
    transactionThreadReportID?: string;
};

function TransactionItemRowRBRInner({transaction, violations, report, containerStyles, missingFieldError, shouldUseNarrowLayout}: TransactionItemRowRBRInnerProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['DotIndicator']);
    const RBRMessages = useTransactionRBRMessages(transaction, violations, report, missingFieldError);
    const hasHTMLTags = CONST.HTML_TAG_REGEX.test(RBRMessages);

    return (
        RBRMessages.length > 0 && (
            <View
                style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.userSelectNone, containerStyles]}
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
        )
    );
}

function TransactionItemRowRBR({transaction, violations, report, containerStyles, missingFieldError, transactionThreadReportID, shouldUseNarrowLayout}: TransactionItemRowRBRProps) {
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
        />
    );
}

export default TransactionItemRowRBR;
