/**
 * Renders the natural-language ("Describe your search") input that parses a plain-English
 * query into a structured search URL and navigates the user to the results.
 */
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import ScrollView from '@components/ScrollView';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import {parseExpenseFilters} from '@libs/actions/Search';
import isEnterWhileComposition from '@libs/KeyboardShortcut/isEnterWhileComposition';
import {getFilterFromQuery} from '@libs/SearchQueryUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef, useState} from 'react';
import {Platform, View} from 'react-native';
import Onyx from 'react-native-onyx';

type SearchNLFilterContentProps = {
    /** Called with the destination route once the query is successfully parsed */
    onSuccess: (route: Route) => void;

    /** Optional style override for the input container */
    containerStyle?: StyleProp<ViewStyle>;

    /** Optional style override for the submit button container */
    buttonContainerStyle?: StyleProp<ViewStyle>;

    /** Size of the submit button */
    size?: Exclude<ValueOf<typeof CONST.BUTTON_SIZE>, typeof CONST.BUTTON_SIZE.SMALL>;

    /** The full-screen filter requests focus after navigation. The popup leaves focus unchanged. */
    autoFocus?: boolean;
};

function SearchNLFilterContent({onSuccess, containerStyle, buttonContainerStyle, size = CONST.BUTTON_SIZE.MEDIUM, autoFocus}: SearchNLFilterContentProps) {
    const {inputCallbackRef} = useAutoFocusInput();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const [nlQuery, setNlQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const {currentSearchQueryJSON} = useSearchQueryContext();

    const isMounted = useRef(true);
    useEffect(
        () => () => {
            isMounted.current = false;
        },
        [],
    );

    const submitQuery = async () => {
        if (isLoading || isOffline) {
            return;
        }
        const trimmedQuery = nlQuery.trim();
        if (!trimmedQuery) {
            return;
        }
        setIsLoading(true);
        setErrorMessage('');
        const activePolicyID = await Onyx.get(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
        const {value: queryPolicyIDValues, isNegated: isPolicyIDNegated} = getFilterFromQuery(currentSearchQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
        const policyID = !isPolicyIDNegated && queryPolicyIDValues?.at(0) ? queryPolicyIDValues.at(0) : activePolicyID;
        parseExpenseFilters(trimmedQuery, policyID)
            .then((result) => {
                if (!isMounted.current) {
                    return;
                }
                setIsLoading(false);
                if (!result) {
                    return;
                }
                if (result.success) {
                    let searchQuery: string;
                    try {
                        searchQuery = new URL(result.searchURL).searchParams.get('q') ?? '';
                    } catch {
                        setErrorMessage(translate('common.genericErrorMessage'));
                        return;
                    }
                    onSuccess(ROUTES.SEARCH_ROOT.getRoute({query: searchQuery}));
                } else {
                    setErrorMessage(result.message);
                }
            })
            .catch(() => {
                if (!isMounted.current) {
                    return;
                }
                setIsLoading(false);
                setErrorMessage(translate('common.genericErrorMessage'));
            });
    };

    return (
        <View style={[styles.flex1]}>
            <ScrollView
                style={[styles.flex1]}
                contentContainerStyle={[styles.ph5, styles.pt4, containerStyle]}
            >
                <Text style={styles.mb5}>{translate('search.filters.describeSearch.description')}</Text>
                <TextInput
                    label={translate('search.filters.describeSearch.inputLabel')}
                    accessibilityLabel={translate('search.filters.describeSearch.inputLabel')}
                    role={CONST.ROLE.PRESENTATION}
                    value={nlQuery}
                    onChangeText={setNlQuery}
                    onKeyPress={(e) => {
                        if (Platform.OS !== 'web') {
                            return;
                        }
                        // On web, nativeEvent is a native DOM KeyboardEvent; the cast is safe for IME composition detection.
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                        if (e.nativeEvent.key !== 'Enter' || ('shiftKey' in e.nativeEvent && e.nativeEvent.shiftKey) || isEnterWhileComposition(e as unknown as KeyboardEvent)) {
                            return;
                        }
                        e.preventDefault();
                        submitQuery();
                    }}
                    ref={autoFocus ? (ref) => inputCallbackRef(isTextInputRef(ref) ? ref : null) : undefined}
                    autoGrowHeight
                    maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                />
            </ScrollView>
            <View style={buttonContainerStyle ?? [styles.m4, styles.mb5]}>
                <FormHelpMessage
                    isError
                    message={errorMessage}
                />
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.DESCRIBE_SEARCH_SUBMIT_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={size}
                    isLoading={isLoading}
                    isDisabled={isLoading || isOffline || !nlQuery.trim()}
                    onPress={submitQuery}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('search.filters.describeSearch.buttonText')}</Button.Text>
                </Button>
            </View>
        </View>
    );
}

export default SearchNLFilterContent;
