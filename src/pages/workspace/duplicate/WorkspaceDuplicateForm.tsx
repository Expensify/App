import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import AvatarWithImagePicker from '@components/AvatarWithImagePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {generatePolicyID, setDuplicateWorkspaceData} from '@libs/actions/Policy/Policy';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import {addErrorMessage} from '@libs/ErrorUtils';
import getFirstAlphaNumericCharacter from '@libs/getFirstAlphaNumericCharacter';
import StringUtils from '@libs/StringUtils';
import {isRequiredFulfilled} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/WorkspaceDuplicateForm';

import React, {useState} from 'react';
import {View} from 'react-native';

type WorkspaceDuplicateFormProps = {
    policyID?: string;
};

function WorkspaceDuplicateForm({policyID}: WorkspaceDuplicateFormProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ImageCropSquareMask']);
    const styles = useThemeStyles();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Camera']);
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const policy = usePolicy(policyID);
    const defaultWorkspaceName = `${policy?.name} (${translate('workspace.common.duplicateWorkspacePrefix')})`;

    // The workspace name is a single-line value, so validate and save it with any pasted line breaks turned into spaces.
    const normalizeNameValues = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_DUPLICATE_FORM>) => ({
        ...values,
        [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME]),
    });

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_DUPLICATE_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_DUPLICATE_FORM> = {};
        const name = values.name.trim();

        if (!isRequiredFulfilled(name)) {
            errors.name = translate('workspace.editor.nameIsRequiredError');
        } else if ([...name].length > CONST.TITLE_CHARACTER_LIMIT) {
            // Uses the spread syntax to count the number of Unicode code points instead of the number of UTF-16
            // code units.
            addErrorMessage(errors, 'name', translate('common.error.characterLimitExceedCounter', [...name].length, CONST.TITLE_CHARACTER_LIMIT));
        }

        return errors;
    };

    const onSubmit = ({name, avatarFile}: {name?: string; avatarFile?: File | CustomRNImageManipulatorResult}) => {
        if (!policyID) {
            return;
        }
        const newPolicyID = generatePolicyID();
        setDuplicateWorkspaceData({policyID: newPolicyID, name, fileURI: avatarFile?.uri});
        Navigation.navigate(ROUTES.WORKSPACE_DUPLICATE_SELECT_FEATURES.getRoute(policyID));
    };

    const [workspaceNameFirstCharacter, setWorkspaceNameFirstCharacter] = useState(defaultWorkspaceName ?? '');

    const [workspaceAvatar, setWorkspaceAvatar] = useState<{avatarUri: string | null; avatarFileName?: string | null; avatarFileType?: string | null}>({
        avatarUri: null,
        avatarFileName: null,
        avatarFileType: null,
    });
    const [avatarFile, setAvatarFile] = useState<File | CustomRNImageManipulatorResult | undefined>();

    const stashedLocalAvatarImage = workspaceAvatar?.avatarUri ?? undefined;

    const workspaceAvatarNode = (
        <WorkspaceAvatar
            source={stashedLocalAvatarImage}
            size={CONST.AVATAR_SIZE.XXXX_LARGE}
            name={workspaceNameFirstCharacter}
            avatarID={policyID ?? CONST.DEFAULT_NUMBER_ID}
        />
    );

    return (
        <>
            <HeaderWithBackButtonAndTitle title={translate('workspace.common.duplicateWorkspace')} />
            <ScrollView
                contentContainerStyle={styles.flexGrow1}
                keyboardShouldPersistTaps="always"
            >
                <View style={[styles.ph5, styles.pv3]}>
                    <Text style={[styles.mb3, styles.textHeadline]}>{translate('workspace.duplicateWorkspace.title')}</Text>
                </View>
                <AvatarWithImagePicker
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DUPLICATE_AVATAR}
                    isUsingDefaultAvatar={!stashedLocalAvatarImage}
                    source={stashedLocalAvatarImage}
                    avatar={workspaceAvatarNode}
                    onImageSelected={(image) => {
                        setAvatarFile(image);
                        setWorkspaceAvatar({avatarUri: image.uri ?? '', avatarFileName: image.name ?? '', avatarFileType: image.type});
                    }}
                    onImageRemoved={() => {
                        setAvatarFile(undefined);
                        setWorkspaceAvatar({avatarUri: null, avatarFileName: null, avatarFileType: null});
                    }}
                    editIcon={expensifyIcons.Camera}
                    editIconStyle={styles.smallEditIconAccount}
                    style={[styles.w100, styles.alignItemsCenter, styles.mv4, styles.mb6, styles.alignSelfCenter, styles.ph5]}
                    editorMaskImage={icons.ImageCropSquareMask}
                />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_DUPLICATE_FORM}
                    submitButtonText={translate('common.next')}
                    style={[styles.flexGrow1, styles.ph5]}
                    scrollContextEnabled
                    validate={(values) => validate(normalizeNameValues(values))}
                    onSubmit={(val) =>
                        onSubmit({
                            name: StringUtils.lineBreaksToSpaces(val[INPUT_IDS.NAME]),
                            avatarFile,
                        })
                    }
                    enabledWhenOffline
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={styles.mb4}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                role={CONST.ROLE.PRESENTATION}
                                inputID={INPUT_IDS.NAME}
                                label={translate('workspace.common.workspaceName')}
                                accessibilityLabel={translate('workspace.common.workspaceName')}
                                spellCheck={false}
                                defaultValue={defaultWorkspaceName}
                                onChangeText={(str) => {
                                    if (getFirstAlphaNumericCharacter(str) === getFirstAlphaNumericCharacter(workspaceNameFirstCharacter)) {
                                        return;
                                    }
                                    setWorkspaceNameFirstCharacter(str);
                                }}
                                ref={inputCallbackRef}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                autoGrowSingleLine
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScrollView>
        </>
    );
}

export default WorkspaceDuplicateForm;
