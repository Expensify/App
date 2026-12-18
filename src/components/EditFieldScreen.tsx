/**
 * The screen around a page that edits one field: the right-hand-pane container and a header with a back button and the field's name.
 * Pages put their form inside it, and keep their own access checks around it.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';

import HeaderWithBackButtonAndTitle from './Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from './ScreenWrapper';

type EditFieldScreenProps = ChildrenProps & {
    /** The field's name, shown in the header */
    title: string;

    /** Used to find the screen in tests and performance traces */
    testID: string;

    /** Where the back button goes; when omitted it goes to the previous screen */
    onBackButtonPress?: () => void;
};

function EditFieldScreen({title, testID, onBackButtonPress, children}: EditFieldScreenProps) {
    const styles = useThemeStyles();

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnableMaxHeight
            style={styles.defaultModalContainer}
            testID={testID}
        >
            <HeaderWithBackButtonAndTitle
                title={title}
                onBackButtonPress={onBackButtonPress}
            />
            {children}
        </ScreenWrapper>
    );
}

export default EditFieldScreen;
export type {EditFieldScreenProps};
