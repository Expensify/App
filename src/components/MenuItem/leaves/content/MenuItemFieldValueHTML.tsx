import {useMenuItemAccessibilityLabel, useMenuItemMaskedText} from '@components/MenuItem/MenuItemAccessibilityContext';
import {useMenuItemConfig} from '@components/MenuItem/MenuItemContext';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import {useMentionedReportIDToNameMap} from '@hooks/useReportIDToNameMap';
import useThemeStyles from '@hooks/useThemeStyles';

import convertToLTR from '@libs/convertToLTR';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import Parser from '@libs/Parser';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';

import React from 'react';
import {View} from 'react-native';

type MenuItemFieldValueHTMLProps = ForwardedFSClassProps & {
    /** HTML the field holds. Markdown has to be turned into HTML by the caller first, e.g. with `Parser.replace` */
    children: string;

    /** Cuts the rendered text down to this many characters, closing any tags left open */
    characterLimit?: number;

    /**
     * Whether the value belongs to a field the user cannot change, and so reads in the muted color a disabled
     * text input gives its own value rather than at full contrast.
     */
    isMuted?: boolean;

    /** Whether the value can be selected and copied. Takes effect only on a row with `shouldAllowTextSelection`, which is what lets a press on it start a selection */
    isSelectable?: boolean;
};

/**
 * Value a field holds, given as HTML. A value with no markup renders as plain text, with its entities decoded,
 * so it is safe to pass values that are only sometimes HTML.
 */
function MenuItemFieldValueHTML({children, characterLimit, isMuted = false, isSelectable = false, forwardedFSClass}: MenuItemFieldValueHTMLProps) {
    const styles = useThemeStyles();
    const {isDisabled, isInteractive, shouldAllowTextSelection: canRowSelectText} = useMenuItemConfig();
    // A disabled row's text stays out of a selection, as it does in the row's other leaves
    const shouldAllowTextSelection = isSelectable && canRowSelectText && !(isInteractive && isDisabled);

    // Names the rooms the value mentions, so screen readers hear the same names the rendered HTML shows instead of #Hidden
    const reportIDToName = useMentionedReportIDToNameMap(children);

    // The row builds its label from text, so screen readers hear the content rather than the markup
    useMenuItemAccessibilityLabel('bottom', Parser.htmlToText(children, {reportIDToName}));
    useMenuItemMaskedText(forwardedFSClass);

    // Truncation needs the value wrapped in a tag, since truncateHTML returns nothing for markup-free input
    const wrappedHTML = isMuted ? `<comment><muted-text>${children}</muted-text></comment>` : `<comment>${children}</comment>`;
    const html = characterLimit ? Parser.truncateHTML(wrappedHTML, characterLimit, {ellipsis: '...'}) : wrappedHTML;

    return (
        <View
            style={[styles.renderHTMLTitle, styles.textAlignLeft, shouldAllowTextSelection && styles.userSelectText]}
            dataSet={shouldAllowTextSelection ? COPYABLE_TEXT_DATA_SET : undefined}
            fsClass={forwardedFSClass}
        >
            {Parser.isHTML(children) ? (
                <RenderHTML
                    html={html}
                    // The HTML provider makes its text unselectable on narrow touch layouts, and the wrapper's userSelectText can't
                    // undo that on the text itself. Left undefined otherwise, so other rows keep the provider's choice.
                    isSelectable={shouldAllowTextSelection || undefined}
                />
            ) : (
                <Text style={[styles.webViewStyles.baseFontStyle, isMuted && styles.colorMuted]}>{convertToLTR(Parser.htmlToText(html))}</Text>
            )}
        </View>
    );
}

export default MenuItemFieldValueHTML;
