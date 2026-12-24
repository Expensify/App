import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PolicyFeature} from '@libs/PolicyUtils';

import type {AccessVariant} from '@pages/workspace/AccessOrNotFoundWrapper';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type {ConnectionName, PolicyFeatureName} from '@src/types/onyx/Policy';
import type {ReceiptErrors} from '@src/types/onyx/Transaction';

import type {StyleProp, ViewStyle} from 'react-native';

import isEmpty from 'lodash/isEmpty';
import React from 'react';

import type {ListItemComponent} from './SelectionList/ListItem/types';
import type {ConfirmButtonOptions, ListItem} from './SelectionList/types';

import ErrorMessageRow from './ErrorMessageRow';
import HeaderWithBackButtonAndTitle from './Header/composed/HeaderWithBackButtonAndTitle';
import OfflineWithFeedback from './OfflineWithFeedback';
import ScreenWrapper from './ScreenWrapper';
import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';

type SelectorType<T = string> = ListItem & {
    value: T;

    onPress?: () => void;
};

/**
 * `TItem` is the row type. It defaults to `SelectorType<T>`. A page whose rows carry more fields passes a handler
 * that takes its own row type, and `TItem` is inferred from that handler.
 */
type SelectionScreenProps<T = string, TItem extends SelectorType<T> = SelectorType<T>> = {
    /** Used to set the testID for tests */
    displayName: string;

    title?: TranslationPaths;
    headerContent?: React.ReactNode;
    listEmptyContent?: React.JSX.Element | null;

    /** Skip listEmptyContent when the list is empty because of search, not a missing dataset. */
    shouldShowListEmptyContent?: boolean;
    listFooterContent?: React.JSX.Element | null;

    /** Sections for the section list */
    data: Array<SelectorType<T> & NoInfer<TItem>>;

    /** Renderer for every item in the list. Defaults to SingleSelectListItem. */
    ListItem?: ListItemComponent<SelectorType<T> & NoInfer<TItem>>;

    /** Item `keyForList` to focus initially */
    initiallyFocusedOptionKey?: string | undefined;

    onSelectRow: (item: TItem) => void;
    onBackButtonPress?: () => void;
    policyID?: string;

    /** Defines which types of access should be verified */
    accessVariants?: AccessVariant[];

    /** The current feature name that the user tries to get access to */
    featureName?: PolicyFeatureName;

    /** The policy feature permission required to write to this screen. Defaults to accounting. */
    policyFeature?: PolicyFeature;

    /** Whether or not to block user from accessing the page */
    shouldBeBlocked?: boolean;

    connectionName: ConnectionName;

    /** The type of action that's pending  */
    pendingAction?: OnyxCommon.PendingAction | null;

    errors?: OnyxCommon.Errors | ReceiptErrors | null;
    errorRowStyles?: StyleProp<ViewStyle>;

    /** A function to run when the X button next to the error is clicked */
    onClose?: () => void;

    /** Whether to single execute `onRowSelect` - this prevents bugs related to double interactions */
    shouldSingleExecuteRowSelect?: boolean;

    /** Used for dynamic header title translation with parameters */
    headerTitleAlreadyTranslated?: string;

    /** Whether to update the focused index on a row select */
    shouldUpdateFocusedIndex?: boolean;

    shouldShowTextInput?: boolean;

    /** Maximum number of title lines per row. Values above 1 let the title wrap instead of truncating */
    titleNumberOfLines?: number;

    /** Maximum number of alternate text lines per row. Values above 1 let the alternate text wrap instead of truncating */
    alternateNumberOfSupportedLines?: number;

    textInputOptions?: {
        /** Label for the text input */
        label?: string;

        /** Value for the text input */
        value?: string;

        /** Callback to fire when the text input changes */
        onChangeText?: (text: string) => void;

        /** Message shown above the list, e.g. when a search matches nothing */
        headerMessage?: string;
    };

    /** Footer save button. When omitted, tapping a row still commits immediately. */
    confirmButtonOptions?: ConfirmButtonOptions<SelectorType<T> & NoInfer<TItem>>;
};

function SelectionScreen<T = string, TItem extends SelectorType<T> = SelectorType<T>>({
    displayName,
    title,
    headerContent,
    listEmptyContent,
    shouldShowListEmptyContent,
    listFooterContent,
    data,
    ListItem = SingleSelectListItem,
    initiallyFocusedOptionKey,
    onSelectRow,
    onBackButtonPress,
    policyID,
    accessVariants,
    featureName,
    policyFeature = CONST.POLICY.POLICY_FEATURE.ACCOUNTING,
    shouldBeBlocked,
    connectionName,
    pendingAction,
    errors,
    errorRowStyles,
    onClose,
    shouldSingleExecuteRowSelect,
    headerTitleAlreadyTranslated,
    shouldShowTextInput,
    textInputOptions,
    shouldUpdateFocusedIndex = false,
    titleNumberOfLines,
    alternateNumberOfSupportedLines = 2,
    confirmButtonOptions,
}: SelectionScreenProps<T, TItem>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const isConnectionEmpty = isEmpty(policy?.connections?.[connectionName]);

    // Searchable selectors pin the selected option to the top upstream (in useSelectionListSearch or the caller's own
    // search logic). These anti-jump list props keep that pinned row visible: mount-scroll is off because the pinned
    // row is already at the top, and maintaining scroll position is disabled so clearing the search returns to the top.
    // This only applies to searchable selectors.
    const isSearchableList = !!(shouldShowTextInput ?? textInputOptions?.label);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={accessVariants}
            featureName={featureName}
            policyFeature={policyFeature}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={isConnectionEmpty || shouldBeBlocked}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID={displayName}
            >
                <HeaderWithBackButtonAndTitle
                    title={headerTitleAlreadyTranslated ?? (title ? translate(title) : '')}
                    onBackButtonPress={onBackButtonPress}
                />
                {headerContent}
                <OfflineWithFeedback
                    pendingAction={pendingAction}
                    style={[styles.flex1]}
                    contentContainerStyle={[styles.flex1]}
                    shouldDisableOpacity={!data.length}
                >
                    <SelectionList
                        data={data}
                        ListItem={ListItem}
                        onSelectRow={onSelectRow}
                        showScrollIndicator
                        shouldShowTooltips={false}
                        initiallyFocusedItemKey={initiallyFocusedOptionKey}
                        textInputOptions={textInputOptions}
                        listEmptyContent={listEmptyContent}
                        shouldShowListEmptyContent={shouldShowListEmptyContent}
                        shouldShowTextInput={shouldShowTextInput}
                        listFooterContent={listFooterContent}
                        shouldSingleExecuteRowSelect={shouldSingleExecuteRowSelect}
                        shouldUpdateFocusedIndex={isSearchableList || shouldUpdateFocusedIndex}
                        shouldScrollToFocusedIndexOnMount={!isSearchableList}
                        disableMaintainingScrollPosition={isSearchableList}
                        alternateNumberOfSupportedLines={alternateNumberOfSupportedLines}
                        titleNumberOfLines={titleNumberOfLines}
                        addBottomSafeAreaPadding
                        confirmButtonOptions={confirmButtonOptions}
                        shouldFooterBeInsideList={shouldFooterBeInsideList}
                    >
                        <ErrorMessageRow
                            errors={errors}
                            errorRowStyles={errorRowStyles}
                            onDismiss={onClose}
                        />
                    </SelectionList>
                </OfflineWithFeedback>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export type {SelectionScreenProps, SelectorType};

export default SelectionScreen;
