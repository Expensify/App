import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {buildSearchBoxTextQueryJSON, getKeywordQueryWithCurrentSearchContext, getQueryWithUpdatedValues} from '@libs/SearchQueryUtils';
import {getKeywordQueryForSearchInput} from '@libs/SearchQueryValueUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import KeyboardUtils from '@src/utils/keyboard';

// NOTE: This component has a static twin in SearchPageNarrow/StaticSearchPageInput.tsx
// used for fast perceived performance. If you change the UI here, verify the
// static version still looks visually identical.
import React, {useState} from 'react';

type SearchPageInputProps = {
    queryJSON: SearchQueryJSON;
    onFocus?: () => void;
};

function SearchPageInput({queryJSON, onFocus}: SearchPageInputProps) {
    const {translate} = useLocalize();
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {currentSearchKey, pendingCardSearchQueryJSON} = useSearchQueryContext();

    const [textInputValue, setTextInputValue] = useState('');

    const keywordFilters = queryJSON.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD)?.filters ?? [];
    const keywordQuery = getKeywordQueryForSearchInput(
        keywordFilters.map((keyword) => keyword.value.toString()),
        queryJSON.type,
    );
    const [prevKeywordQuery, setPrevKeywordQuery] = useState('');

    if (keywordQuery !== prevKeywordQuery) {
        setTextInputValue(keywordQuery);
        setPrevKeywordQuery(keywordQuery);
    }

    function submitSearch(query: string) {
        const queryWithContext = getKeywordQueryWithCurrentSearchContext(query, queryJSON);
        // queryWithContext is derived from queryJSON whose amount filters are already in backend cents,
        // so skip the amount conversion to avoid multiplying the value by 100 again on every keyword change.
        const updatedQuery = getQueryWithUpdatedValues(queryWithContext, true, policies);

        if (!updatedQuery) {
            return;
        }

        // Typed short report references become the Report ID filter, shown as its pill, so the box keeps only the keywords
        const textQueryJSON = buildSearchBoxTextQueryJSON(query, queryJSON.type);
        if (textQueryJSON?.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID)) {
            const textKeywords = textQueryJSON.flatFilters.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD)?.filters ?? [];
            setTextInputValue(
                getKeywordQueryForSearchInput(
                    textKeywords.map((keyword) => keyword.value.toString()),
                    queryJSON.type,
                ),
            );
        }

        // A keyword narrows the current search, so it keeps the same search key and any pending default feed.
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: updatedQuery, searchKey: currentSearchKey, resolveCardFeed: pendingCardSearchQueryJSON ? 'true' : undefined}));
    }

    return (
        <TextInput
            value={textInputValue}
            onChangeText={setTextInputValue}
            role={CONST.ROLE.SEARCHBOX}
            placeholder={translate('search.searchPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            enterKeyHint="search"
            accessibilityLabel={translate('search.searchPlaceholder')}
            maxLength={CONST.SEARCH_QUERY_LIMIT}
            onSubmitEditing={() => {
                if (shouldUseNarrowLayout) {
                    KeyboardUtils.dismiss().then(() => submitSearch(textInputValue));
                    return;
                }
                submitSearch(textInputValue);
            }}
            containerStyles={[shouldUseNarrowLayout ? styles.flex1 : undefined]}
            textInputContainerStyles={shouldUseNarrowLayout ? [styles.border, styles.borderRadiusComponentNormal, styles.appBG, styles.p2] : [styles.pb0, styles.ph2]}
            inputStyle={shouldUseNarrowLayout ? [styles.w100, styles.textLabel] : [styles.w100, styles.lineHeightUndefined, styles.fontSizeLabel]}
            touchableInputWrapperStyle={shouldUseNarrowLayout ? styles.h11 : styles.searchPageInputWideTouchableWrapper}
            clearButtonStyle={shouldUseNarrowLayout ? undefined : styles.mh0}
            clearButtonIconSize={shouldUseNarrowLayout ? undefined : variables.iconSizeSmall}
            placeholderTextColor={theme.textSupporting}
            shouldShowClearButton={!!textInputValue}
            shouldHideClearButton={false}
            clearButtonSentryLabel={CONST.SENTRY_LABEL.SEARCH.PAGE_INPUT_CLEAR_BUTTON}
            onClearInput={() => {
                setTextInputValue('');
                submitSearch('');
            }}
            onFocus={onFocus}
        />
    );
}

export default SearchPageInput;
export type {SearchPageInputProps};
