/** Only browsers have a DOM caret, so outside the web Composer and the web rotation reveal there is none to measure */
type CaretRect = {left: number; top: number; height: number};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- The parameter matches the web signature so the shared Composer file type-checks outside web.
function getCaretRect(_range: unknown): CaretRect | undefined {
    return undefined;
}

export default getCaretRect;
