import DatePicker from '@components/DatePicker';
import DropdownFieldRow from '@components/DropdownFieldRow';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearMoneyRequestCreated, setMoneyRequestCreated, updateDistanceRateOnExpenseDateChange} from '@libs/actions/IOU/MoneyRequest';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isPolicyExpenseChat as isPolicyExpenseChatReportUtil} from '@libs/ReportUtils';
import {hasAnyManuallyEnteredScanField} from '@libs/TransactionUtils';

import {setDraftSplitTransaction} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/MoneyRequestDateForm';

import {format} from 'date-fns';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import AutomaticFieldHint from './AutomaticFieldHint';
import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {dateStateSelector} from './selectors';
import {getSplitDraftBaseTransaction} from './useSplitDraftBaseTransaction';
import useTransactionSelector from './useTransactionSelector';

type DateFieldProps = {
    shouldDisplayFieldError: boolean;
    didConfirm: boolean;
    isReadOnly: boolean;

    /** The date entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    fieldError: TranslationPaths | undefined;

    transactionID: string | undefined;
    action: IOUAction;
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
    reportID: string;
    reportActionID: string | undefined;
};

function DateField({shouldDisplayFieldError, didConfirm, isReadOnly, fieldError, transactionID, action, iouType, reportID, reportActionID}: DateFieldProps) {
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {isEditingSplitBill, canEnterScanFieldsManually, fieldViewRefs, setDateValidationErrorTransactionID, onActiveFieldChange} = useConfirmationFields();
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK;
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const policyForTrackExpense = usePolicy(isTrackExpense ? policyForMovingExpensesID : undefined);

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const policy = usePolicy(report?.policyID);
    const personalPolicy = usePersonalPolicy();

    const dateState = useTransactionSelector(transactionID, dateStateSelector);
    const transaction = useTransactionSelector(transactionID, (t) => t);

    const iouCreated = dateState?.iouCreated ?? '';
    const createdMissing = dateState?.isMissing ?? true;
    const transactionHasReceipt = dateState?.hasReceipt ?? false;

    // A draft is seeded with today's date, but in the Scan flow the date belongs to the receipt, not to today, so the
    // picker stays empty until the user picks one, the same way the amount field starts empty.
    const shouldShowEmptyDate = canEnterScanFieldsManually && !dateState?.isCreatedSet;

    // Opening the calendar blurs the input, so the open picker stands in for focus here. The hint goes once the user
    // takes the field over, by opening the picker or by entering any of the three fields.
    const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

    // A date the field cannot read is never handed over, so nothing about the transaction says the user has started
    // filling this one in. The field reporting an error of its own is the only sign those digits are on screen.
    const [hasUnusableDateEntry, setHasUnusableDateEntry] = useState(false);
    const shouldShowAutomaticHint = shouldShowEmptyDate && !isDatePickerOpen && !hasUnusableDateEntry && !hasAnyManuallyEnteredScanField(dateState);

    const updateDatePickerVisibility = (isVisible: boolean) => {
        setIsDatePickerOpen(isVisible);
        if (isVisible) {
            onActiveFieldChange?.();
        }
    };

    const dateErrorText = shouldDisplayFieldError && createdMissing ? translate('common.error.enterDate') : '';
    const inlineDateErrorText = fieldError ? translate(fieldError) : '';

    const saveDate = async (newDate: string) => {
        if (!transactionID) {
            return;
        }

        // While the picker renders empty the persisted date is only a default, so a pick that matches it still has to
        // be written. That write is what marks the date as chosen by the user.
        if (newDate === iouCreated && !shouldShowEmptyDate) {
            return;
        }

        if (isEditingSplitBill) {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a useOnyx read that never used the Search snapshot, since the confirmation fields mount outside SearchScopeProvider
            const [splitDraftTransaction, savedTransaction] = await Onyx.multiGet([
                `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`,
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            ]);
            const baseTransaction = getSplitDraftBaseTransaction(splitDraftTransaction, savedTransaction);
            setDraftSplitTransaction(translate, transactionID, baseTransaction, {created: newDate}, getCurrencyDecimals, getCurrencySymbol);
            return;
        }

        // Clearing the date on a scan hands the field back to SmartScan rather than emptying it, the same way clearing
        // the amount or the merchant does.
        if (!newDate && canEnterScanFieldsManually) {
            clearMoneyRequestCreated(transactionID, shouldUseTransactionDraft(action));
            return;
        }

        setMoneyRequestCreated(transactionID, newDate, shouldUseTransactionDraft(action), transactionHasReceipt);

        if (action !== CONST.IOU.ACTION.EDIT) {
            const [lastSelectedDistanceRates, rules] = await Onyx.multiGet([ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES, ONYXKEYS.COLLECTION.RULE]);
            updateDistanceRateOnExpenseDateChange({
                transactionID,
                transaction,
                newCreated: newDate,
                reportID,
                isPolicyExpenseChat: isPolicyExpenseChatReportUtil(report),
                isTrackExpense,
                policy,
                policyForTrackExpense,
                lastSelectedDistanceRates,
                isDraft: shouldUseTransactionDraft(action),
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                getCurrencyDecimals,
                rules,
            });
        }
    };

    if (!isReadOnly) {
        return (
            // The bordered rows carry their own vertical margin, so an extra bottom margin here would stack with it.
            <View
                ref={fieldViewRefs?.date}
                style={[styles.mh4, !shouldUseDropdownRows && styles.mb2]}
            >
                <DatePicker
                    inputID={INPUT_IDS.MONEY_REQUEST_CREATED}
                    value={shouldShowEmptyDate ? '' : iouCreated}
                    defaultValue={format(new Date(), CONST.DATE.FNS_FORMAT_STRING)}
                    label={translate('common.date')}
                    maxDate={CONST.CALENDAR_PICKER.MAX_DATE}
                    onInputChange={saveDate}
                    disabled={didConfirm}
                    errorText={inlineDateErrorText || dateErrorText}
                    onValidationErrorChange={(error) => {
                        setHasUnusableDateEntry(!!error);
                        setDateValidationErrorTransactionID?.(error ? transactionID : undefined);
                    }}
                    shouldDeferShowUntilPositioned
                    // The hint only renders while the date is empty, and `TextInput` drops its right-hand-side
                    // component whenever the clear button can appear, which it can't without a value to clear.
                    shouldHideClearButton={shouldShowEmptyDate && !hasUnusableDateEntry}
                    clearButtonSentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DATE_FIELD_CLEAR_BUTTON}
                    rightHandSideComponent={shouldShowAutomaticHint ? <AutomaticFieldHint /> : undefined}
                    // The calendar icon and the hint share the right-hand side, so the field shows one or the other.
                    // The icon comes back once the user opens the picker, the same way the amount field's buttons do.
                    shouldHideCalendarIcon={shouldShowAutomaticHint}
                    onPickerVisibilityChange={updateDatePickerVisibility}
                />
            </View>
        );
    }

    const openDatePage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DATE.getRoute(action, iouType, transactionID, reportID, reportActionID)));
    };

    const readOnlyDate = iouCreated || format(new Date(), CONST.DATE.FNS_FORMAT_STRING);

    // On the bordered form the editable date is a text input, so a locked one has to read as a disabled input too
    // rather than as a push row, or the same screen answers "this field can't be changed" two different ways.
    if (shouldUseDropdownRows) {
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('common.date')}
                    value={readOnlyDate}
                    errorText={dateErrorText}
                    onPress={openDatePage}
                    isDisabled={didConfirm}
                    isInteractive={false}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DATE_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    return (
        <MenuItem.Root
            isDisabled={didConfirm}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DATE_FIELD}
        >
            <MenuItemField.Row
                name={translate('common.date')}
                value={readOnlyDate}
            >
                {shouldDisplayFieldError && createdMissing && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
            </MenuItemField.Row>
            {!!dateErrorText && (
                <MenuItem.HelpText
                    isError
                    message={dateErrorText}
                />
            )}
        </MenuItem.Root>
    );
}

export default DateField;
