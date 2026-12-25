import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {shouldUseUpdateNetSuiteTokens} from '@libs/actions/connections';
import {connectPolicyToNetSuite, updateNetSuiteTokens} from '@libs/actions/connections/NetSuiteCommands';
import {isMobileSafari} from '@libs/Browser';
import {addErrorMessage} from '@libs/ErrorUtils';
import Parser from '@libs/Parser';

import NetSuiteTokenAuthenticationLink from '@pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteTokenAuthenticationLink';
import type {CustomSubPageTokenInputProps} from '@pages/workspace/accounting/netsuite/types';
import {hasNetSuiteOAuthConnection} from '@pages/workspace/accounting/netsuite/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/NetSuiteTokenInputForm';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

import connectToNetSuiteOAuthSetup from './connectToNetSuiteOAuthSetup';

function NetSuiteTokenInputForm({onNext, policyID, isOAuthFlow, isMigration, shouldShowTokenAuthenticationLink}: CustomSubPageTokenInputProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const policy = usePolicy(policyID);
    const {inputCallbackRef} = useAutoFocusInput();
    const {environmentURL} = useEnvironment();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const formInputs = isOAuthFlow ? [INPUT_IDS.NETSUITE_ACCOUNT_ID] : Object.values(INPUT_IDS);

    const validate = (formValues: FormOnyxValues<typeof ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM> = {};
        const inputs = isOAuthFlow ? [INPUT_IDS.NETSUITE_ACCOUNT_ID] : Object.values(INPUT_IDS);

        for (const formInput of inputs) {
            if (formValues[formInput]) {
                continue;
            }
            addErrorMessage(errors, formInput, translate('common.error.fieldRequired'));
        }
        return errors;
    };

    const connectPolicy = (formValues: FormOnyxValues<typeof ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM>) => {
        if (!policyID) {
            return;
        }

        if (isOAuthFlow) {
            connectToNetSuiteOAuthSetup(policyID, formValues[INPUT_IDS.NETSUITE_ACCOUNT_ID], environmentURL, isMigration, session);
            return;
        }

        // An OAuth connection is unverified until its first sync succeeds, but it can hold the settings of the TBA connection that it replaced.
        // A new connection resets those settings. Therefore the form always updates the tokens of an OAuth connection.
        if (hasNetSuiteOAuthConnection(policy) || shouldUseUpdateNetSuiteTokens(policy)) {
            updateNetSuiteTokens(policyID, formValues);
        } else {
            connectPolicyToNetSuite(policyID, formValues, getReviewWorkspaceSettingsTaskCompletion());
        }
        onNext();
    };

    return (
        <>
            <Text style={[styles.textHeadlineLineHeightXXL, styles.mb6, styles.ph5]}>{translate(`workspace.netsuite.tokenInput.formSteps.enterCredentials.title`)}</Text>
            <FormProvider
                formID={ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM}
                style={[styles.flexGrow1, styles.ph5]}
                validate={validate}
                onSubmit={connectPolicy}
                submitButtonText={translate(isOAuthFlow ? 'workspace.accounting.setup' : 'common.confirm')}
                shouldValidateOnBlur
                shouldValidateOnChange
                addBottomSafeAreaPadding={!isMobileSafari()}
                keyboardSubmitBehavior={isOAuthFlow ? CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_ONLY : undefined}
                shouldShowLoadingImmediatelyOnPress={!isOAuthFlow}
            >
                {formInputs.map((formInput, index) => (
                    <View
                        style={styles.mb4}
                        key={formInput}
                    >
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={formInput}
                            ref={index === 0 ? inputCallbackRef : undefined}
                            label={translate(`workspace.netsuite.tokenInput.formSteps.enterCredentials.formInputs.${formInput}`)}
                            aria-label={translate(`workspace.netsuite.tokenInput.formSteps.enterCredentials.formInputs.${formInput}`)}
                            role={CONST.ROLE.PRESENTATION}
                            spellCheck={false}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                        />
                        {formInput === INPUT_IDS.NETSUITE_ACCOUNT_ID && !isOAuthFlow && (
                            <View style={[styles.flexRow, styles.pt2]}>
                                <RenderHTML
                                    html={`<comment><muted-text>${Parser.replace(
                                        translate(`workspace.netsuite.tokenInput.formSteps.enterCredentials.${formInput}Description`),
                                    )}</muted-text></comment>`}
                                />
                            </View>
                        )}
                    </View>
                ))}
                {shouldShowTokenAuthenticationLink && <NetSuiteTokenAuthenticationLink policyID={policyID} />}
            </FormProvider>
        </>
    );
}

export default NetSuiteTokenInputForm;
