import type {FlatNavTabBarSlot} from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import FLAT_NAV_TAB_BAR_SLOT from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import type {MoreMenuSectionItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

type NativeTabGlyphPath = {
    d: string;
    isEvenOdd?: boolean;
};

type NativeTabGlyph = {
    /** Side of the square viewBox the paths are drawn in. */
    viewBoxSize: number;
    paths: NativeTabGlyphPath[];
};

/**
 * Vector copies of the tab bar SVGs in `assets/images`, so Skia draws each glyph at the bar's size and the device's
 * density on both platforms. They have to be kept in sync with those files.
 *
 * Tabs are keyed by their route name. The flat nav slots that are not a route of their own are keyed by their slot, and
 * the More menu entries with no route of their own, which the More slot shows once picked, by their entry.
 */
const NATIVE_TAB_GLYPHS = {
    // home.svg
    [SCREENS.HOME]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M9.386 1.477a1 1 0 0 1 1.229 0l7.613 5.922c.487.379.772.962.772 1.579V18a1 1 0 0 1-1 1h-5v-6a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v6H2a1 1 0 0 1-1-1V8.978c0-.617.285-1.2.772-1.579z',
            },
        ],
    },
    // inbox.svg
    [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M4.5 1.5a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-11a3 3 0 0 0-3-3zm-1 3a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1V12H13c-.276 0-.495.226-.549.497a2.5 2.5 0 0 1-4.902 0C7.494 12.226 7.276 12 7 12H3.5z',
                isEvenOdd: true,
            },
        ],
    },
    // receipt-multiple.svg
    [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M9.72 1.24c.12-.18.36-.21.52-.07l1.15 1c.16.14.41.1.52-.07l.54-.83a.35.35 0 0 1 .64.14l2.18 15.49c.04.32-.33.52-.58.31l-.75-.65a.35.35 0 0 0-.52.07l-.84 1.28c-.12.18-.36.21-.52.07l-1.16-1a.35.35 0 0 0-.52.07l-.84 1.28c-.12.18-.36.21-.52.07l-1.15-1a.35.35 0 0 0-.52.07l-.83 1.28c-.12.18-.36.21-.52.07l-1.16-1a.35.35 0 0 0-.52.07l-.54.83a.35.35 0 0 1-.64-.14L.97 3.11c-.04-.32.33-.52.58-.31l.75.65c.16.14.41.1.52-.07l.83-1.28c.12-.18.36-.21.52-.07l1.15 1c.16.14.41.1.52-.07l.83-1.28c.12-.18.36-.21.52-.07l1.15 1c.16.14.41.1.52-.07l.83-1.28Zm1.37 10.99-5.2.73a.87.87 0 0 0-.74.99c.07.48.51.81.99.75l5.2-.73c.48-.07.81-.51.75-.99a.886.886 0 0 0-.99-.75ZM8.87 9.01 5.4 9.5c-.48.07-.81.51-.75.99.07.48.51.81.99.75l3.47-.49c.48-.07.81-.51.75-.99a.87.87 0 0 0-.99-.74Zm1.24-3.71-5.2.73c-.48.07-.81.51-.75.99.07.48.51.81.99.75l5.2-.73a.87.87 0 0 0 .74-.99.886.886 0 0 0-.99-.75Z',
                isEvenOdd: true,
            },
            {
                d: 'M15.15 3.09c.1.16.32.19.46.07l1.03-.89c.14-.12.36-.09.46.06l.74 1.14c.1.16.32.19.46.07l.67-.58c.22-.19.55 0 .51.28l-1.94 13.79c-.04.28-.41.37-.57.13l-.49-.74s-.02-.03-.04-.04L14.42 2.03l.7 1.07Z',
            },
        ],
    },
    // pie-chart.svg
    [SCREENS.INSIGHTS]: {
        viewBoxSize: 24,
        paths: [
            {d: 'M15.598.074C14.94-.008 14.4.537 14.4 1.2v8.4h8.4c.663 0 1.208-.54 1.126-1.198A9.605 9.605 0 0 0 15.598.074'},
            {d: 'M22.734 13.198C22.138 18.6 17.56 22.8 12 22.8 6.035 22.8 1.2 17.965 1.2 12c0-5.56 4.2-10.138 9.602-10.734C11.46 1.193 12 1.737 12 2.4V12h9.6c.663 0 1.207.54 1.134 1.198'},
        ],
    },
    // buildings.svg
    [NAVIGATORS.WORKSPACE_NAVIGATOR]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M1 3a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8v-3a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v3H3a2 2 0 0 1-2-2zm2 1a1 1 0 1 1 2 0 1 1 0 0 1-2 0m0 4a1 1 0 1 1 2 0 1 1 0 0 1-2 0m1 3a1 1 0 1 0 0 2 1 1 0 0 0 0-2m3-7a1 1 0 1 1 2 0 1 1 0 0 1-2 0m1 3a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-1 5a1 1 0 1 1 2 0 1 1 0 0 1-2 0m5-5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m3 1a1 1 0 1 1 2 0 1 1 0 0 1-2 0m1 3a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-1 5a1 1 0 1 1 2 0 1 1 0 0 1-2 0m-3-5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-1 5a1 1 0 1 1 2 0 1 1 0 0 1-2 0',
                isEvenOdd: true,
            },
        ],
    },
    // profile.svg, with its circle written as a path
    [NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR]: {
        viewBoxSize: 20,
        paths: [
            {d: 'M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'},
            {d: 'M10 1c-5 0-9 4-9 9s4 9 9 9 9-4 9-9-4-9-9-9m5.9 12.7C14.6 12.1 12.4 11 10 11s-4.6 1.1-5.9 2.7C3.4 12.6 3 11.4 3 10c0-3.9 3.1-7 7-7s7 3.1 7 7c0 1.4-.4 2.6-1.1 3.7'},
        ],
    },
    // receipt.svg
    [FLAT_NAV_TAB_BAR_SLOT.EXPENSES]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M3 1.1V19c0 .4.5.5.7.3l.7-.9q.3-.3.6 0l1.1 1.3q.3.3.6 0l1.1-1.3q.3-.3.6 0l1.1 1.3q.3.3.6 0l1.1-1.3q.3-.3.6 0l1.1 1.3q.3.3.6 0l1.1-1.3q.3-.3.6 0l.7.9c.2.3.7.1.7-.3V1.1c0-.4-.5-.5-.7-.3l-.7.9q-.3.3-.6 0L13.5.4q-.3-.3-.6 0L12 1.7q-.3.3-.6 0L10.3.4q-.3-.3-.6 0L8.5 1.7q-.3.3-.6 0L6.8.3q-.3-.3-.6 0L5 1.7q-.3.3-.6 0L3.7.8C3.5.5 3 .7 3 1.1M7 5c-.6 0-1 .4-1 1s.4 1 1 1h6c.6 0 1-.4 1-1s-.4-1-1-1zm0 4c-.6 0-1 .4-1 1s.4 1 1 1h4c.6 0 1-.4 1-1s-.4-1-1-1zm-1 5c0-.6.4-1 1-1h6c.6 0 1 .4 1 1s-.4 1-1 1H7c-.6 0-1-.4-1-1',
                isEvenOdd: true,
            },
        ],
    },
    // document.svg
    [FLAT_NAV_TAB_BAR_SLOT.REPORTS]: {
        viewBoxSize: 20,
        paths: [{d: 'M17.5 7h-6a.5.5 0 0 1-.5-.5v-6a.5.5 0 0 0-.5-.5H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5a.5.5 0 0 0-.5-.5'}, {d: 'M13.5 5H18l-5-5v4.5a.5.5 0 0 0 .5.5'}],
    },
    // caret-up-down.svg
    [FLAT_NAV_TAB_BAR_SLOT.MORE]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'm10 .879 5.061 5.061a1.5 1.5 0 1 1-2.121 2.121l-2.939-2.939-2.939 2.939A1.5 1.5 0 1 1 4.941 5.94zm-5.061 11.06a1.5 1.5 0 0 1 2.121 0l2.939 2.939 2.939-2.939a1.5 1.5 0 1 1 2.121 2.121l-5.061 5.061-5.061-5.061a1.5 1.5 0 0 1 0-2.121Z',
                isEvenOdd: true,
            },
        ],
    },
    // paycheck.svg
    [MORE_MENU.ITEM.BILLS]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M4.16 7.8c-.52.05-.8.29-.8.7 0 .35.17.58.8.75zM5.8 11.41c0-.4-.2-.63-.9-.81v1.61c.57-.06.9-.33.9-.8',
            },
            {
                d: 'M1.5 4C.67 4 0 4.67 0 5.5v9c0 .83.67 1.5 1.5 1.5h17c.83 0 1.5-.67 1.5-1.5v-9c0-.83-.67-1.5-1.5-1.5zm3.64 5.47c1.3.31 1.86.83 1.86 1.82 0 1.22-.86 1.86-2.1 1.96v.74h-.74v-.75c-1.34-.12-2.14-.84-2.17-2.1h1.22c.02.59.32.94.95 1.04v-1.76l-.14-.03c-1.3-.31-1.86-.81-1.86-1.81s.65-1.76 1.99-1.85v-.74h.75v.76c1.26.14 1.91.86 1.97 1.98H5.65c-.03-.48-.27-.8-.75-.91v1.59l.23.05ZM10 7c-.55 0-1 .45-1 1s.45 1 1 1h7c.55 0 1-.45 1-1s-.45-1-1-1zm-1 5c0-.55.45-1 1-1h5c.55 0 1 .45 1 1s-.45 1-1 1h-5c-.55 0-1-.45-1-1',
                isEvenOdd: true,
            },
        ],
    },
    // invoice-generic.svg
    [MORE_MENU.ITEM.INVOICES]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M6.75 7a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5z',
            },
            {
                d: 'm3.825 1.707.925.793 1.425-1.221a.5.5 0 0 1 .651 0L8.25 2.5l1.425-1.221a.5.5 0 0 1 .651 0L11.75 2.5l1.425-1.221a.5.5 0 0 1 .651 0L15.25 2.5l.925-.793a.5.5 0 0 1 .825.38v5.1l.631.513c.233.19.369.475.369.776V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.476c0-.301.136-.586.369-.776L3 7.188v-5.1a.5.5 0 0 1 .825-.381M5 4.92v4.608L10 12l5-2.472V4.92l-1.5-1.286-1.75 1.5-1.75-1.5-1.75 1.5-1.75-1.5z',
                isEvenOdd: true,
            },
        ],
    },
    // book.svg
    [MORE_MENU.ITEM.ACCOUNTING]: {
        viewBoxSize: 20,
        paths: [
            {
                d: 'M11 7.39c0 .25.29.4.5.25l1.39-.99 1.4.99c.21.15.5 0 .5-.25V2h.71c.83 0 1.5.67 1.5 1.5v13c0 .83-.67 1.5-1.5 1.5H6c-1.66 0-3-1.34-3-3V5c0-1.66 1.34-3 3-3h5zM6 11c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2',
                isEvenOdd: true,
            },
            {d: 'M1 7c0-.55.45-1 1-1h4c.55 0 1 .45 1 1s-.45 1-1 1H2c-.55 0-1-.45-1-1m0 6c0-.55.45-1 1-1h4c.55 0 1 .45 1 1s-.45 1-1 1H2c-.55 0-1-.45-1-1'},
        ],
    },
    // bookmark.svg
    [MORE_MENU.ITEM.SAVED]: {
        viewBoxSize: 20,
        paths: [{d: 'M4 3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v15.06a1 1 0 0 1-1.58.814L10 15.725l-4.42 3.149A1 1 0 0 1 4 18.06z'}],
    },
} as const satisfies Record<string, NativeTabGlyph>;

type NativeTabGlyphName = keyof typeof NATIVE_TAB_GLYPHS;

/** A tab of the native tab bar, by its route name. */
type NativeTabName = Exclude<NativeTabGlyphName, FlatNavTabBarSlot | MoreMenuSectionItemID>;

export default NATIVE_TAB_GLYPHS;
export type {NativeTabGlyph, NativeTabGlyphName, NativeTabName};
