import type {ProviderProps} from '@components/MoneyRequestConfirmationFields/Provider';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import type {BareUserListItemProps} from '@components/SelectionList/ListItem/types';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {Section, SelectionListWithSectionsHandle} from '@components/SelectionList/SelectionListWithSections/types';

import {MouseProvider} from '@hooks/useMouseContext';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode, RefObject} from 'react';

import React from 'react';
import {View} from 'react-native';

import type {ConfirmationFooterContentProps} from './ConfirmationFooterContent';
import type {MoneyRequestConfirmationListItem} from './types';

import ConfirmationFooterContent from './ConfirmationFooterContent';
import ConfirmationParticipantListItem from './ConfirmationParticipantListItem';
import ConfirmationTelemetry from './ConfirmationTelemetry';
import shouldUseOptionRoleForRows from './shouldUseOptionRoleForRows';

// The rows open other pages instead of picking a value, so on native they keep the button role
function ConfirmationListItem(props: BareUserListItemProps<MoneyRequestConfirmationListItem>) {
    return (
        <ConfirmationParticipantListItem
            {...props}
            shouldUseOptionRole={shouldUseOptionRoleForRows}
        />
    );
}

/** The expense-type flags a variant sets on `ConfirmationFieldsProvider`. Everything else is shared and comes from the hook. */
type ConfirmationFieldFlags = Pick<
    ProviderProps,
    'isDistanceRequest' | 'isPerDiemRequest' | 'isTimeRequest' | 'isTypeInvoice' | 'isManualDistanceRequest' | 'isOdometerDistanceRequest' | 'isGPSDistanceRequest'
>;

type ConfirmationListLayoutProps = {
    /** ID of the transaction being confirmed. Closes the list-ready telemetry span once it is available. */
    transactionID: string | undefined;

    /** Participant rows to render. Every expense field lives in `listFooterContent` instead. */
    sections: Array<Section<MoneyRequestConfirmationListItem>>;

    /** Lets the surface scroll an inline footer field into view when it is focused */
    listRef: RefObject<SelectionListWithSectionsHandle | null>;

    /** Read-only list: no confirm button */
    isReadOnly: boolean;

    /** The footer for the expense type, rendered inside the fields context below the participant rows */
    listFooterContent: React.JSX.Element | null | undefined;

    /** Inputs of the fields context that are the same for every expense type */
    confirmationFieldsProviderProps: Omit<ProviderProps, keyof ConfirmationFieldFlags | 'children'>;

    /** The expense-type flags a variant sets on the fields context */
    fieldFlags?: ConfirmationFieldFlags;

    /**
     * Side-effect controllers. They render before the list on purpose: their effects flush before the footer fields' effects.
     */
    children?: ReactNode;

    /** Whether the receipt is shown with the fields collapsed behind "Show more". Only a scan expense reaches this. */
    isCompactMode?: boolean;

    /** Opens the participant picker */
    onSelectRow: () => void;

    /** Clears the errors rendered on a participant row */
    onDismissError: () => void;

    /** Inputs of the confirm button block rendered below the list. Not rendered when read-only. */
    footerContentProps: ConfirmationFooterContentProps;
};

/**
 * Layout every confirmation shares: the participant list, the fields below it, and the confirm button.
 */
function ConfirmationListLayout({
    transactionID,
    sections,
    listRef,
    isReadOnly,
    listFooterContent,
    confirmationFieldsProviderProps,
    fieldFlags,
    children,
    isCompactMode = false,
    onSelectRow,
    onDismissError,
    footerContentProps,
}: ConfirmationListLayoutProps) {
    const styles = useThemeStyles();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();

    // The list drops its bottom safe-area padding only when there is no footer, so the read-only case must pass
    // `undefined` rather than a footer that renders nothing.
    const footerContent = isReadOnly ? undefined : <ConfirmationFooterContent {...footerContentProps} />;

    const fieldsContent = (
        <ConfirmationFieldsProvider
            {...confirmationFieldsProviderProps}
            {...fieldFlags}
        >
            <View style={isCompactMode ? styles.flex1 : undefined}>{listFooterContent}</View>
        </ConfirmationFieldsProvider>
    );

    const selectionListStyle = {
        containerStyle: [styles.flexBasisAuto],
        contentContainerStyle: isCompactMode ? [styles.flexGrow1] : undefined,
        listFooterContentStyle: isCompactMode ? [styles.flex1, styles.mb3] : [styles.mb3],
    };

    return (
        <MouseProvider>
            {children}
            <ConfirmationTelemetry transactionID={transactionID} />
            <SelectionListWithSections<MoneyRequestConfirmationListItem>
                ref={listRef}
                sections={sections}
                ListItem={ConfirmationListItem}
                onSelectRow={onSelectRow}
                onDismissError={onDismissError}
                shouldSingleExecuteRowSelect
                shouldPreventDefaultFocusOnSelectRow
                shouldShowListEmptyContent={false}
                footerContent={footerContent}
                shouldFooterBeInsideList={shouldFooterBeInsideList}
                listFooterContent={fieldsContent}
                style={selectionListStyle}
                keyboardShouldPersistTaps="handled"
                disableKeyboardShortcuts
            />
        </MouseProvider>
    );
}

export default ConfirmationListLayout;
export type {ConfirmationListLayoutProps};
