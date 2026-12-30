type GetActiveElement = () => Element | null;

type DomUtils = {
    addCSS: (css: string, styleId: string) => void;
    getAutofilledInputStyle: (inputTextColor: string, cssSelector?: string) => string;
    getActiveElement: GetActiveElement;
    requestAnimationFrame: (callback: () => void) => void;
};

export default GetActiveElement;
export type {DomUtils};
