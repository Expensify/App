import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import type {SearchQueryJSON} from '@components/Search/types';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {saveSearch} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchSavedSearchParamList} from '@libs/Navigation/types';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import StringUtils from '@libs/StringUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/SearchSavedSearchRenameForm';

import React from 'react';

type SavedSearchRenamePageProps = PlatformStackScreenProps<SearchSavedSearchParamList, typeof SCREENS.SEARCH.SAVED_SEARCH_RENAME_RHP>;

function SavedSearchRenamePage({route}: SavedSearchRenamePageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {id} = route.params;
    const [savedSearch] = useOnyx(ONYXKEYS.SAVED_SEARCHES, {selector: (savedSearches) => savedSearches?.[id]});
    const q = savedSearch?.query;
    const {inputCallbackRef} = useAutoFocusInput(true);

    const applyFiltersAndNavigate = (newName: string) => {
        if (!q) {
            return;
        }

        Navigation.dismissModal();
        Navigation.isNavigationReady().then(() => {
            Navigation.navigate(
                ROUTES.SEARCH_ROOT.getRoute({
                    query: q,
                    name: newName,
                    searchKey: savedSearchIDToSearchKey(id),
                }),
            );
        });
    };

    const onSaveSearch = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SEARCH_SAVED_SEARCH_RENAME_FORM>) => {
        if (!q) {
            return;
        }

        const newName = values[INPUT_IDS.NAME].trim();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- preserves the empty-object fallback passed to saveSearch when a saved search query fails to parse
        const queryJSON = buildSearchQueryJSON(q) ?? ({} as SearchQueryJSON);

        saveSearch({
            id,
            queryJSON,
            newName,
        });

        applyFiltersAndNavigate(newName);
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SEARCH_SAVED_SEARCH_RENAME_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.SEARCH_SAVED_SEARCH_RENAME_FORM> =>
        getFieldRequiredErrors(values, [INPUT_IDS.NAME], translate);

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            testID="SavedSearchRenamePage"
            shouldShowOfflineIndicatorInWideScreen
            offlineIndicatorStyle={styles.mtAuto}
            includeSafeAreaPaddingBottom
        >
            <FullPageNotFoundView shouldShow={!savedSearch}>
                <HeaderWithBackButtonAndTitle title={translate('common.rename')} />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.SEARCH_SAVED_SEARCH_RENAME_FORM}
                    submitButtonText={translate('common.save')}
                    onSubmit={(values) => onSaveSearch({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                    validate={(values) => validate({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                    style={[styles.mh5, styles.flex1]}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                >
                    <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.NAME}
                                label={translate('search.searchName')}
                                accessibilityLabel={translate('search.searchName')}
                                role={CONST.ROLE.PRESENTATION}
                                ref={inputCallbackRef}
                                defaultValue={savedSearch?.name}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                autoGrowSingleLine
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default SavedSearchRenamePage;
