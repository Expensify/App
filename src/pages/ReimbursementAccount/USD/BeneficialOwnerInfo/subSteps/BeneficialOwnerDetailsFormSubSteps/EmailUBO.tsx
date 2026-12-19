/** Collect the email used to identify a beneficial owner's Expensify account. */
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import SingleFieldStep from '@components/SubStepForms/SingleFieldStep';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReimbursementAccountStepFormSubmit from '@hooks/useReimbursementAccountStepFormSubmit';
import type {SubPageProps} from '@hooks/useSubPage/types';

import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {SafeString, Str} from 'expensify-common';
import React from 'react';

type EmailUBOProps = SubPageProps & {beneficialOwnerBeingModifiedID: string};

function EmailUBO({onNext, onMove, isEditing, beneficialOwnerBeingModifiedID}: EmailUBOProps) {
    const {translate} = useLocalize();
    const {PREFIX, EMAIL} = CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
    const emailInputID = `${PREFIX}_${beneficialOwnerBeingModifiedID}_${EMAIL}` as const;
    const [emailDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, {selector: (draft) => draft?.[emailInputID]});
    const submitStep = useReimbursementAccountStepFormSubmit({fieldIds: [emailInputID], onNext, shouldSaveDraft: isEditing});

    const onSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => {
        submitStep({...values, [emailInputID]: SafeString(values[emailInputID]).trim()});
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors = getFieldRequiredErrors(values, [emailInputID], translate);
        const email = SafeString(values[emailInputID]).trim();
        if (email && !Str.isValidEmail(email)) {
            errors[emailInputID] = translate('bankAccount.error.email');
        }
        return errors;
    };

    return (
        <SingleFieldStep<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>
            isEditing={isEditing}
            onNext={onNext}
            onMove={onMove}
            formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
            formTitle={translate('common.email')}
            onSubmit={onSubmit}
            validate={validate}
            inputId={emailInputID}
            inputLabel={translate('common.email')}
            inputMode={CONST.INPUT_MODE.EMAIL}
            autoComplete="email"
            sentryLabel={CONST.SENTRY_LABEL.BANK_ACCOUNT.BENEFICIAL_OWNER_EMAIL}
            defaultValue={SafeString(emailDraft)}
            shouldShowHelpLinks={false}
            enabledWhenOffline
        />
    );
}

export default EmailUBO;
