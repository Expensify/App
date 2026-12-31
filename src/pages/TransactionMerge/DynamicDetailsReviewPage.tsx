import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useMergeTransactions from '@hooks/useMergeTransactions';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useReportOwnerAsAttendee from '@hooks/useReportOwnerAsAttendee';
import useThemeStyles from '@hooks/useThemeStyles';

import {setMergeTransactionKey} from '@libs/actions/MergeTransaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {
    buildMergeFieldsData,
    getMergeableDataAndConflictFields,
    getMergeFieldErrorText,
    getMergeFieldUpdatedValues,
    getMergeFieldValue,
    isEmptyMergeValue,
} from '@libs/MergeTransactionUtils';
import type {MergeFieldKey} from '@libs/MergeTransactionUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MergeTransactionNavigatorParamList} from '@libs/Navigation/types';
import type {TransactionDetails} from '@libs/ReportUtils';
import {getDescription} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import React, {useState} from 'react';
import {View} from 'react-native';

import MergeFieldReview from './MergeFieldReview';

type DynamicDetailsReviewPageProps = PlatformStackScreenProps<MergeTransactionNavigatorParamList, typeof SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE>;

function DynamicDetailsReviewPage({route, navigation}: DynamicDetailsReviewPageProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {transactionID, isOnSearch} = route.params;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MERGE_TRANSACTION_DETAILS.path);

    const [mergeTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const {targetTransaction, sourceTransaction, targetTransactionReport, sourceTransactionReport, targetTransactionPolicy, sourceTransactionPolicy} = useMergeTransactions({
        mergeTransaction,
    });
    const sourceReportOwnerAsAttendee = useReportOwnerAsAttendee(sourceTransaction);
    const targetReportOwnerAsAttendee = useReportOwnerAsAttendee(targetTransaction);

    const mergeDescriptionsHtml = `${getDescription(targetTransaction)}${getDescription(sourceTransaction)}`;
    const accountIDToName = useMentionedAccountIDToNameMap(mergeDescriptionsHtml);

    // The workspace of the report the merged expense is currently headed to, which is the one whose rules apply to it.
    // An unreported expense lands in the self-DM, which has no workspace, so nothing resolves here.
    const [chosenReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(mergeTransaction?.reportID)}`);
    const [chosenReportPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(chosenReport?.policyID)}`);

    const [hasErrors, setHasErrors] = useState<Partial<Record<MergeFieldKey, boolean>>>({});

    let conflictFields: MergeFieldKey[];
    if (!transactionID || !targetTransaction || !sourceTransaction) {
        conflictFields = [];
    } else {
        const {conflictFields: detectedConflictFields, mergeableData} = getMergeableDataAndConflictFields(
            targetTransaction,
            sourceTransaction,
            localeCompare,
            translate,
            getCurrencyDecimals,
            [targetTransactionReport, sourceTransactionReport],
            targetTransactionPolicy,
            sourceTransactionPolicy,
        );
        setMergeTransactionKey(transactionID, mergeableData);
        conflictFields = detectedConflictFields;
    }

    // Handle selection
    const handleSelect = (transaction: Transaction, transactionDetails: TransactionDetails, field: MergeFieldKey) => {
        const fieldValue = getMergeFieldValue(transactionDetails, transaction, field);

        // Clear error if it has
        setHasErrors((prev) => {
            const newErrors = {...prev};
            delete newErrors[field];
            return newErrors;
        });

        const selectedTransactionPolicy = transaction.transactionID === targetTransaction?.transactionID ? targetTransactionPolicy : sourceTransactionPolicy;

        // Update both the field value and track which transaction was selected (persisted in Onyx)
        const currentSelections = mergeTransaction?.selectedTransactionByField ?? {};
        const updatedValues = getMergeFieldUpdatedValues({
            transaction,
            field,
            fieldValue,
            getCurrencyDecimals,
            translate,
            mergeTransaction,
            searchReports: [targetTransactionReport, sourceTransactionReport],
            policy: selectedTransactionPolicy,
            // Selecting a report is what moves the merged expense to a workspace, so it decides which workspace's
            // rules apply to it: the workspace of the expense whose report was picked. Any other selection leaves
            // the expense on the report already chosen, whose workspace is resolved from Onyx above.
            destinationPolicy: field === 'reportID' ? selectedTransactionPolicy : chosenReportPolicy,
        });

        setMergeTransactionKey(transactionID, {
            ...updatedValues,
            selectedTransactionByField: {
                ...currentSelections,
                [field]: transaction.transactionID,
            } as Partial<Record<MergeFieldKey, string>>,
        });
    };

    const validateAndContinue = (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (!mergeTransaction) {
            return;
        }

        const newHasErrors: Partial<Record<MergeFieldKey, boolean>> = {};
        for (const field of conflictFields) {
            if (!isEmptyMergeValue(mergeTransaction[field])) {
                continue;
            }

            newHasErrors[field] = true;
        }
        setHasErrors(newHasErrors);

        if (!isEmptyObject(newHasErrors)) {
            return;
        }

        // The checks above run before the spinner starts, so a blocked step shows its error without a flash of the spinner
        const openConfirmation = () => {
            // On a busy device the user can go back before this runs, and the next step would open over the screen they went back to
            if (!navigation.isFocused()) {
                return;
            }
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MERGE_TRANSACTION_CONFIRMATION.getRoute(transactionID, isOnSearch), backPath));
        };
        return startWithLoading ? startWithLoading(openConfirmation) : openConfirmation();
    };

    // Build merge fields array with all necessary information
    const mergeFields = buildMergeFieldsData({
        conflictFields,
        targetTransaction,
        sourceTransaction,
        targetReportOwnerAsAttendee,
        sourceReportOwnerAsAttendee,
        mergeTransaction,
        targetTransactionPolicy,
        sourceTransactionPolicy,
        translate,
        convertToDisplayString,
        localeCompare,
        formatPhoneNumber,
        reports: [targetTransactionReport, sourceTransactionReport],
        accountIDToName,
    });

    // If this screen has multiple "selection cards" on it and the user skips one or more, show an error above the footer button
    const shouldShowSubmitError = conflictFields.length > 1 && !isEmptyObject(hasErrors);

    return (
        <ScreenWrapper
            testID="DetailsReviewPage"
            shouldEnableMaxHeight
            includeSafeAreaPaddingBottom
        >
            <FullPageNotFoundView shouldShow={!mergeTransaction}>
                <HeaderWithBackButtonAndTitle title={translate('transactionMerge.detailsPage.header')} />
                <ScrollView style={[styles.flex1, styles.ph5]}>
                    <View style={[styles.mb5]}>
                        <Text>{translate('transactionMerge.detailsPage.pageTitle')}</Text>
                    </View>
                    {mergeFields.map((mergeField) => (
                        <MergeFieldReview
                            key={mergeField.field}
                            mergeField={mergeField}
                            onValueSelected={handleSelect}
                            errorText={hasErrors[mergeField.field] ? getMergeFieldErrorText(translate, mergeField) : undefined}
                        />
                    ))}
                </ScrollView>
                <FixedFooter style={styles.ph5}>
                    {shouldShowSubmitError && (
                        <FormHelpMessage
                            message={translate('transactionMerge.detailsPage.selectAllDetailsError')}
                            style={[styles.pv2]}
                        />
                    )}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.MERGE_EXPENSE.DETAILS_REVIEW_CONTINUE_BUTTON}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={validateAndContinue}
                        isDisabled={!isEmptyObject(hasErrors)}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.continue')}</Button.Text>
                    </Button>
                </FixedFooter>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicDetailsReviewPage;
