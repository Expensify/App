import {PixelRatio} from 'react-native';

/**
 * Calculate the fontSize, lineHeight and padding when the device font size is changed, In most cases users do not change their device font size so PixelRatio.getFontScale() = 1 and this
 * method always returns the defaultValue (first param). When the device font size increases/decreases, the PixelRatio.getFontScale() value increases/decreases as well.
 * This means that if you have text and its 'fontSize' is 19, the device font size changed to the 5th level on the iOS slider and the actual fontSize is 19 * PixelRatio.getFontScale()
 * = 19 * 1.11 = 21.09. Since we are disallowing font scaling we need to calculate it manually. We calculate it with: PixelRatio.getFontScale() * defaultValue > maxValue ? maxValue :
 * defaultValue * PixelRatio.getFontScale() This means that the fontSize is increased/decreased when the device font size changes up to maxValue (second param)
 */
function getValueUsingPixelRatio(defaultValue: number, maxValue: number): number {
    return PixelRatio.getFontScale() * defaultValue > maxValue ? maxValue : defaultValue * PixelRatio.getFontScale();
}

/** Rendered width of the Expensify wordmark in the flat navigation bar's header. */
const flatNavigationBarLogoWidth = 92;

/** expensify-wordmark.svg has a 78x19 viewBox, so deriving the height keeps the wordmark's proportions. */
const flatNavigationBarLogoHeight = (flatNavigationBarLogoWidth * 19) / 78;

const spacing2 = 8;

const checkboxSize = 16;

/** The margin a Search row's wrapper keeps on each side, from its `mh5` styling. */
const searchTableRowMarginHorizontal = 20;

/** The padding a Search row keeps on each side, from its `ph3` styling. */
const searchTableRowPaddingHorizontal = 12;

const avatarSizes = {
    avatarSizeXxxxSmall: 12,
    avatarSizeXxxSmall: 16,
    avatarSizeXxSmall: 20,
    avatarSizeXSmall: 24,
    avatarSizeSmall: 28,
    avatarSizeMidSmall: 32,
    avatarSizeMedium: 40,
    avatarSizeLarge: 48,
    avatarSizeXLarge: 52,
    avatarSizeXxLarge: 60,
    avatarSizeXxxLarge: 80,
    avatarSizeXxxxLarge: 100,
    avatarBorderWidthSmall: 2,
    avatarBorderWidthDefault: 3,
    avatarBorderWidthLarge: 4,
} as const;

export default {
    bottomTabHeight: 72,
    floatingTabBarHeight: 60,
    // How strongly a floating button's color tints its liquid glass, leaving the rest to show what is behind it.
    floatingButtonGlassTintOpacity: 0.8,
    // Stronger than the other floating buttons, so the camera button's glass renders close to the solid green buttons in both themes.
    floatingCameraButtonGlassTintOpacity: 0.9,
    /** A phone in landscape has little height to spare, so the bar lays each tab's label beside its icon and is shorter. */
    floatingTabBarLandscapeHeight: 44,
    floatingTabBarHorizontalInset: 16,
    // How far the selected pill reaches past its tab on each side, whatever the label's length.
    floatingTabBarSelectedOverhang: 4,
    // Space between a label's truncation edge and its tab's edge, so a neighbor's selected pill never reaches the label.
    floatingTabBarLabelInset: 8,
    floatingTabBarBottomInset: 8,
    // Home, Inbox, Spend and Workspaces, with Insights or Account as the fifth.
    floatingTabBarTabCount: 5,
    // styles.p3 (12) on each side of the DebugTabView row plus the View button (componentSizeNormal).
    debugTabViewHeight: 64,
    contentHeaderHeight: getValueUsingPixelRatio(72, 100),
    contentHeaderNarrowHeight: getValueUsingPixelRatio(64, 100),
    contentHeaderCompactHeight: getValueUsingPixelRatio(48, 66),
    contentHeaderDesktopHeight: getValueUsingPixelRatio(80, 100),
    componentSizeSmall: getValueUsingPixelRatio(28, 32),
    componentSizeXSmall: getValueUsingPixelRatio(20, 24),
    componentSizeNormal: 40,
    componentSizeMedium: 48,
    inputComponentSizeNormal: 40,
    componentSizeLarge: 52,
    spacing2,
    rulesDocumentThumbnailMaxWidth: 368,
    rulesDocumentThumbnailHeight: 200,
    hairlineBorderWidth: 0.5,
    componentBorderRadius: 8,
    componentBorderRadiusSmall: 4,
    componentBorderRadiusMedium: 6,
    componentBorderRadiusNormal: 8,
    componentBorderRadiusLarge: 16,
    componentBorderRadiusXLarge: 28,
    componentBorderRadiusCard: 20,
    componentBorderRadiusRounded: 24,
    componentBorderRadiusCircle: 999,
    componentBorderWidth: 8,
    appModalAppIconSize: 48,
    buttonBorderRadius: 100,
    widgetItemButtonMinWidth: 68,
    ...avatarSizes,
    avatarPreview: 360,
    avatarPreviewLarge: 720,
    floatingActionButtonRightOffset: 16,
    fabBottom: 25,
    fontSizeXXSmall: 7,
    fontSizeSmall: getValueUsingPixelRatio(11, 17),
    fontSizeExtraSmall: 9,
    fontSizeLabel: getValueUsingPixelRatio(13, 19),
    fontSizeNormal: getValueUsingPixelRatio(15, 21),
    fontSizeMedium: getValueUsingPixelRatio(16, 22),
    fontSizeLarge: getValueUsingPixelRatio(17, 19),
    fontSizeHero: 36,
    fontSizeH2: 19,
    fontSizeXLarge: getValueUsingPixelRatio(22, 28),
    fontSizeXXLarge: 28,
    fontSizeXXXLarge: getValueUsingPixelRatio(32, 37),
    fontSizeNormalHeight: getValueUsingPixelRatio(20, 28),
    fontSizeEReceiptLarge: 44,
    fontSizeSignInHeroLarge: 48,
    fontSizeSignInHeroMedium: 38,
    fontSizeSignInHeroXSmall: 26,
    fontSizeSignInHeroBody: 20,
    lineHeightHero: 44,
    iconSizeAgentsPromoBanner: 48,
    iconSizeXXXSmall: 4,
    iconSizeXXSmall: 8,
    iconSizeXSmall: 10,
    iconSizeExtraSmall: 12,
    iconSizeSemiSmall: 14,
    iconSizeSmall: 16,
    iconSizeMedium: 18,
    iconSizeNormal: 20,
    iconSizeLarge: 24,
    iconSizeXLarge: 28,
    iconSizeExtraLarge: 40,
    iconSizeSuperLarge: 60,
    iconSizeUltraLarge: 80,
    iconSizeMegaLarge: 105,
    iconSizeMenuItem: 32,
    iconBottomBar: 24,
    /** Glyph size in the floating tab bar. */
    iconFloatingTabBar: 20,
    /** Account avatar size in the floating tab bar. */
    avatarFloatingTabBar: avatarSizes.avatarSizeXSmall,
    // The tab glyphs are drawn about this far above the bottom of their box.
    floatingTabBarGlyphBottomInset: 1,
    /** Glyph size in the iOS native tab bar. */
    iconNativeTabBarIOS: 22,
    /** Icon box size that preserves glyph and label spacing in the iOS native tab bar. */
    nativeTabIconBoxIOS: 26,
    /** Glyph size in the iOS native tab bar in landscape, where UIKit lays the label beside a smaller icon. */
    iconNativeTabBarIOSLandscape: 18,
    /** Icon box size in the iOS native tab bar in landscape. */
    nativeTabIconBoxIOSLandscape: 21,
    /** Glyph size in the iPad floating tab bar, which clips every tab image to a 24pt circle: the largest square that fits inside it. */
    iconNativeTabBarIPad: 17,
    /** Radius of the status dot drawn into a native tab bar icon. */
    nativeTabIconDotRadius: 4,
    /** Width of the ring cut out of a native tab bar icon around its status dot, as the JS tab bar's dot border does, and around a glyph drawn over its corner. */
    nativeTabIconDotCutout: 2,
    /** Gap between the glyph and the smaller glyph drawn beside it in a native tab bar icon, such as the chevron of the More item. */
    nativeTabIconAccessoryGap: 4,
    /** Side of the smaller glyph drawn at the right edge of the selected pill, such as the chevron of the More item on Android. */
    nativeTabIconPillEdgeAccessorySize: 10,
    /** Space between a glyph drawn at the right edge of the selected pill and that edge. */
    nativeTabIconPillEdgeAccessoryInset: 6,
    /** Space between the More menu card and the top of the native tab bar. */
    moreMenuCardGap: 8,
    /** The More menu card's padding, `styles.p2`, by which its rows' corners are less round than the card's. */
    moreMenuCardPadding: 8,
    /** The stiffness of the spring the More menu card comes in on, which settles it with a slight overshoot, as iOS menus do. */
    moreMenuCardSpringStiffness: 900,
    /** The damping of the spring the More menu card comes in on. */
    moreMenuCardSpringDamping: 35,
    /** How long the More menu card takes to animate out once the menu closes. */
    moreMenuCardOutDuration: 180,
    /** How far below its place the hidden More menu card sits, which it comes in from and goes back to. */
    moreMenuCardHiddenOffset: 24,
    /** The scale of the hidden More menu card, which it grows from and shrinks back to. */
    moreMenuCardHiddenScale: 0.85,
    /** The scale of the hidden More menu card drawn in liquid glass, which stays opaque, so it grows from further out of the More item. */
    moreMenuCardGlassHiddenScale: 0.6,
    /** The share of the More menu card's entry spent fading it in. */
    moreMenuCardFadeShare: 0.4,
    /** The share of the liquid glass More menu card's entry spent fading the glass itself in, before its rows fade in. */
    moreMenuCardGlassFadeShare: 0.1,
    /** The share of the liquid glass More menu card's entry after which its rows are fully shown. */
    moreMenuCardGlassRowsFadeShare: 0.4,
    /** The share of the More menu card's exit, at its end, spent fading it out. */
    moreMenuCardExitFadeShare: 0.45,
    /** How far through the liquid glass More menu card's exit its rows start fading out, counted from its end, so they are gone before the glass fades. */
    moreMenuCardGlassRowsExitFadeStart: 0.8,
    /** How strongly the card color tints the liquid glass of the More menu card. */
    moreMenuCardGlassTintOpacity: 0.5,
    /** Above the floating buttons the native tab bar overlay draws at zIndex 10. */
    moreMenuAreaZIndex: 11,
    /** Gap between the glyph and the label drawn under it, or beside it in landscape, in an iOS native tab bar icon. */
    nativeTabIconLabelGap: 6,
    /** UIKit puts this much more space before a landscape tab's icon than after it, so the icon adds it after its label to even out the selected pill. */
    nativeTabIconTrailingInsetIOSLandscape: 8,
    /** Space between the screen edge and the edge of the iOS 26 floating tab bar, as UIKit draws it on an iPhone 17. */
    iosNativeTabBarEdgeInset: 21,
    /** Widest the iOS 26 floating tab bar gets in portrait, as UIKit draws it on an unfolded iPhone Duo. */
    iosNativeTabBarMaxWidth: 400,
    /** Space between the edge of the iOS 26 floating tab bar and its first and last item, as UIKit draws it on an iPhone 17. */
    iosNativeTabBarPadding: 4,
    /**
     * How far an item of the iOS 26 floating tab bar overlaps the next one in portrait when they don't fit, and so how far
     * the selected pill reaches over the next icon. Measured on an iPhone 17.
     */
    iosNativeTabBarMaxItemOverlap: 20,
    /** Space UIKit adds around an icon (14 on each side) when the iOS 26 floating tab bar is at its max width in portrait. */
    iosNativeTabBarItemPadding: 28,
    /** Narrowest an icon counts as when a narrower iOS 26 floating tab bar shares out its width in portrait. Measured on an iPhone 17. */
    iosNativeTabBarMinIconWidth: 42,
    /** Space UIKit adds around the icon of an item of the iOS 26 floating tab bar in landscape: 12 before it and 6 after it. */
    iosNativeTabBarLandscapeItemPadding: 18,
    /** Space between two items of the iOS 26 floating tab bar in landscape. */
    iosNativeTabBarLandscapeItemSpacing: 5,
    /** Material's BottomNavigationView row, without the gesture inset under it. */
    androidNativeTabBarHeight: 80,
    /** Width of Material's selected pill in the Android bar. */
    androidNativeTabBarActiveIndicatorWidth: 64,
    /** Material's bar row (androidNativeTabBarHeight) plus the 16 dp Material keeps between a FAB and the bar. */
    androidNativeTabBarFloatingButtonsBottom: 96,
    /** UITabBar's row above the home indicator inset, plus the gap to the floating buttons. */
    iosNativeTabBarFloatingButtonsBottom: 50,
    /**
     * The shortest vertical bar with room for more than one item above the tab column. The folded iPhone Duo in landscape
     * (466) has room for one; every other bar is at least 669.
     */
    iosVerticalBarSeveralItemsMinHeight: 550,
    /** UIKit pads each vertical bar item's view by this much above and below; the view is made shorter by it so the buttons keep their floating gap. */
    iosVerticalBarItemViewPadding: 5,
    /** The size UIKit draws its own items at in the vertical bar. The floating buttons take it there so they match the items of other apps. */
    iosVerticalBarItemSize: 48,
    /** Narrowest navigation bar that keeps vertical bar items full size and centered (Duo's bar is 84 wide). */
    iosVerticalBarNavigationBarMinWidth: 92,
    iconHeader: 48,
    iconSection: 68,
    iouAmountTextSize: 40,
    iouAmountTextSizeLarge: 48,
    extraSmallMobileResponsiveWidthBreakpoint: 320,
    extraSmallMobileResponsiveHeightBreakpoint: 667,
    mobileResponsiveWidthBreakpoint: 800,
    tabletResponsiveWidthBreakpoint: 1024,
    sidePanelResponsiveWidthBreakpoint: 1300,
    connectionCardMinWidth: 300,
    iosSafeAreaInsetsPercentage: 0.7,
    androidSafeAreaInsetsPercentage: 1,
    sideBarWidth: 375,
    sidePanelMinWidth: 375,
    sidePanelDefaultWidth: 400,
    // A docked side panel never grows past the point where it would squeeze the central pane beside it below this.
    centralPaneMinWidth: 400,
    rhpFloatingCardMargin: 12,
    // The frame width compensates for this border.
    rhpFloatingCardBorderWidth: 1,
    // Screen inset shared by the top- and bottom-anchored growl containers so both stay in sync.
    growlNotificationInset: 20,
    growlNotificationMaxWidth: 400,
    growlNotificationCelebrationSize: 240,
    growlNotificationCelebrationAnimationSize: 132,
    receiptPaneRHPMaxWidth: 465,
    receiptPreviewMaxWidth: 440,
    receiptPreviewMaxHeight: 440,
    receiptPreviewWidth: 380,
    widgetHeaderTitleLineHeight: 20,
    homePageLeftColumnMaxWidth: 680,
    conciergeAskColumnMaxWidth: 720,
    centeredContentMaxWidth: 1200,
    insightsEmptyStateIllustrationSize: 136,
    insightsAICardWidth: 250,
    insightsAILoadingAnimationSize: 40,
    insightsAIReservedTextLines: 2,
    insightsRankingTableBarHeight: 8,
    insightsRankingTableBarMinWidth: 4,
    insightsRankingTableShareLabelSpace: 56,
    insightsRankingTableAverageMarkerWidth: 2,
    insightsRankingTableAverageMarkerOverhang: 6,
    insightsDetailsRowIconFrameWidth: 36,
    insightsDetailsRowIconFrameHeight: 40,
    insightsDetailsErrorMinHeight: 380,
    minScanTooltipWidth: 320,
    chartTooltipMinWidth: 200,
    uploadViewMargin: 20,
    chooseFilesViewMargin: 8,
    sideBarWithLHBWidth: 260,
    inboxSideBarWidth: 360,
    superWideRHPLeftMargin: 360,
    // RHP panel width. Kept separate from sideBarWidth (the LHN) so the two can differ.
    rhpWidth: 440,
    // The expense report's right pane can differ from the skinny RHP.
    wideRHPRightPaneWidth: 460,
    searchSidebarExpandedWidth: 260,
    searchSidebarCollapsedWidth: 76,
    navigationTabBarSize: 72,
    // Short windows use one FAB to leave more room for the navigation tabs.
    leftNavigationTabBarCompactHeight: 640,
    leftNavigationTabBarScrollFadeHeight: 24,
    navigationTabBarCompactItemHeight: 64,
    flatNavigationBarWidth: 232,
    // Expanded, the collapse toggle sits this far from the bar's right edge. Collapsed, the bar narrows until the toggle lands on the icon column.
    flatNavigationBarHeaderPaddingRight: 20,
    flatNavigationBarItemHeight: 40,
    flatNavigationBarAccountItemHeight: 56,
    // Horizontal inset every row's background sits at, inside the bar's own width.
    flatNavigationBarRowInset: 8,
    // Space between a row's background edge and its icon. The header and dividers line up with the icon, at the inset plus this.
    flatNavigationBarRowPadding: 12,
    flatNavigationBarSubnavItemAccessoryWidth: 40,
    // Space between a row's icon and its label. Subnav labels are indented by it to line up with the label above.
    flatNavigationBarItemGap: 12,
    flatNavigationBarHeaderHeight: 72,
    flatNavigationBarSubnavItemHeight: 40,
    // The marker beside the active subnav row is shorter than the row, so it reads as a pill and not as a border.
    flatNavigationBarSubnavMarkerHeight: 20,
    flatNavigationBarSubnavMarkerWidth: 3,
    flatNavigationBarCreateButtonHeight: 32,
    // Centers the design's 204px wide Create button in the bar.
    flatNavigationBarCreateButtonInset: 14,
    // Space between the Create button and the first row below it.
    flatNavigationBarCreateButtonGap: 16,
    // Colored square behind each create menu icon, so every action reads as its own color.
    flatNavigationBarCreateMenuIconTileSize: 32,
    flatNavigationBarCreateMenuWidth: 300,
    flatNavigationBarCreateMenuPaddingVertical: 12,
    flatNavigationBarLogoWidth,
    flatNavigationBarLogoHeight,
    popoverMargin: 18,
    pdfPageMaxWidth: 992,
    tooltipZIndex: 10050,
    gutterWidth: 12,
    optionRowHeight: 64,
    optionRowHeightCompact: 52,
    popoverSearchInputHeight: 64,
    popoverVerticalPadding: 32,
    tableHeaderContentHeight: 20,
    tableRowHeight: 56,
    tableRowHeightCompact: 60,
    tableRowPaddingVertical: 8,
    tableRowPaddingVerticalCompact: 16,
    tableRowPaddingHorizontal: 12,
    htmlTableRowMinHeight: 40,
    htmlTableHeaderRowMinHeight: 30,
    htmlTableColumnMinWidth: 120,
    htmlTableColumnMaxWidth: 240,
    htmlTableChevronColumnWidth: 20,
    tableGroupRowPaddingVertical: 4,
    tableGroupRowHeight: 36,
    bulkActionBarPaddingVertical: 20,
    tableCheckboxColumnWidth: checkboxSize,
    tableStatusColumnWidth: 56,
    tableTypeColumnWidth: 84,
    tableRequireFieldsTypeColumnWidth: 112,
    tableSwitchColumnWidth: 58,
    tableCaretColumnWidth: 20,
    tableMemberCellAvatarWidth: avatarSizes.avatarSizeSmall + 12,
    // A member cell stacks a name over an email, so it keeps enough of both readable however far it is squeezed or dragged.
    tableMemberColumnMinWidth: 180,
    // An approver or owner cell's avatar and the gap2 the cell lays it out with, which the name starts after.
    tableInlineAvatarCellWidth: avatarSizes.avatarSizeXxxSmall + spacing2,
    workspaceTagsTableCountColumnWidth: 100,
    domainTableActionColumnWidth: 64,
    domainAdminsTableActionColumnWidth: 220,
    agentsTableActionColumnWidth: 260,
    workspaceTableActionColumnWidth: 64,
    workspaceMembersRoleColumnWidth: 148,
    sectionMenuItemHeight: 52,
    sectionMenuItemHeightCompact: 44,
    optionsListSectionHeaderHeight: getValueUsingPixelRatio(32, 38),
    overlayOpacity: 0.72,
    // Lighter scrim for the floating RHP card. Other modal backdrops keep overlayOpacity.
    rhpOverlayOpacity: 0.5,
    // fontSizeExtraSmall is fixed at 9, so the line height must never scale below the font's natural line height (~1.18em = 10.62),
    // otherwise Android clamps the descent and clips descenders and underlines at small device font scales.
    lineHeightXSmall: Math.max(getValueUsingPixelRatio(11, 17), 11),
    lineHeightFinePrint: 12,
    lineHeightChartLabel: 14,
    lineHeightSmall: getValueUsingPixelRatio(14, 16),
    lineHeightNormal: getValueUsingPixelRatio(16, 21),
    lineHeightLarge: getValueUsingPixelRatio(18, 24),
    lineHeightXLarge: getValueUsingPixelRatio(20, 24),
    lineHeightXXLarge: getValueUsingPixelRatio(27, 32),
    lineHeightXXXLarge: getValueUsingPixelRatio(32, 37),
    lineHeightSizeH1: getValueUsingPixelRatio(28, 32),
    lineHeightSizeH2: getValueUsingPixelRatio(24, 28),
    lineHeighTaskTitle: getValueUsingPixelRatio(26, 30),
    lineHeightSignInHeroXSmall: getValueUsingPixelRatio(32, 37),
    inputHeight: getValueUsingPixelRatio(52, 72),
    inputPaddingTop: getValueUsingPixelRatio(15, 21),
    inputPaddingBottom: getValueUsingPixelRatio(8, 11),
    inputHeightSmall: 28,
    editableCellHeight: 32,
    inputIconMarginTopSmall: getValueUsingPixelRatio(8, 11),
    inputIconMarginTopLarge: getValueUsingPixelRatio(16, 21),
    formErrorLineHeight: getValueUsingPixelRatio(18, 23),
    communicationsLinkHeight: getValueUsingPixelRatio(20, 30),
    alternateTextHeight: getValueUsingPixelRatio(20, 24),
    INACTIVE_LABEL_TRANSLATE_Y: getValueUsingPixelRatio(17, 22),
    sliderBarHeight: 8,
    sliderKnobSize: 26,
    checkboxSize,
    checkboxCaretSize: 12,
    // Pads the box out to the 40px wide column a table checkbox reacts to, filling the row padding and column gap beside it
    checkboxTableHitAreaInset: (40 - checkboxSize) / 2,
    // WCAG 2.5.8 (target size, level AA) minimum for a pointer target
    selectionButtonMinimumHitArea: 24,
    radioButtonSize: 20,
    radioButtonCaretSize: 14,
    checkboxLabelActiveOpacity: 0.7,
    checkboxLabelHoverOpacity: 1,
    avatarChatSpacing: 12,
    // Left padding for the composer text input, tightened so the text sits close to the action button
    composerTextInputPaddingLeft: 5,
    cornerHandleSize: 12,
    cornerTapTargetSize: 40,
    edgeHandleTapTargetThickness: 12,
    chatInputSpacing: 52, // 40 + avatarChatSpacing
    borderTopWidth: 1,
    cropBorderWidth: 1,
    emptyLHNIconWidth: 24, // iconSizeSmall + 4*2 horizontal margin
    emptyLHNIconHeight: 16,
    emptySelectionListIconWidth: 120,
    emptySelectionListIconHeight: 125,
    emptyListIconWidth: 136,
    emptyListIconHeight: 144,
    modalTopIconWidth: 200,
    modalTopIconHeight: 164,
    twoFAIconHeight: 140,
    modalTopMediumIconHeight: 203,
    modalTopBigIconHeight: 244,
    modalWordmarkWidth: 154,
    modalWordmarkHeight: 37,
    verticalLogoHeight: 634,
    verticalLogoWidth: 111,
    badgeMaxWidth: 180,
    signInHeroImageMobileHeight: 240.08,
    signInHeroImageMobileWidth: 303,
    signInHeroImageTabletHeight: 324.01,
    signInHeroImageTabletWidth: 346,
    signInHeroImageDesktopHeight: 362.4,
    signInHeroImageDesktopWidth: 386.99,
    signInHeroBackgroundWidth: 2000,
    signInHeroBackgroundWidthMobile: 800,
    signInContentMaxWidth: 1360,
    signInHeroContextMaxWidth: 680,
    signInContentMinHeight: 800,
    signInLogoHeightSmallScreen: 28,
    signInLogoHeight: 34,
    signInLogoWidth: 120,
    signInLogoWidthLargeScreen: 144,
    signInLogoHeightLargeScreen: 108,
    signInLogoWidthPill: 132,
    tabSelectorButtonHeight: 40,
    tabSelectorButtonPadding: 12,
    tabSelectorScrollFadeWidth: 32,
    tabSelectorScrollMarginInline: 20,
    tabSelectorMaxTabLabelWidth: 256,
    filterPillMaxWidth: 256,
    lhnLogoWidth: 95.09,
    lhnLogoHeight: 22.33,
    signInLogoWidthLargeScreenPill: 162,
    modalContentMaxWidth: 360,
    listItemHeightNormal: 64,
    popoverWidth: 375,
    compactPopoverMenuWidth: 300,
    compactPopoverMenuVerticalMargin: 100,
    searchRouterPopoverWidth: 600,
    searchRouterPopoverMaxHeight: 520,
    searchRouterPopoverTopOffset: 100,
    searchRouterPopoverMinTopOffset: 16,
    bankAccountActionPopoverRightSpacing: 32,
    bankAccountActionPopoverTopSpacing: 14,
    addPaymentPopoverRightSpacing: 23,
    anonymousReportFooterBreakpoint: 650,
    dropDownButtonDividerHeight: 28,
    addPaymentMethodLeftSpacing: 2,
    addBankAccountLeftSpacing: 3,
    eReceiptThumbnailSmallBreakpoint: 110,
    eReceiptThumbnailMediumBreakpoint: 335,
    eReceiptThumbnailCenterReceiptBreakpoint: 200,
    eReceiptIconHeight: 100,
    eReceiptIconWidth: 72,
    eReceiptEmptyIconWidth: 64,
    eReceiptMCCHeightWidth: 40,
    eReceiptIconHeightSmall: 65,
    eReceiptIconWidthSmall: 46,
    eReceiptIconHeightXSmall: 24,
    eReceiptIconWidthXSmall: 20,
    eReceiptMCCHeightWidthSmall: 26,
    eReceiptIconHeightMedium: 82,
    eReceiptIconWidthMedium: 59,
    eReceiptMCCHeightWidthMedium: 32,
    eReceiptWordmarkHeight: 20,
    eReceiptWordmarkWidth: 86,
    eReceiptBGHeight: 540,
    eReceiptBGHWidth: 335,
    // The hovered DistanceEReceipt card is `eReceiptBGHWidth` (335) wide plus the 20px margin on each side (styles.m5).
    eReceiptHoverCardWidth: 375,
    eReceiptBodyHeight: 500,
    eReceiptBodyWidth: 295,
    eReceiptTextContainerWidth: 263,
    receiptPlaceholderIconWidth: 80,
    receiptPlaceholderIconHeight: 80,
    reportPreviewMaxWidth: 335,
    previewEReceiptHeight: 186,
    reportActionImagesSingleImageHeight: 160,
    reportActionImagesDoubleImageHeight: 138,
    reportActionImagesMultipleImageHeight: 110,
    reportActionItemImagesMoreCornerTriangleWidth: 40,
    growlNotificationZIndex: 10001,
    modalVerticalBarZIndex: 10002,
    popoverZIndex: 10000,
    modalBaseZIndex: 9999,
    autoCompleteSuggestionsZIndex: 9999,
    sidePanelZIndex: 9998,
    modalRightDockedZIndex: 9997,
    modalLowestZIndex: 9996,
    workspaceTypeIconWidth: 34,
    workspaceSectionMaxWidth: 680,
    sectionIllustrationHeight: 220,
    onboardingAccountingItemBorderRadius: 12,
    onboardingAccountingIllustrationWidth: 168,
    onboardingAccountingIllustrationHeight: 112,
    earlyRenewalOfferHeroWidth: 268,
    earlyRenewalOfferHeroHeight: 194,
    earlyRenewalOfferOptionIllustrationSize: 68,
    earlyRenewalOfferBackgroundWidth: 628,
    earlyRenewalOfferBackgroundHeight: 368,
    earlyRenewalOfferBackgroundOffsetTop: -24,
    tripsIllustrationW: 168,
    tripsIllustrationH: 150,
    restrictedActionIllustrationHeight: 136,
    photoUploadPopoverWidth: 335,
    featureTrainingModalWidth: 500,
    // The multi-scan illustration's 375x220 viewBox, so its image scales with the modal width instead of being cropped
    multiScanIllustrationAspectRatio: 375 / 220,
    onboardingModalWidth: 640,
    wideMobileBottomDockedModalMaxWidth: 640,
    productMarketingWindowWidth: 320,
    productMarketingWindowMaxWidthNarrow: 450,
    productMarketingWindowVisualAspectRatio: 7 / 4,
    productMarketingWindowIllustrationSize: 128,
    productMarketingWindowOffset: 20,
    productMarketingWindowOffsetNarrow: 12,
    productMarketingWindowHorizontalOffsetNarrow: 16,
    wiseGlobalReimbursementsIntroIllustrationSize: 250,
    holdEducationModalWidth: 400,
    changePolicyEducationModalWidth: 400,
    wideConfirmModalWidth: 400,
    changePolicyEducationModalIconWidth: 147.69,
    changePolicyEducationModalIconHeight: 180,
    submitPlanWelcomeModalIllustrationAspectRatio: 400 / 242,
    transactionReceiptButtonWidth: 100,

    fontSizeToWidthRatio: getValueUsingPixelRatio(0.8, 1),

    // Emoji related variables
    fontSizeOnlyEmojis: 30,
    fontSizeOnlyEmojisHeight: 35,
    emojiSize: 20,
    emojiLineHeight: 28,
    fontSizeEmojisWithinText: getValueUsingPixelRatio(17, 19),

    // The height of the empty list is 14px (2px for borders and 12px for vertical padding)
    // This is calculated based on the values specified in the 'getGoogleListViewStyle' function of the 'StyleUtils' utility
    googleEmptyListViewHeight: 14,
    hoverDimValue: 1,
    pressDimValue: 0.8,
    dimAnimationDuration: 50,
    instantAnimationDuration: 0,
    qrShareHorizontalPadding: 32,
    menuIconSize: 48,

    moneyRequestSkeletonHeight: 107,
    transactionPreviewSkeletonHeight: 66,

    distanceScrollEventThrottle: 16,

    cardPreviewHeight: 148,
    cardRulesEmptyStateIllustrationWidth: 372,
    cardRulesEmptyStateIllustrationHeight: 196,
    sortingMachineRulesEmptyStateIllustrationWidth: 229,
    sortingMachineRulesEmptyStateIllustrationHeight: 240,
    spyPigeonRulesEmptyStateIllustrationWidth: 162,
    spyPigeonRulesEmptyStateIllustrationHeight: 192,
    agentsRulesEmptyStateIllustrationWidth: 268,
    agentsRulesEmptyStateIllustrationHeight: 194,
    cardRulesEmptyStateMaxWidth: 580,
    expensifyCardEmptyIllustrationWidth: 280,
    expensifyCardEmptyIllustrationHeight: 172,
    rulesNewMenuItemMinHeight: 84,
    agentRulePromptInputHeight: 340,
    describeRulePromptInputHeight: 312,
    describeNewRulePromptInputHeight: 96,
    cardPreviewWidth: 235,
    cardDetailsActionButtonMinWidth: 140,
    cardScarfOverlayWidth: 264,
    cardScarfOverlayHeight: 172,
    cardScarfOverlayZIndex: 2,
    cardIconWidth: 40,
    cardIconHeight: 26,
    cardIconSmallWidth: 28,
    cardIconSmallHeight: 18,
    cardBorderRadius: 4,
    cardMiniatureWidth: 20,
    cardMiniatureHeight: 13,
    cardMiniatureBorderRadius: 2,

    cardAvatarWidth: 20,
    cardAvatarHeight: 13,
    cardAvatarWidthSmall: 14,
    cardAvatarHeightSmall: 9,

    cardNameWidth: 156,
    updateAnimationW: 390,
    updateAnimationH: 240,
    updateRocketW: 292,
    updateRocketH: 180,
    updateTextViewContainerWidth: 310,
    updateViewHeaderHeight: 70,

    mushroomTopHatWidth: 138,
    mushroomTopHatHeight: 128,
    bankButtonMargin: 23,
    textInputAutoGrowMaxHeight: 115,
    eReceiptBackgroundImageMinWidth: 217,

    searchTypeColumnWidth: 52,
    workspaceRoomsMembersColumnWidth: 80,
    workspaceRoomsActionsColumnWidth: 40,
    domainGroupsTableMembersColumnWidth: 180,

    gbrTooltipShiftHorizontal: -14,
    gbrTooltipShiftVertical: -16,
    lhbFabTooltipShiftHorizontal: 8,
    lhbFabTooltipShiftVertical: 12,
    lhbFabTooltipShiftVerticalMobile: 6,
    workspaceLHNTooltipShiftHorizontal: 23,
    savedSearchShiftHorizontal: -10,
    savedSearchShiftVertical: 6,
    navigationTabBarInboxTooltipShiftHorizontal: 36,
    accountSwitcherTooltipShiftVertical: 7,
    accountSwitcherTooltipShiftHorizontal: 4,
    expenseReportsTypeTooltipShiftHorizontal: 10,
    hasFilterNegationTooltipShiftHorizontal: -16,
    hasFilterNegationTooltipShiftVertical: 40,
    hasFilterNegationTooltipMaxWidth: 260,
    mileageRateTooltipShiftHorizontal: 12,
    mileageRateTooltipShiftVertical: 4,

    inlineImagePreviewMinSize: 64,
    inlineImagePreviewMaxSize: 148,

    searchHeaderDefaultOffset: 0,
    searchListContentMarginTop: 120,
    searchListContentWithFiltersMarginTop: 164,
    searchTopBarZIndex: 9,
    // Above the search page header (zIndex 10), whose top bar floats over the list and reaches the footer when the screen is short.
    searchFooterZIndex: 11,

    searchAutocompleteInputSkeletonHeight: 8,
    searchAutocompleteInputSkeletonWidth: 145,

    reportHistoryLabelGap: 12,
    reportHistoryConnectorHeight: 12,
    reportHistoryConnectorMarginVertical: 4,
    reportHistorySkeletonLabelHeight: 8,
    reportHistorySkeletonLabelWidth: 160,

    errorPageIconWidth: 116,
    errorPageIconHeight: 168,

    companyCardsPageNotFoundIconWidth: 97,
    companyCardsPageNotFoundIconHeight: 140,

    h20: 20,
    h28: 28,
    h32: 32,
    h36: 36,
    h40: 40,
    h70: 70,
    h112: 112,
    h172: 172,
    w12: 12,
    w16: 16,
    w20: 20,
    w28: 28,
    w36: 36,
    w40: 40,
    w44: 44,
    w46: 46,
    w52: 52,
    w62: 62,
    w68: 68,
    w72: 72,
    w80: 80,
    w92: 92,
    w96: 96,
    w102: 102,
    w130: 130,
    w184: 184,
    w191: 191,
    w200: 200,
    // Transaction item row heights based on layout types
    // Wide screen (desktop) layout
    optionRowWideItemHeight: 64,

    // Narrow screen with drawer layout
    optionRowNarrowWithDrawerItemHeight: 100,
    optionRowNarrowWithDrawerItemHeightWithButton: 124,

    // Narrow screen without drawer (mobile-like) layout
    optionRowNarrowWithoutDrawerItemHeight: 92,
    optionRowNarrowWithoutDrawerItemHeightWithButton: 104,

    optionRowListItemPadding: 8,
    optionRowSearchHeaderHeight: 54,

    // SearchList item heights
    searchListItemHeightLargeScreen: 72,
    searchListItemHeightSmallScreen: 96,
    searchListItemHeightChat: 351,
    searchListItemHeightChatCompact: 105,
    searchOptionRowTransactionHeightSmallScreen: 60,
    searchOptionRowTransactionHeightLargeScreen: 52,
    searchOptionRowBaseHeight: 52,
    searchOptionRowSmallFooterHeight: 28,
    searchOptionRowLargeFooterHeight: 17,
    searchOptionRowMargin: 8,

    // Search item violation warning mark height
    searchViolationWarningMarkHeight: 22,

    // Search item base padding/margin
    searchItemBasePadding: 8,

    // Chat-specific item heights (rounded to nearest integer). The values was measured on the screen
    searchChatReportPreviewHeight: 434,
    searchChatStandardItemHeight: 97,

    // Uber employee invite button width
    uberEmployeeInviteButtonWidth: 62,
    uberEmptyListIconWidth: 190,
    uberEmptyListIconHeight: 136,

    // Report search header max width
    reportSearchHeaderMaxWidth: 700,

    // Split expense tabs
    splitExpensePercentageWidth: 66,

    // Multifactor Authentication illustrations size
    openPadlockWidth: 140,
    openPadlockHeight: 140,
    transactionHandWidth: 118,
    transactionHandHeight: 191,
    runOutOfTimeWidth: 218,
    runOutOfTimeHeight: 200,
    humptyDumptyWidth: 245,
    cardReaderWidth: 224,
    cardReaderHeight: 260,
    cardPosRefreshWidth: 224,
    cardPosRefreshHeight: 261,
    cardTerminatedWidth: 210,
    cardTerminatedHeight: 156,
    humptyDumptyHeight: 165,
    magnifyingGlassSpyMouthClosedWidth: 161,
    magnifyingGlassSpyMouthClosedHeight: 169,

    // Odometer photo information container
    leftPositionOdometerPhotoInformationContainer: 20,
    rightPositionOdometerPhotoInformationContainer: 20,
    bottomPositionOdometerPhotoInformationContainer: 20,
    paddingOdometerPhotoInformationContainer: 13.5,

    // Camera permission view padding
    permissionViewPaddingVertical: 16,
    permissionViewPaddingHorizontal: 61,

    // Search table chrome, shared by the dynamic column sizing and the horizontal scroller.
    // The gap a row renders between two adjacent columns, matching its `gap3` styling.
    searchTableColumnGap: 12,
    // The margin and padding each row sits inside on both sides.
    searchTableRowChromeWidth: (searchTableRowMarginHorizontal + searchTableRowPaddingHorizontal) * 2,
    // The table scrolls only right of the wrapper's left margin.
    searchTableRowMarginHorizontal,
    // A pinned group covers the row's left padding before its first column.
    searchTableRowPaddingHorizontal,
    // What the status badge spends around its label, from `condensedBadge`'s horizontal padding and `defaultBadge`'s border.
    statusBadgeChromeWidth: 6 * 2 + 1 * 2,
    // Padding on every side of an editable cell. The edit button sits at this same inset.
    editableCellPadding: 4,
    // Border kept on each side so the focus ring does not shift the value.
    editableCellBorderWidth: 1,
    // What an editable cell spends around its value, from its padding and the border it reserves for the focus ring. They
    // sit inside the column's track, so a column sized from its content adds them, or the value clips.
    editableCellChromeWidth: 4 * 2 + 1 * 2,
    // What the edit button covers at the trailing edge of an editable cell, from its size and the inset it sits at.
    editableCellEditButtonSize: 28,
    editableCellEditButtonWidth: 28 + 4,
    // Room an editable cell keeps after an icon that follows its value, so the edit button doesn't cover the icon: the gap
    // before the button, plus the button.
    editableCellEditButtonClearance: spacing2 + 28,
    // How short a value has to be before that edit button is worth reserving room for.
    narrowEditableContentWidth: 60,
    pieChartLegendMargin: 32,
    connectionOrbitDiameter: 160,
    connectionOrbitBadgeSize: 56,
} as const;
