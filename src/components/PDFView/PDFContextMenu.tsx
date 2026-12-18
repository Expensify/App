/** PDF pages are canvases, so the browser cannot offer an action for the original document. */
import * as PopoverMenu from '@components/PopoverMenu/v2';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import openPDFInNewTab from '@libs/openPDFInNewTab';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';

type PDFContextMenuProps = {
    children: ReactNode;
    onPress?: () => void;
    accessibilityLabel: string;
    /** The original URL, already authenticated by AttachmentView when necessary. */
    sourceURL: string;
};

function PDFContextMenu({children, sourceURL, onPress, accessibilityLabel}: PDFContextMenuProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['NewWindow']);

    return (
        <PopoverMenu.Root>
            <PopoverMenu.SecondaryInteractionTrigger sentryLabel={CONST.SENTRY_LABEL.PDF_VIEW.CONTEXT_MENU}>
                <PressableWithSecondaryInteraction
                    sentryLabel={CONST.SENTRY_LABEL.PDF_VIEW.CONTEXT_MENU}
                    style={[styles.w100, styles.h100, styles.cursorDefault]}
                    wrapperStyle={[styles.w100, styles.h100]}
                    onPress={onPress}
                    accessibilityRole={onPress ? CONST.ROLE.BUTTON : undefined}
                    accessibilityLabel={accessibilityLabel}
                    hoverDimmingValue={1}
                    shouldAllowTextSelection
                >
                    {children}
                </PressableWithSecondaryInteraction>
            </PopoverMenu.SecondaryInteractionTrigger>
            <PopoverMenu.Content>
                <PopoverMenu.Item
                    text={translate('common.openPDFInNewTab')}
                    icon={icons.NewWindow}
                    onSelect={() => openPDFInNewTab(sourceURL)}
                    sentryLabel={CONST.SENTRY_LABEL.PDF_VIEW.OPEN_IN_NEW_TAB}
                />
            </PopoverMenu.Content>
        </PopoverMenu.Root>
    );
}

export default PDFContextMenu;
