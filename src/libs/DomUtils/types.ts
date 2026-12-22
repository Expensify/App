type GetActiveElement = () => Element | null;

/**
 * `AutofilledInputStyle` is what `getAutofilledInputStyle` returns and `addCSS` takes: the CSS text on web, and null on
 * native, which has no stylesheet to add it to.
 */
type DomUtils<AutofilledInputStyle extends string | null> = {
    addCSS: (css: AutofilledInputStyle, styleId: string) => void;
    getAutofilledInputStyle: (inputTextColor: string, cssSelector?: string) => AutofilledInputStyle;
    getActiveElement: GetActiveElement;
    requestAnimationFrame: (callback: () => void) => void;
};

export default GetActiveElement;
export type {DomUtils};
