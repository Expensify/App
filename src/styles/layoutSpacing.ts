const menuItemHorizontalPadding = 20;

// Rows in popovers keep their hover background this far from the popover edge, so it reads as a rounded pill instead of a full-width stripe
const popoverMenuItemInset = 8;

// Rows in cards extend their hover background this far past the card content on each side, so the row content stays lined up with the card title
const cardMenuItemBackgroundPadding = 12;

type LayoutSpacingToken = {
    narrow: number;
    wide: number;
};

const layoutSpacing = {
    cardPadding: {narrow: 24, wide: 32},
    pageGutter: {narrow: 12, wide: 20},
    cardGap: {narrow: 12, wide: 20},
} as const satisfies Record<string, LayoutSpacingToken>;

function resolveLayoutSpacing(shouldUseNarrowLayout: boolean) {
    const size = shouldUseNarrowLayout ? 'narrow' : 'wide';
    const cardPadding = layoutSpacing.cardPadding[size];
    const pageGutter = layoutSpacing.pageGutter[size];
    const cardGap = layoutSpacing.cardGap[size];

    return {
        shouldUseNarrowLayout,
        values: {cardPadding, pageGutter, cardGap},
        cardPadding: {padding: cardPadding},
        cardPaddingHorizontal: {paddingHorizontal: cardPadding},
        cardPaddingBottom: {paddingBottom: cardPadding},
        cardPaddingLeft: {paddingLeft: cardPadding},
        cardEdgeToEdge: {marginHorizontal: -cardPadding},
        cardMenuItemInset: {paddingHorizontal: cardPadding - menuItemHorizontalPadding},
        cardMenuItemBleed: {marginHorizontal: -cardMenuItemBackgroundPadding},
        cardMenuItemPadding: {paddingHorizontal: cardMenuItemBackgroundPadding},
        // For a row that can't use MenuItemSectionRoot but sits inside the card padding: the same bleed and padding in one style.
        // The width is auto so the margin narrows a full-width row instead of pushing it past the card edge.
        cardMenuItemHoverInset: {marginHorizontal: -cardMenuItemBackgroundPadding, paddingHorizontal: cardMenuItemBackgroundPadding, width: 'auto' as const},
        // For rows that span a card without its padding: the row stops short of the card edge and keeps its content aligned with the card title.
        // The width is auto so the margin narrows the row instead of pushing a full-width row past the card edge.
        cardRowHoverInset: {marginHorizontal: cardPadding - cardMenuItemBackgroundPadding, paddingHorizontal: cardMenuItemBackgroundPadding, width: 'auto' as const},
        cardGapBottom: {marginBottom: cardGap},
        pageGutter: {paddingHorizontal: pageGutter},
        pageGutterMargin: {marginHorizontal: pageGutter},
        pageGutterMarginLeft: {marginLeft: pageGutter},
        pageGutterEdgeToEdge: {marginHorizontal: -pageGutter},
        pageGutterEdgeToEdgeLeft: {marginLeft: -pageGutter},
        pageGutterRight: {paddingRight: pageGutter},
    };
}

type LayoutSpacing = ReturnType<typeof resolveLayoutSpacing>;

export default layoutSpacing;
export {menuItemHorizontalPadding, popoverMenuItemInset, resolveLayoutSpacing};
export type {LayoutSpacing};
