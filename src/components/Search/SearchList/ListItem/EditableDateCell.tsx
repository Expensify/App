/**
 * Shows a date in the inline edit box and opens a date picker to change it.
 * Use it only in a column whose header sets `canEdit`, because only that header has the padding of the box.
 */
import DatePickerModal from '@components/DatePicker/DatePickerModal';
import {EditableCell, usePopoverEditState} from '@components/EditableCell';
import type {EditableProps} from '@components/EditableCell';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';

import React from 'react';

import type {DateCellProps} from './DateCell';

import DateCell from './DateCell';

type EditableDateCellProps = DateCellProps & EditableProps<string>;

function EditableDateCell({date, showTooltip, isLargeScreenWidth, suffixText, shouldUseLocalTimeZone, canEdit, onSave}: EditableDateCellProps) {
    const {translate} = useLocalize();
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const {isEditing, anchorRef, isPopoverVisible, popoverPosition, anchorAlignment, shouldOpenAbove, startEditing, cancelEditing, handleSave} = usePopoverEditState({
        canEdit,
        value: date,
        popoverHeight: CONST.POPOVER_DATE_MAX_HEIGHT,
        onSave,
    });

    return (
        <EditableCell
            canEdit={canEdit}
            accessibilityLabel={translate('common.date')}
            isEditing={isEditing}
            onStartEditing={startEditing}
            anchorRef={anchorRef}
            popoverContent={
                <DatePickerModal
                    value={date}
                    isVisible={isPopoverVisible}
                    onClose={cancelEditing}
                    onSelected={handleSave}
                    anchorPosition={popoverPosition}
                    anchorAlignment={anchorAlignment}
                    shouldMeasureContentHeight
                    windowMargin={CONST.MODAL.POPOVER_MENU_PADDING}
                    shouldPositionFromTop={!shouldOpenAbove}
                    shouldSwitchPositionIfOverflow={false}
                    isDateSelectable={DateUtils.isWithinCalendarPickerRange}
                    inputID="EditableDateCell"
                    shouldEnableMonthYearBackdropInNarrowPane={isEditing && isInNarrowPaneModal}
                />
            }
        >
            <DateCell
                date={date}
                showTooltip={showTooltip}
                isLargeScreenWidth={isLargeScreenWidth}
                suffixText={suffixText}
                shouldUseLocalTimeZone={shouldUseLocalTimeZone}
            />
        </EditableCell>
    );
}

export default EditableDateCell;
