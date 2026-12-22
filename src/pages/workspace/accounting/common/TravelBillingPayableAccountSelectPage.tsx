import BlockingView from '@components/BlockingViews/BlockingView';
import type {SelectionScreenProps, SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AccessVariant} from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type {ReceiptErrors} from '@src/types/onyx/Transaction';

import React from 'react';

import useTravelBillingSelection from './useTravelBillingSelection';

type TravelBillingPayableAccountSelectPageProps = {
    policyID: string;
    displayName: string;
    title?: TranslationPaths;
    data: Array<SelectorType<string>>;
    /** Every option when data is filtered by a search query, so a hidden saved or staged row can still be saved. Defaults to data. */
    allData?: Array<SelectorType<string>>;
    textInputOptions?: SelectionScreenProps['textInputOptions'];
    shouldShowListEmptyContent?: boolean;
    /** Defaults to the selected row in data; searchable callers pass the key from their unfiltered list. */
    initiallyFocusedOptionKey?: string;
    connectionName: ConnectionName;
    emptyStateTitle: TranslationPaths;
    emptyStateSubtitle: TranslationPaths;
    emptyStateSubtitleAlreadyTranslated?: string;
    accessVariants?: AccessVariant[];
    shouldBeBlocked?: boolean;
    pendingAction?: OnyxCommon.PendingAction | null;
    errors?: OnyxCommon.Errors | ReceiptErrors | null;
    onSelect: (row: SelectorType<string>) => void;
    onBack: () => void;
    onClose: () => void;
};

function TravelBillingPayableAccountSelectPage({
    policyID,
    displayName,
    title = 'workspace.common.travelBillingPayableAccount',
    data,
    allData,
    textInputOptions,
    shouldShowListEmptyContent,
    initiallyFocusedOptionKey,
    connectionName,
    emptyStateTitle,
    emptyStateSubtitle,
    emptyStateSubtitleAlreadyTranslated,
    accessVariants = [CONST.POLICY.ACCESS_VARIANTS.ADMIN],
    shouldBeBlocked,
    pendingAction,
    errors,
    onSelect,
    onBack,
    onClose,
}: TravelBillingPayableAccountSelectPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const {data: draftData, selectOption, confirmButtonOptions} = useTravelBillingSelection(data, onSelect, allData);

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate(emptyStateTitle)}
            subtitle={emptyStateSubtitleAlreadyTranslated ?? translate(emptyStateSubtitle)}
            containerStyle={styles.pb10}
        />
    );

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={accessVariants}
            shouldBeBlocked={shouldBeBlocked}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName={displayName}
            title={title}
            data={draftData}
            textInputOptions={textInputOptions}
            shouldShowListEmptyContent={shouldShowListEmptyContent}
            onSelectRow={selectOption}
            shouldSingleExecuteRowSelect
            initiallyFocusedOptionKey={initiallyFocusedOptionKey ?? data.find((option) => option.isSelected)?.keyForList}
            listEmptyContent={listEmptyContent}
            connectionName={connectionName}
            onBackButtonPress={onBack}
            pendingAction={pendingAction}
            errors={errors}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={onClose}
            confirmButtonOptions={confirmButtonOptions}
        />
    );
}

export default TravelBillingPayableAccountSelectPage;
