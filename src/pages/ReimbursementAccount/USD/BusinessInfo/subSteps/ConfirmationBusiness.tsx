import CheckboxWithLabel from '@components/CheckboxWithLabel';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasKey} from '@libs/ObjectUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import isIncorporationType from '@pages/ReimbursementAccount/USD/utils/isIncorporationType';
import getSubStepValues from '@pages/ReimbursementAccount/utils/getSubStepValues';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

const BUSINESS_INFO_STEP_KEYS = INPUT_IDS.BUSINESS_INFO_STEP;
const BUSINESS_INFO_STEP_INDEXES = CONST.REIMBURSEMENT_ACCOUNT.SUBSTEP_INDEX.BUSINESS_INFO;

function ConfirmCompanyLabel() {
    const {translate} = useLocalize();

    return (
        <Text>
            {`${translate('businessInfoStep.confirmCompanyIsNot')} `}
            <TextLink
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_RESTRICTED_BUSINESSES_LINK}
                href={CONST.LIST_OF_RESTRICTED_BUSINESSES}
            >{`${translate('businessInfoStep.listOfRestrictedBusinesses')}.`}</TextLink>
        </Text>
    );
}

function ConfirmationBusiness({onNext, onMove}: SubPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);

    const values = getSubStepValues(BUSINESS_INFO_STEP_KEYS, reimbursementAccountDraft, reimbursementAccount);
    // The form stores both fields as plain strings, so only known keys can build a translation path.
    const incorporationType = values[BUSINESS_INFO_STEP_KEYS.INCORPORATION_TYPE];
    const validIncorporationType = isIncorporationType(incorporationType) ? incorporationType : undefined;
    const incorporationState = values[BUSINESS_INFO_STEP_KEYS.INCORPORATION_STATE];

    const validate = (formValues: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors = getFieldRequiredErrors(formValues, [BUSINESS_INFO_STEP_KEYS.HAS_NO_CONNECTION_TO_CANNABIS], translate);

        if (!formValues.hasNoConnectionToCannabis) {
            errors.hasNoConnectionToCannabis = translate('bankAccount.error.restrictedBusiness');
        }

        return errors;
    };

    const confirmCompanyInformation = () => {
        if (!validIncorporationType) {
            onMove(BUSINESS_INFO_STEP_INDEXES.COMPANY_TYPE);
            return;
        }

        onNext();
    };

    const defaultCheckboxState = reimbursementAccountDraft?.[BUSINESS_INFO_STEP_KEYS.HAS_NO_CONNECTION_TO_CANNABIS] ?? false;

    return (
        <ScrollView contentContainerStyle={styles.flexGrow1}>
            <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mb3]}>{translate('businessInfoStep.letsDoubleCheck')}</Text>
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_NAME}
                name={translate('businessInfoStep.businessName')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.BUSINESS_NAME);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.COMPANY_NAME]}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_TAX_ID}
                name={translate('businessInfoStep.taxIDNumber')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.TAX_ID_NUMBER);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.COMPANY_TAX_ID]}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_ADDRESS}
                name={translate('common.companyAddress')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.COMPANY_ADDRESS);
                }}
                value={`${values[BUSINESS_INFO_STEP_KEYS.STREET]}, ${values[BUSINESS_INFO_STEP_KEYS.CITY]}, ${values[BUSINESS_INFO_STEP_KEYS.STATE]} ${values[BUSINESS_INFO_STEP_KEYS.ZIP_CODE]}`}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_PHONE}
                name={translate('common.phoneNumber')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.PHONE_NUMBER);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.COMPANY_PHONE]}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_WEBSITE}
                name={translate('businessInfoStep.companyWebsite')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.COMPANY_WEBSITE);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.COMPANY_WEBSITE]}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_TYPE}
                name={translate('businessInfoStep.companyType')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.COMPANY_TYPE);
                }}
                value={validIncorporationType ? translate(`businessInfoStep.incorporationType.${validIncorporationType}`) : undefined}
            >
                {!validIncorporationType && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
            </MenuItemField>
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_INCORPORATION_DATE}
                name={translate('businessInfoStep.incorporationDate')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.INCORPORATION_DATE);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.INCORPORATION_DATE]}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_INCORPORATION_STATE}
                name={translate('businessInfoStep.incorporationState')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.INCORPORATION_STATE);
                }}
                value={hasKey(COMMON_CONST.STATES, incorporationState) ? translate(`allStates.${incorporationState}.stateName`) : undefined}
            />
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.BUSINESS_INFO_INDUSTRY_CODE}
                name={translate('companyStep.industryClassificationCode')}
                onPress={() => {
                    onMove(BUSINESS_INFO_STEP_INDEXES.INCORPORATION_CODE);
                }}
                value={values[BUSINESS_INFO_STEP_KEYS.INCORPORATION_CODE]}
            />
            <FormProvider
                formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
                validate={validate}
                onSubmit={confirmCompanyInformation}
                scrollContextEnabled
                submitButtonText={translate('common.confirm')}
                style={[styles.mh5, styles.flexGrow1]}
                enabledWhenOffline={false}
                shouldHideFixErrorsAlert
            >
                <InputWrapper
                    InputComponent={CheckboxWithLabel}
                    aria-label={`${translate('businessInfoStep.confirmCompanyIsNot')} ${translate('businessInfoStep.listOfRestrictedBusinesses')}`}
                    inputID={BUSINESS_INFO_STEP_KEYS.HAS_NO_CONNECTION_TO_CANNABIS}
                    defaultValue={defaultCheckboxState}
                    LabelComponent={ConfirmCompanyLabel}
                    style={[styles.mt3]}
                    shouldSaveDraft
                />
            </FormProvider>
        </ScrollView>
    );
}

export default ConfirmationBusiness;
