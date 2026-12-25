import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useDefaultFundID from '@hooks/useDefaultFundID';
import useExpensifyCardRules from '@hooks/useExpensifyCardRulesList';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import AccountUtils from '@libs/AccountUtils';
import {clearIssueNewCardError, clearIssueNewCardFlow, issueExpensifyCard, setIssueNewCardStepAndData} from '@libs/actions/Card';
import {getTranslationKeyForLimitType, shouldShowPhoneNumberStep, shouldShowShippingAddressStep} from '@libs/CardUtils';
import {convertToShortDisplayString} from '@libs/CurrencyUtils';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import {isPolicyFeatureEnabled} from '@libs/PolicyUtils';

import Navigation from '@navigation/Navigation';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {IssueNewCardStep} from '@src/types/onyx/Card';

import type {ComponentRef} from 'react';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type ConfirmationStepProps = {
    /** ID of the policy that the card will be issued under */
    policyID: string;

    stepNames: readonly string[];
    startStepIndex: number;
};

function ConfirmationStep({policyID, stepNames, startStepIndex}: ConfirmationStepProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [issueNewCard] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const defaultFundID = useDefaultFundID(policyID);
    const {cardRules} = useExpensifyCardRules(policyID);

    const data = issueNewCard?.data;
    const shippingAddress = data?.shippingAddress;
    const isShippingAddressStepShown = shouldShowShippingAddressStep(data);
    const cardholderDisplayName = usePersonalDetailByLogin(data?.assigneeEmail, (personalDetail) => {
        return formatPhoneNumber(personalDetail?.displayName || data?.assigneeEmail || '');
    });

    // The card ships under the legal name the admin entered
    const hasEnteredCardholderName = !!shippingAddress && isShippingAddressStepShown;
    const cardholder = hasEnteredCardholderName ? `${shippingAddress.legalFirstName} ${shippingAddress.legalLastName}` : cardholderDisplayName;
    const isSuccessful = issueNewCard?.isSuccessful;
    const hasApprovalError = !!policy?.errorFields?.approvalMode;
    const isSpendRuleApplied = !!issueNewCard?.data.spendRuleEnabled;
    const areRulesEnabled = isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED, policyCategories);
    const isAddApprovalEnabled = policy?.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL && !hasApprovalError;
    const shouldDisableSubmitButton = !isAddApprovalEnabled && data?.limitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART;
    const personalDetails = usePersonalDetails();

    const assigneePersonalDetails = Object.values(personalDetails ?? {}).find((detail) => detail?.login === data?.assigneeEmail);
    const assigneeTimeZone = assigneePersonalDetails?.timezone?.selected;

    const submitButton = useRef<ComponentRef<typeof View>>(null);

    useEffect(() => {
        submitButton.current?.focus();
        clearIssueNewCardError(policyID);
    }, [policyID]);

    useEffect(() => {
        if (!policyID) {
            return;
        }

        if (isSuccessful) {
            Navigation.closeRHPFlow();
            Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID), {forceReplace: true});
            clearIssueNewCardFlow(policyID);
            return;
        }

        const hasError = !!getLatestErrorMessage(issueNewCard);
        if (hasError) {
            const errorMessage = getLatestErrorMessage(issueNewCard);

            // Redirect to the validateCode page when there is an error with the user's validateCode authentication
            if (errorMessage.toLowerCase().includes('request a new code')) {
                clearIssueNewCardError(policyID);
                Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_CONFIRM_VALIDATE_CODE.path));
            }
        }
    }, [issueNewCard, isSuccessful, policyID, buildDynamicRoute]);

    const issueCard = async () => {
        if (!policyID) {
            return;
        }

        const account = await Onyx.get(ONYXKEYS.ACCOUNT);
        if (AccountUtils.hasValidateCodeExtendedAccess(account)) {
            // Attempt to issue directly without validateCode when user has extended access
            // If this fails, the effect above will redirect to the validateCode page
            issueExpensifyCard(defaultFundID, policyID, '', assigneeTimeZone, data);
        } else {
            // Navigate to validateCode page
            Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_CONFIRM_VALIDATE_CODE.path));
        }
    };

    const errorMessage = getLatestErrorMessage(issueNewCard) || (shouldDisableSubmitButton ? translate('workspace.card.issueNewCard.disabledApprovalForSmartLimitError') : '');

    const editStep = (step: IssueNewCardStep) => {
        setIssueNewCardStepAndData({step, isEditing: true, policyID});
    };

    const isPhoneNumberStepShown = shouldShowPhoneNumberStep(issueNewCard);
    const isPhoneNumberMissing = isPhoneNumberStepShown && !data?.shippingAddress?.phoneNumber;

    const handleBackButtonPress = () => {
        if (isPhoneNumberStepShown) {
            setIssueNewCardStepAndData({step: CONST.EXPENSIFY_CARD.STEP.PHONE_NUMBER, policyID});
            return;
        }
        setIssueNewCardStepAndData({step: isShippingAddressStepShown ? CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS : CONST.EXPENSIFY_CARD.STEP.CARD_NAME, policyID});
    };

    const shippingAddressTitle = shippingAddress
        ? [...shippingAddress.addressStreet.split('\n'), shippingAddress.addressCity, shippingAddress.addressState, shippingAddress.addressZip, shippingAddress.addressCountry]
              .filter(Boolean)
              .join(', ')
        : translate('workspace.card.issueNewCard.promptCardholder');

    const translationForLimitType = getTranslationKeyForLimitType(data?.limitType);
    const limitTitle = convertToShortDisplayString(data?.limit, data?.currency);

    const isPhysicalCard = data?.cardType === CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL;
    const cardReadyTranslationKey = isPhysicalCard ? 'workspace.card.issueNewCard.willBeReadyToShip' : 'workspace.card.issueNewCard.willBeReadyToUse';

    const expirationDateTitle =
        data?.validFrom && data?.validThru ? translate('workspace.card.issueNewCard.validFromToWithoutText', {startDate: data?.validFrom, endDate: data?.validThru}) : '';

    const shouldShowExpirationDate = !isPhysicalCard;

    const cardRuleRestrictionsTitle = (() => {
        if (!data?.spendRuleEnabled) {
            return '';
        }

        const fields: string[] = [];
        const spendRuleOption = data?.spendRuleOption ?? CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.COPY_EXISTING;
        const isCopyingExistingRule = spendRuleOption === CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.COPY_EXISTING;
        const spendRuleForm = isCopyingExistingRule ? cardRules.find((rule) => rule.ruleID === data.spendRuleID)?.formValues : data?.spendRuleValue;

        if (spendRuleForm?.categories?.length) {
            fields.push(translate('workspace.rules.spendRules.categories'));
        }

        if (spendRuleForm?.maxAmount) {
            const translation = !fields.length ? translate('workspace.rules.spendRules.maxAmount') : translate('workspace.rules.spendRules.maxAmount').toLowerCase();
            fields.push(translation);
        }

        if (spendRuleForm?.merchantNames?.length) {
            const translation = !fields.length ? translate('workspace.rules.spendRules.merchants') : translate('workspace.rules.spendRules.merchants').toLowerCase();
            fields.push(translation);
        }

        if (spendRuleForm?.currencies?.length) {
            const translation = !fields.length ? translate('workspace.rules.spendRules.currencies') : translate('workspace.rules.spendRules.currencies').toLowerCase();
            fields.push(translation);
        }

        return fields.join(', ');
    })();

    return (
        <InteractiveStepWrapper
            wrapperID="ConfirmationStep"
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
            headerTitle={translate('workspace.card.issueCard')}
            handleBackButtonPress={handleBackButtonPress}
            startStepIndex={startStepIndex}
            shouldRemountSubHeaderOnStepChange
            stepNames={stepNames}
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldShowOfflineIndicatorInWideScreen
        >
            <ScrollView
                style={styles.pt0}
                contentContainerStyle={styles.flexGrow1}
                addBottomSafeAreaPadding
            >
                <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mt3]}>{translate('workspace.card.issueNewCard.letsDoubleCheck')}</Text>
                <Text style={[styles.textSupporting, styles.ph5, styles.mv3]}>{translate(cardReadyTranslationKey)}</Text>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_CARDHOLDER}
                    name={translate(hasEnteredCardholderName ? 'workspace.card.issueNewCard.cardholderName' : 'workspace.card.issueNewCard.cardholder')}
                    onPress={hasEnteredCardholderName ? () => editStep(CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS) : undefined}
                    value={cardholder}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                />
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_CARD_TYPE}
                    name={translate('workspace.card.issueNewCard.cardType')}
                    onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.CARD_TYPE)}
                    value={data?.cardType ? translate(`workspace.card.issueNewCard.${data.cardType}Card`) : undefined}
                />
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_LIMIT}
                    name={translate('workspace.card.issueNewCard.limit')}
                    onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.LIMIT_TYPE)}
                    value={limitTitle}
                />
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_LIMIT_TYPE}
                    name={translate('workspace.card.issueNewCard.limitType')}
                    onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.LIMIT_TYPE)}
                    value={translationForLimitType ? translate(translationForLimitType) : undefined}
                />
                {!!expirationDateTitle && shouldShowExpirationDate && (
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_EXPIRATION_DATE}
                        name={translate('workspace.card.issueNewCard.expirationDate')}
                        onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.SPEND_RULES)}
                        value={expirationDateTitle}
                    />
                )}
                {isSpendRuleApplied && areRulesEnabled && (
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_RESTRICTIONS}
                        name={translate('common.restrictions')}
                        onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.SPEND_RULES)}
                        value={cardRuleRestrictionsTitle}
                    />
                )}
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_CARD_NAME}
                    name={translate('workspace.card.issueNewCard.cardName')}
                    onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.CARD_NAME)}
                    value={data?.cardTitle}
                />
                {isShippingAddressStepShown && (
                    <MenuItemField
                        name={translate('workspace.card.issueNewCard.shippingAddress')}
                        onPress={() => editStep(CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS)}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE_EXPENSIFY_CARD.ISSUE_CARD_SHIPPING_ADDRESS}
                        value={shippingAddressTitle}
                        forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    />
                )}
                {isPhoneNumberStepShown && (
                    <MenuItem.Root
                        onPress={callIfAuthenticated(() => editStep(CONST.EXPENSIFY_CARD.STEP.PHONE_NUMBER), session)}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE_EXPENSIFY_CARD.ISSUE_CARD_PHONE_NUMBER}
                    >
                        <MenuItemField.Row
                            name={translate('common.phoneNumber')}
                            value={shippingAddress?.phoneNumber}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                        >
                            {isPhoneNumberMissing && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        {isPhoneNumberMissing && (
                            <MenuItem.HelpText
                                isError
                                message={translate('common.error.fieldRequired')}
                            />
                        )}
                    </MenuItem.Root>
                )}
                <View style={[styles.mh5, styles.pb5, styles.mt3, styles.flexGrow1, styles.justifyContentEnd]}>
                    <FormAlertWithSubmitButton
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CONFIRM_SUBMIT}
                        buttonRef={submitButton}
                        message={errorMessage}
                        isAlertVisible={!!errorMessage}
                        isDisabled={isOffline || shouldDisableSubmitButton || isPhoneNumberMissing}
                        isMessageHtml={shouldDisableSubmitButton}
                        isLoading={issueNewCard?.isLoading}
                        onSubmit={issueCard}
                        buttonText={translate('workspace.card.issueCard')}
                    />
                </View>
            </ScrollView>
        </InteractiveStepWrapper>
    );
}

export default ConfirmationStep;
