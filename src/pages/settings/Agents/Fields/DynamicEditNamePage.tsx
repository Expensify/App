import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAgentAccountID from '@hooks/useAgentAccountID';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateAgentName} from '@libs/actions/Agent';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/EditAgentNameForm';

import React from 'react';

type DynamicEditNamePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_NAME>;

function DynamicEditNamePage({route, navigation}: DynamicEditNamePageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {accountID, personalDetailsAccountID, isSettling, fallbackDisplayName} = useAgentAccountID(route.params.accountID, navigation);
    const [personalDetails] = usePersonalDetail(personalDetailsAccountID);
    const displayName = personalDetails?.displayName ?? fallbackDisplayName;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.AGENT_EDIT_NAME.path);

    const {inputCallbackRef} = useAutoFocusInput(true);

    const handleSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM>) => {
        // A save while the agent is settling would write from an incomplete copy of its data.
        if (isSettling) {
            return;
        }
        const name = values[INPUT_IDS.FIRST_NAME].trim();
        if (name !== (displayName ?? '')) {
            updateAgentName(accountID, name, displayName ?? '');
        }
        Navigation.goBack(backPath);
    };

    return (
        <ScreenWrapper
            testID={DynamicEditNamePage.displayName}
            includeSafeAreaPaddingBottom
            offlineIndicatorStyle={styles.mtAuto}
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('editAgentNamePage.title')}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                formID={ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM}
                onSubmit={(values) => handleSubmit({...values, [INPUT_IDS.FIRST_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.FIRST_NAME])})}
                submitButtonText={translate('common.save')}
                style={[styles.flex1, styles.ph5]}
                enabledWhenOffline
                isSubmitDisabled={isSettling}
                shouldHideFixErrorsAlert
            >
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.FIRST_NAME}
                            label={translate('editAgentPage.agentName')}
                            accessibilityLabel={translate('editAgentPage.agentName')}
                            role={CONST.ROLE.PRESENTATION}
                            autoCapitalize="words"
                            spellCheck={false}
                            defaultValue={displayName ?? ''}
                            shouldFollowStoredValue
                            ref={inputCallbackRef}
                            maxAutoGrowHeight={maxAutoGrowHeight}
                            autoGrowSingleLine
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

DynamicEditNamePage.displayName = 'DynamicEditNamePage';

export default DynamicEditNamePage;
