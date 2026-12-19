import DropdownFieldRow from '@components/DropdownFieldRow';
import MentionReportContext from '@components/HTMLEngineProvider/HTMLRenderers/MentionReportRenderer/MentionReportContext';
import MenuItem from '@components/MenuItem';
import MenuItemFieldHTML from '@components/MenuItem/presets/MenuItemFieldHTML';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {recordFocusedConfirmationField, useRestoreConfirmationFieldFocus} from '@components/MoneyRequestConfirmationList/focusManager';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {setMoneyRequestDescription} from '@libs/actions/IOU/MoneyRequest';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';

import variables from '@styles/variables';

import {setDraftSplitTransaction} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef} from 'react';
import {View} from 'react-native';

import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {descriptionStateSelector} from './selectors';
import useSplitDraftBaseTransaction from './useSplitDraftBaseTransaction';
import useTransactionSelector from './useTransactionSelector';

type DescriptionFieldProps = {
    isDescriptionRequired: boolean;
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** The selected category's description hint, shown below the input */
    descriptionHint?: string;

    /** The description entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    fieldError?: TranslationPaths;
};

function DescriptionField({isDescriptionRequired, policy, descriptionHint = '', fieldError}: DescriptionFieldProps) {
    const {
        isEditingSplitBill,
        scrollFocusedInputIntoView,
        onSubmitForm,
        isReadOnly,
        didConfirm,
        isDiscardModalVisible,
        transactionID,
        action,
        iouType,
        reportID,
        reportActionID,
        fieldViewRefs,
        onActiveFieldChange,
    } = useConfirmationFields();
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    // Ref on the field's outer container (the bordered box), so scrolling brings the whole field — including its
    // top border and label — into view rather than just the inner text area.
    const fieldContainerRef = useRef<ComponentRef<typeof View>>(null);
    const descriptionInputRef = useRef<BaseTextInputRef | null>(null);
    const shouldRestoreDescriptionFocus = useRestoreConfirmationFieldFocus(transactionID, 'description', descriptionInputRef);

    const descriptionState = useTransactionSelector(transactionID, descriptionStateSelector);
    const rawDescription = descriptionState?.description ?? '';
    const accountIDToName = useMentionedAccountIDToNameMap(rawDescription);
    const {baseTransaction} = useSplitDraftBaseTransaction(transactionID);

    // `getDescription` returns raw `transaction.comment.comment`, which can be HTML for saved transactions.
    // We normalize to markdown so both the read-only and editable inputs receive a consistent format.
    const iouComment = Parser.htmlToMarkdown(rawDescription, {accountIDToName});
    const transactionHasReceipt = descriptionState?.hasReceipt ?? false;

    const contextMenuStateValue = {
        anchor: null,
        report: undefined,
        action: undefined,
        isDisabled: true,
        shouldDisplayContextMenu: false,
    };

    const contextMenuActionsValue = {
        checkIfContextMenuActive: () => {},
        onShowContextMenu: () => {},
    };

    const mentionReportContextValue = {currentReportID: reportID, exactlyMatch: true};

    // This is a multi-line input, so Enter must insert a new line. On touch devices that's the only way to add one,
    // so we never let Enter submit there (otherwise it's impossible to type a multi-line description — see #94258).
    // On hardware-keyboard setups Shift+Enter still inserts a new line, so we keep Enter-to-confirm, matching the
    // dedicated description step page (which gets `blurAndSubmit` from InputWrapper for the same reason).
    const canUseHardwareKeyboard = !canUseTouchScreen();

    const handleDescriptionInputChange = (newDescription: string) => {
        if (!transactionID) {
            return;
        }

        // When editing a split expense, persist directly to the split draft so that
        // SplitBillDetailsPage and completeSplitBill read the latest value.
        // Trimming is deferred to submission time, not during keystrokes, to avoid
        // silently stripping trailing spaces as the user types.
        if (isEditingSplitBill) {
            setDraftSplitTransaction(translate, transactionID, baseTransaction, {comment: newDescription}, getCurrencyDecimals, getCurrencySymbol);
            return;
        }

        setMoneyRequestDescription(transactionID, newDescription, true, transactionHasReceipt);
    };

    const openDescriptionPage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESCRIPTION.getRoute(action, iouType, transactionID, reportID, reportActionID)));
    };

    // Only the read-only rows render HTML, so the editable input doesn't re-parse the description on every keystroke
    const descriptionHTML = isReadOnly && iouComment ? Parser.replace(iouComment, {disabledRules: !policy ? ['reportMentions'] : []}) : undefined;

    // On the bordered form the editable description is a text input, so a locked one has to read as a disabled input
    // too rather than as a push row, or the same screen answers "this field can't be changed" two different ways.
    const readOnlyDescription = shouldUseDropdownRows ? (
        <ExpenseFieldContainer>
            <DropdownFieldRow
                name={translate('common.description')}
                valueComponent={descriptionHTML ? <MenuItem.FieldValueHTML>{descriptionHTML}</MenuItem.FieldValueHTML> : undefined}
                hasValueComponent={!!descriptionHTML}
                accessibilityLabel={descriptionHTML ? `${translate('common.description')}, ${Parser.htmlToText(descriptionHTML, {accountIDToName})}` : undefined}
                rightLabel={isDescriptionRequired ? translate('common.required') : ''}
                onPress={openDescriptionPage}
                isDisabled={didConfirm}
                isInteractive={false}
                sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DESCRIPTION_FIELD}
            />
        </ExpenseFieldContainer>
    ) : (
        <MenuItemFieldHTML
            name={translate('common.description')}
            value={descriptionHTML}
            isDisabled={didConfirm}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DESCRIPTION_FIELD}
        >
            {!iouComment && isDescriptionRequired && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
        </MenuItemFieldHTML>
    );

    return (
        <View ref={fieldViewRefs?.description}>
            <ShowContextMenuStateContext.Provider value={contextMenuStateValue}>
                <ShowContextMenuActionsContext.Provider value={contextMenuActionsValue}>
                    <MentionReportContext.Provider value={mentionReportContextValue}>
                        {!isReadOnly ? (
                            <View
                                ref={fieldContainerRef}
                                style={[styles.mh4, styles.mv2]}
                            >
                                <TextInput
                                    ref={descriptionInputRef}
                                    value={iouComment ?? ''}
                                    readOnly={didConfirm || isDiscardModalVisible}
                                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.DESCRIPTION_FIELD}
                                    onChangeText={handleDescriptionInputChange}
                                    onFocus={() => {
                                        recordFocusedConfirmationField(transactionID, 'description');
                                        scrollFocusedInputIntoView?.(fieldContainerRef.current);
                                        scrollFocusedInputIntoView?.(fieldContainerRef.current);
                                        onActiveFieldChange?.(descriptionInputRef);
                                    }}
                                    submitBehavior={canUseHardwareKeyboard ? 'blurAndSubmit' : 'newline'}
                                    onSubmitEditing={canUseHardwareKeyboard ? onSubmitForm : undefined}
                                    label={translate('common.description')}
                                    accessibilityLabel={translate('common.description')}
                                    errorText={fieldError ? translate(fieldError) : undefined}
                                    autoGrowHeight
                                    maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                                    type="markdown"
                                    excludedMarkdownStyles={!policy ? ['mentionReport'] : []}
                                    hint={descriptionHint}
                                    shouldRenderHintAsHTML={!!descriptionHint}
                                    shouldAllowFocusInLandscapeMode={shouldRestoreDescriptionFocus}
                                />
                            </View>
                        ) : (
                            readOnlyDescription
                        )}
                    </MentionReportContext.Provider>
                </ShowContextMenuActionsContext.Provider>
            </ShowContextMenuStateContext.Provider>
        </View>
    );
}

export default DescriptionField;
