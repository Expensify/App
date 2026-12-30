import type {AmountEditingRef} from '@components/AmountEditingController';
import Button from '@components/Button';
import KeypadAmountEditor from '@components/KeypadAmountEditor';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useThemeStyles from '@hooks/useThemeStyles';

import {setTransactionReport} from '@libs/actions/Transaction';
import {navigateToConfirmationPage, shouldUseTransactionDraft} from '@libs/IOUUtils';
import {getStringFieldHasUnsavedChanges} from '@libs/MoneyRequestUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getDefaultTimeTrackingRate} from '@libs/PolicyUtils';
import {getPolicyExpenseChat} from '@libs/ReportUtils';
import runWithLoading from '@libs/runWithLoading';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {computeTimeAmount, formatTimeMerchant} from '@libs/TimeTrackingUtils';

import {setMoneyRequestAmount, setMoneyRequestMerchant, setMoneyRequestParticipantsFromReport, setMoneyRequestTimeCount, setMoneyRequestTimeRate} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {useFocusEffect, useNavigation} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type IOURequestStepHoursProps = WithWritableReportOrNotFoundProps<
    typeof SCREENS.MONEY_REQUEST.CREATE | typeof SCREENS.MONEY_REQUEST.STEP_HOURS | typeof SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT
> &
    WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.CREATE | typeof SCREENS.MONEY_REQUEST.STEP_HOURS | typeof SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT> & {
        explicitPolicyID?: string;
    };

function IOURequestStepHours({
    report,
    route: {
        params: {iouType, reportID, transactionID = '-1', action, reportActionID, backToReport},
        name: routeName,
    },
    transaction,
    explicitPolicyID,
}: IOURequestStepHoursProps) {
    const isEditingConfirmation = routeName === SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT;
    // Not the prop, which belongs to the whole start page when this is one of its tabs
    const navigation = useNavigation();
    const isEmbeddedInStartPage = routeName === SCREENS.MONEY_REQUEST.CREATE;
    const policyID = explicitPolicyID ?? report?.policyID;
    const isTransactionDraft = shouldUseTransactionDraft(action);
    const [selectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.IOU_REQUEST_TYPE}`);
    const {accountID} = useCurrentUserPersonalDetails();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const defaultPolicyRate = getDefaultTimeTrackingRate(policy);
    const rate = transaction?.comment?.units?.rate ?? defaultPolicyRate;

    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {isExtraSmallScreenHeight} = useResponsiveLayout();
    const textInputRef = useRef<BaseTextInputRef | null>(null);
    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const moneyRequestTimeInputRef = useRef<AmountEditingRef>(null);

    const shouldShowNotFoundPage = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);
    const [formError, setFormError] = useState('');

    const committedCount = `${transaction?.comment?.units?.count ?? ''}`;
    // Mirrors the input so dirtiness compares the current value against the baseline instead of reading a ref
    const [typedCount, setTypedCount] = useState(committedCount);

    // Reset the mirror and the error during render, so they stay in step with the value pushed into the input below
    const [previousSync, setPreviousSync] = useState({selectedTab, committedCount});
    if (previousSync.selectedTab !== selectedTab || previousSync.committedCount !== committedCount) {
        setPreviousSync({selectedTab, committedCount});
        setTypedCount(committedCount);
        setFormError('');
    }

    useEffect(() => {
        // Skip when the input already shows this value, otherwise the caret jumps to the end
        if (moneyRequestTimeInputRef.current?.getNumber() === committedCount) {
            return;
        }
        moneyRequestTimeInputRef.current?.updateNumber(committedCount);
    }, [selectedTab, committedCount]);

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        shouldCloseRHPOnDiscard: action === CONST.IOU.ACTION.CREATE,
        getHasUnsavedChanges: () => getStringFieldHasUnsavedChanges(typedCount, committedCount, isEmbeddedInStartPage),
        onCancel: () => {
            focusTimeoutRef.current = setTimeout(() => textInputRef.current?.focus(), CONST.ANIMATED_TRANSITION);
        },
    });

    useFocusEffect(() => {
        focusTimeoutRef.current = setTimeout(() => textInputRef.current?.focus(), CONST.ANIMATED_TRANSITION);
        return () => {
            if (!focusTimeoutRef.current) {
                return;
            }
            clearTimeout(focusTimeoutRef.current);
        };
    });

    const navigateBack = () => Navigation.goBack(isEditingConfirmation ? ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, iouType, transactionID, reportID) : undefined);

    // The draft is saved at the press, and only opening the next page waits for the spinner
    const openConfirmation = (confirmationReportID: string, startWithLoading?: StartWithLoading) =>
        runWithLoading(() => {
            // On a busy device the user can leave or switch tabs before this runs, and the next page would open over what they went to
            if (!navigation.isFocused()) {
                return;
            }
            navigateToConfirmationPage(iouType, transactionID, confirmationReportID, backToReport);
        }, startWithLoading);

    const saveTime = async (startWithLoading?: StartWithLoading) => {
        if (rate === undefined) {
            return;
        }

        const count = parseFloat(moneyRequestTimeInputRef.current?.getNumber() ?? '');
        if (Number.isNaN(count) || count <= 0) {
            setFormError(translate('iou.error.quantityGreaterThanZero'));
            return;
        }

        suppressDiscardPrompt();
        setMoneyRequestAmount(transactionID, computeTimeAmount(rate, count), currency);
        setMoneyRequestMerchant(transactionID, formatTimeMerchant(count, rate, currency, translate, convertToDisplayString), isTransactionDraft);
        setMoneyRequestTimeCount(transactionID, count, isTransactionDraft);

        if (isEditingConfirmation) {
            navigateBack();
            return;
        }

        setMoneyRequestTimeRate(transactionID, rate, isTransactionDraft);

        if (isEmbeddedInStartPage) {
            if (explicitPolicyID) {
                // The workspace chat is only needed on submit, so read it once here instead of subscribing to every report
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
                const reports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
                const policyExpenseChat = getPolicyExpenseChat(accountID, policyID, reports);
                if (!policyExpenseChat) {
                    console.error(`Couldn't find policy expense chat for policyID: ${policyID}`);
                    return;
                }

                setTransactionReport(transactionID, {reportID: policyExpenseChat.reportID}, isTransactionDraft);
                setMoneyRequestParticipantsFromReport(transactionID, policyExpenseChat, accountID);

                return Navigation.setNavigationActionToMicrotaskQueue(() => openConfirmation(policyExpenseChat.reportID, startWithLoading));
            }
            setMoneyRequestParticipantsFromReport(transactionID, report, accountID);
        }

        openConfirmation(reportID, startWithLoading);
    };

    const handleNext = async (_event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (policy) {
            const [userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                suppressDiscardPrompt();
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                return;
            }
        }
        saveTime(startWithLoading);
    };

    return (
        <StepScreenWrapper
            headerTitle={translate(isEditingConfirmation ? 'iou.timeTracking.hours' : 'iou.createExpense')}
            onBackButtonPress={navigateBack}
            testID="IOURequestStepHours"
            shouldShowWrapper={!isEmbeddedInStartPage}
            includeSafeAreaPaddingBottom
            shouldShowNotFoundPage={shouldShowNotFoundPage}
        >
            <KeypadAmountEditor
                ref={moneyRequestTimeInputRef}
                value={committedCount}
                // StepScreenWrapper and IOURequestStartPage already apply the bottom safe area around this editor
                addBottomSafeAreaPadding={false}
                onInputChange={(newCount) => {
                    setTypedCount(newCount);
                    setFormError('');
                }}
                decimals={CONST.HOURS_DECIMAL_PLACES}
                errorText={formError}
                shouldUseDynamicFontSize
                footer={
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                        style={styles.w100}
                        onPress={handleNext}
                        sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.HOURS_NEXT_BUTTON}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate(isEditingConfirmation ? 'common.save' : 'common.next')}</Button.Text>
                    </Button>
                }
            >
                <KeypadAmountEditor.Input
                    ref={textInputRef}
                    accessibilityLabel={translate('iou.timeTracking.hours')}
                />
                <KeypadAmountEditor.Symbol>{translate('iou.timeTracking.hrs')}</KeypadAmountEditor.Symbol>
            </KeypadAmountEditor>
        </StepScreenWrapper>
    );
}

export default withFullTransactionOrNotFound(withWritableReportOrNotFound(IOURequestStepHours));
