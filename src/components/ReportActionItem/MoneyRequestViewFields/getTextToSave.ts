import StringUtils from '@libs/StringUtils';

/** The merchant and description pages save typed text after their forms strip invisible characters and trim it, so the inline fields save it the same way. */
function getTextToSave(typedText: string) {
    return StringUtils.removeInvisibleCharacters(typedText).trim();
}

export default getTextToSave;
