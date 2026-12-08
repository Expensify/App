import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import type GettingStartedSectionProps from './types';

import DefaultGettingStartedSection from './DefaultGettingStartedSection';
import GettingStartedRow from './GettingStartedRow';
import useInviteeGettingStartedItems from './hooks/useInviteeGettingStartedItems';

/**
 * The Getting started list for a member who signed up through a workspace invite. It has no help footer, because the
 * footer opens the workspace admins room, which members cannot open.
 */
function InviteeGettingStartedSection({onVisibilityChange}: GettingStartedSectionProps) {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    const {isMemberWithoutAdminRole, shouldShowSection, addNameItem, addFirstReceiptItem, downloadAppItem} = useInviteeGettingStartedItems();

    useEffect(() => {
        // The default section reports for itself when it renders instead of this list
        if (!isMemberWithoutAdminRole) {
            return;
        }
        onVisibilityChange?.(shouldShowSection);
    }, [isMemberWithoutAdminRole, onVisibilityChange, shouldShowSection]);

    if (!isMemberWithoutAdminRole) {
        return <DefaultGettingStartedSection onVisibilityChange={onVisibilityChange} />;
    }

    if (!shouldShowSection) {
        return null;
    }

    return (
        <WidgetContainer title={translate('homePage.gettingStartedSection.title')}>
            <View style={[styles.getWidgetRowGroupStyle(shouldUseNarrowLayout), styles.mb2]}>
                <GettingStartedRow item={addNameItem} />
                <GettingStartedRow item={addFirstReceiptItem} />
                <GettingStartedRow item={downloadAppItem} />
            </View>
        </WidgetContainer>
    );
}

export default InviteeGettingStartedSection;
