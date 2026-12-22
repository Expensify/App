/** React Native types its host nodes loosely, so narrow to an element before touching any DOM API. */
function getHTMLElement(node: unknown): HTMLElement | undefined {
    return node instanceof HTMLElement ? node : undefined;
}

export default getHTMLElement;
