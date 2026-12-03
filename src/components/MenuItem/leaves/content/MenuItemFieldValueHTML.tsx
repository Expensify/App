import {useMenuItemAccessibilityLabel} from '@components/MenuItem/MenuItemAccessibilityContext';
import {useMenuItemConfig} from '@components/MenuItem/MenuItemContext';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import convertToLTR from '@libs/convertToLTR';
import Parser from '@libs/Parser';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';

import CONST from '@src/CONST';

import type {ViewProps} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type MenuItemFieldValueHTMLProps = {
    /** HTML the field holds. Markdown has to be turned into HTML by the caller first, e.g. with `Parser.replace` */
    children: string;

    /** Cuts the rendered text down to this many characters, closing any tags left open */
    characterLimit?: number;

    /**
     * Whether the value belongs to a field the user cannot change, and so reads in the muted color a disabled
     * text input gives its own value rather than at full contrast.
     */
    isMuted?: boolean;

    /** Enables browser text selection; disabled interactive rows remain excluded */
    isSelectable?: boolean;
};

/**
 * Value a field holds, given as HTML. A value with no markup renders as plain text, with its entities decoded,
 * so it is safe to pass values that are only sometimes HTML.
 */
function MenuItemFieldValueHTML({children, characterLimit, isMuted = false, isSelectable = false}: MenuItemFieldValueHTMLProps) {
    const styles = useThemeStyles();
    const {isDisabled, isInteractive, shouldAllowTextSelection} = useMenuItemConfig();
    const shouldHideTextFromSelection = isInteractive && isDisabled;
    const isTextSelectable = isSelectable && shouldAllowTextSelection && !shouldHideTextFromSelection;
    let selectionDataSet: ViewProps['dataSet'];
    if (shouldHideTextFromSelection) {
        selectionDataSet = {[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true};
    } else if (isTextSelectable) {
        selectionDataSet = COPYABLE_TEXT_DATA_SET;
    }

    // The row builds its label from text, so screen readers hear the content rather than the markup
    useMenuItemAccessibilityLabel('bottom', Parser.htmlToText(children));

    // Truncation needs the value wrapped in a tag, since truncateHTML returns nothing for markup-free input
    const wrappedHTML = isMuted ? `<comment><muted-text>${children}</muted-text></comment>` : `<comment>${children}</comment>`;
    const html = characterLimit ? Parser.truncateHTML(wrappedHTML, characterLimit, {ellipsis: '...'}) : wrappedHTML;

    return (
        <View
            style={[styles.renderHTMLTitle, styles.textAlignLeft, shouldHideTextFromSelection && styles.userSelectNone, isTextSelectable && styles.userSelectText]}
            dataSet={selectionDataSet}
        >
            {Parser.isHTML(children) ? (
                <RenderHTML
                    html={html}
                    isSelectable={isTextSelectable ? true : undefined}
                />
            ) : (
                <Text style={[styles.webViewStyles.baseFontStyle, isMuted && styles.colorMuted]}>{convertToLTR(Parser.htmlToText(html))}</Text>
            )}
        </View>
    );
}

export default MenuItemFieldValueHTML;
