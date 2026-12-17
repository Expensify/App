import dropUnchangedCollectionMembers, {MIN_DELTA_SIZE_FOR_VALUE_CHECK} from '@libs/actions/OnyxDerived/dropUnchangedCollectionMembers';

type Member = {name: string; nested: {amount: number}};

/** Builds `count` members keyed `member_<n>`, each a fresh object, the way a full-dataset write replaces every member. */
function buildMembers(count: number, overrides: Record<string, Member | undefined> = {}): Record<string, Member | undefined> {
    const members: Record<string, Member | undefined> = {};
    for (let index = 0; index < count; index++) {
        members[`member_${index}`] = {name: `Member ${index}`, nested: {amount: index}};
    }
    return {...members, ...overrides};
}

describe('dropUnchangedCollectionMembers', () => {
    it('returns undefined for an empty delta', () => {
        // Given no delta, which is how getCollectionDelta reports that nothing changed
        // When the delta is filtered
        // Then there is still nothing to recompute
        expect(dropUnchangedCollectionMembers(undefined, buildMembers(1))).toBeUndefined();
    });

    it('keeps a small delta as it is, even when its values are equal', () => {
        // Given an ordinary write below the size where comparing values pays off, whose members are new but equal objects
        const previous = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK - 1);
        const delta = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK - 1);

        // When the delta is filtered
        // Then it is returned unchanged, so ordinary writes pay no comparison cost
        expect(dropUnchangedCollectionMembers(delta, previous)).toBe(delta);
    });

    it('returns an empty delta when a full-dataset write changes no value', () => {
        // Given a full-dataset write that replaced every member with an equal new object
        const previous = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK);
        const delta = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK);

        // When the delta is filtered
        // Then it is empty rather than undefined, so the engine can tell "fired with nothing changed" from "no delta" and skip the recompute
        expect(dropUnchangedCollectionMembers(delta, previous)).toEqual({});
    });

    it.each([
        ['a changed member', 'member_3', {name: 'Renamed', nested: {amount: 3}}],
        ['a member whose nested value changed', 'member_4', {name: 'Member 4', nested: {amount: 400}}],
        ['a removed member', 'member_5', undefined],
        ['an added member', 'member_new', {name: 'New', nested: {amount: 0}}],
    ])('keeps only %s from a full-dataset write', (_description, memberKey, value) => {
        // Given a full-dataset write where every member is a new object and only one member really differs
        const previous = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK);
        const delta = buildMembers(MIN_DELTA_SIZE_FOR_VALUE_CHECK, {[memberKey]: value});

        // When the delta is filtered
        const result = dropUnchangedCollectionMembers(delta, previous);

        // Then only that member is left, so derived values recompute just what changed
        expect(result).toEqual({[memberKey]: value});
        expect(Object.keys(result ?? {})).toEqual([memberKey]);
    });
});
