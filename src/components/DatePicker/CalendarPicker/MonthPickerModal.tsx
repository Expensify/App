import HeaderWithBackButton from '@components/HeaderWithBackButton';
import Modal from '@components/Modal';
import {usePopoverActions} from '@components/PopoverProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {Keyboard} from 'react-native';

import type CalendarPickerListItem from './types';

type MonthPickerModalProps = ForwardedFSClassProps & {
    isVisible: boolean;

    /** The month (0-indexed) the calendar shows, which the list marks as selected */
    currentMonth: number;

    /** The first month (0-indexed) of the shown year that can be picked. Earlier months are greyed out. */
    minMonth: number;

    /** The last month (0-indexed) of the shown year that can be picked. Later months are greyed out. */
    maxMonth: number;

    onMonthChange?: (month: number) => void;

    /** Function to call when the user closes the month picker */
    onClose?: () => void;

    /** Whether RIGHT_DOCKED modal should keep backdrop in narrow pane context */
    shouldEnableBackdropInNarrowPane?: boolean;
};

function MonthPickerModal({isVisible, currentMonth, minMonth, maxMonth, onMonthChange, onClose, shouldEnableBackdropInNarrowPane = false, forwardedFSClass}: MonthPickerModalProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {setActivePopoverExtraAnchorRef} = usePopoverActions();
    const contentRef = useRef<ComponentRef<typeof View>>(null);
    const [searchText, setSearchText] = useState('');

    useEffect(() => {
        if (!isVisible) {
            return;
        }

        // This modal is rendered above the calendar rather than inside it, so a press on a month counts as a press
        // outside the calendar popover and would dismiss it. Registering the content keeps the calendar open.
        setActivePopoverExtraAnchorRef(contentRef);
    }, [isVisible, setActivePopoverExtraAnchorRef]);

    // The rows are built here from numbers, so the compiler can cache them across the calendar's re-renders.
    const months: CalendarPickerListItem[] = DateUtils.getMonthNames(dateFnsLocale).map((month, index) => ({
        text: Str.UCFirst(month),
        value: index,
        keyForList: index.toString(),
        isSelected: index === currentMonth,
        isDisabled: index < minMonth || index > maxMonth,
    }));

    const filteredMonths = searchText === '' ? months : months.filter((month) => month.text?.toLowerCase().includes(searchText.toLowerCase()));
    const headerMessage = !filteredMonths.length ? translate('common.noResultsFound') : '';
    const data = filteredMonths;

    useEffect(() => {
        if (isVisible) {
            return;
        }
        setSearchText('');
    }, [isVisible]);

    const textInputOptions = {
        label: translate('monthPickerPage.selectMonth'),
        value: searchText,
        onChangeText: setSearchText,
        headerMessage,
    };

    return (
        <Modal
            type={CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED}
            isVisible={isVisible}
            onClose={() => onClose?.()}
            onModalHide={onClose}
            shouldHandleNavigationBack
            shouldUseCustomBackdrop
            onBackdropPress={onClose}
            shouldKeepRightDockedBackdropInNarrowPane={shouldEnableBackdropInNarrowPane}
            enableEdgeToEdgeBottomSafeAreaPadding
            forwardedFSClass={forwardedFSClass}
        >
            <ScreenWrapper
                ref={contentRef}
                style={[styles.pb0]}
                includePaddingTop={false}
                enableEdgeToEdgeBottomSafeAreaPadding
                forwardedFSClass={forwardedFSClass}
                testID="MonthPickerModal"
            >
                <HeaderWithBackButton
                    title={translate('monthPickerPage.month')}
                    onBackButtonPress={onClose}
                />
                <SelectionList
                    data={data}
                    ListItem={SingleSelectListItem}
                    onSelectRow={(option) => {
                        Keyboard.dismiss();
                        onMonthChange?.(option.value);
                    }}
                    textInputOptions={textInputOptions}
                    initiallyFocusedItemKey={currentMonth.toString()}
                    disableMaintainingScrollPosition
                    addBottomSafeAreaPadding
                    shouldStopPropagation
                    showScrollIndicator
                />
            </ScreenWrapper>
        </Modal>
    );
}

export default MonthPickerModal;
