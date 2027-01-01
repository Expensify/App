import DropdownField from '@components/DropdownField';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getCountOfEnabledTagsOfList} from '@libs/PolicyUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {createTagDisplaySelector} from './selectors';
import TagFieldDropdown from './TagFieldDropdown';
import useFieldRowHighlightStyle from './useFieldRowHighlightStyle';
import useTransactionSelector from './useTransactionSelector';

type TagFieldsProps = {
    policyTagList: ValueOf<OnyxTypes.PolicyTagLists>;
    isTagRequired: boolean;
    previousShouldShow: boolean;
    didConfirm: boolean;
    isReadOnly: boolean;
    transactionID: string | undefined;
    action: IOUAction;
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
    reportID: string;
    reportActionID: string | undefined;
    formError: string;

    /** The global tag index used for navigation and display */
    tagIndex: number;

    /** Policy the tags belong to */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Whether each tag level's options depend on the level above */
    hasDependentTags: boolean;
};

function TagFields({
    policyTagList,
    isTagRequired,
    previousShouldShow,
    didConfirm,
    isReadOnly,
    transactionID,
    action,
    iouType,
    reportID,
    reportActionID,
    formError,
    tagIndex,
    policy,
    hasDependentTags,
}: TagFieldsProps) {
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const {isEditingSplitBill, onActiveFieldChange} = useConfirmationFields();
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const shouldDisplayTagError = formError === 'violations.tagOutOfPolicy';

    const tagDisplaySelector = createTagDisplaySelector(tagIndex);
    const tagDisplay = useTransactionSelector(transactionID, tagDisplaySelector);

    const displayedTag = tagDisplay ?? '';
    const shouldShowTagError = shouldDisplayTagError && !!displayedTag;
    const shouldHighlight = !displayedTag && !previousShouldShow;
    const highlightStyle = useFieldRowHighlightStyle(shouldUseDropdownRows && shouldHighlight);

    const canSaveFromThisForm = action !== CONST.IOU.ACTION.EDIT || isEditingSplitBill;
    const isCreatingExpense = action === CONST.IOU.ACTION.CREATE;
    const canShowTags = isCreatingExpense || getCountOfEnabledTagsOfList(policyTagList.tags) > 0;
    const shouldOpenInDropdown = !!transactionID && !!policy && canSaveFromThisForm && !hasDependentTags && canShowTags;

    const openTagPage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TAG.getRoute(action, iouType, tagIndex, transactionID, reportID, reportActionID)));
    };

    if (shouldUseDropdownRows) {
        return (
            <ExpenseFieldContainer>
                <DropdownField
                    backgroundStyle={highlightStyle}
                    name={policyTagList.name}
                    value={displayedTag}
                    numberOfLinesValue={2}
                    rightLabel={isTagRequired ? translate('common.required') : ''}
                    errorText={shouldShowTagError ? translate(formError as TranslationPaths) : ''}
                    onPress={openTagPage}
                    onOpen={onActiveFieldChange}
                    shouldOpenInDropdown={shouldOpenInDropdown && !isReadOnly && !didConfirm}
                    listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                    renderDropdown={(dropdownProps) =>
                        !!transactionID && (
                            <TagFieldDropdown
                                {...dropdownProps}
                                transactionID={transactionID}
                                policy={policy}
                                tagListIndex={tagIndex}
                            />
                        )
                    }
                    isDisabled={didConfirm}
                    isInteractive={!isReadOnly}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAG_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    return (
        <MenuItem.Highlight isHighlighted={shouldHighlight}>
            <MenuItem.Root
                onPress={isReadOnly ? undefined : callIfAuthenticated(openTagPage, session)}
                isDisabled={didConfirm}
                sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAG_FIELD}
            >
                <MenuItemField.Row
                    name={policyTagList.name}
                    value={displayedTag}
                    numberOfLinesValue={2}
                >
                    {isTagRequired && !displayedTag && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
                    {shouldShowTagError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    {!isReadOnly && <MenuItem.Chevron />}
                </MenuItemField.Row>
                {shouldShowTagError && (
                    <MenuItem.HelpText
                        isError
                        message={translate(formError as TranslationPaths)}
                    />
                )}
            </MenuItem.Root>
        </MenuItem.Highlight>
    );
}

export default TagFields;
