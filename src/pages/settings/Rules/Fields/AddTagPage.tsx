import RuleSelectionBase from '@components/Rule/RuleSelectionBase';

import useOnyx from '@hooks/useOnyx';

import {updateDraftRule} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getCleanedTagName, getTagLists, matchesParentTagPath} from '@libs/PolicyUtils';
import {trimTag} from '@libs/TagUtils';
import {getTagArrayFromName} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PolicyTagLists} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ValueOf} from 'type-fest';

import React from 'react';

type AddTagPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.RULES.EDIT_TAG>;

function AddTagPage({route}: AddTagPageProps) {
    const {hash, index: orderWeight} = route.params ?? {};

    const [form] = useOnyx(ONYXKEYS.FORMS.EXPENSE_RULE_FORM);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [policyTags = getEmptyArray<ValueOf<PolicyTagLists>>()] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${activePolicyID}`, {selector: getTagLists});
    const hasDependentTags = policyTags.some((tagList) => Object.values(tagList.tags ?? {}).some((tag) => !!tag.rules?.parentTagsFilter || !!tag.parentTagsFilter));
    const tagList = policyTags.find((item) => item.orderWeight === orderWeight);
    const formTags = getTagArrayFromName(form?.tag ?? '');
    const formTag = formTags.at(orderWeight);
    const parentTagPath = formTags.slice(0, orderWeight).join(':');

    const tags: Array<{
        name: string;
        value: string;
    }> = [];
    for (const tag of Object.values(tagList?.tags ?? {})) {
        if (tag.name !== formTag && !tag.enabled) {
            continue;
        }
        if (!matchesParentTagPath(tag, parentTagPath)) {
            continue;
        }
        tags.push({
            name: getCleanedTagName(tag.name),
            value: tag.name,
        });
    }
    const tagItems = tags;

    const selectedTagItem = formTag ? {name: getCleanedTagName(formTag), value: formTag} : undefined;

    const backToRoute = hash ? ROUTES.SETTINGS_RULES_EDIT.getRoute(hash) : ROUTES.SETTINGS_RULES_ADD.getRoute();

    const onSave = (value?: string) => {
        const newTags = [...formTags];
        // Without its list, a level's dependent tags are unknown, so clearing it clears the levels below too.
        if (hasDependentTags || !tagList) {
            newTags.splice(orderWeight, newTags.length - orderWeight, value ?? '');
        } else {
            newTags[orderWeight] = value ?? '';
        }
        updateDraftRule({tag: trimTag(newTags.join(':'))});
    };

    return (
        <RuleSelectionBase
            titleKey="common.tag"
            title={tagList?.name}
            testID="AddTagPage"
            hash={hash}
            onBack={() => Navigation.goBack(backToRoute)}
        >
            <RuleSelectionBase.Picker
                selectedItem={selectedTagItem}
                items={tagItems}
                onSave={onSave}
                backToRoute={backToRoute}
            />
        </RuleSelectionBase>
    );
}

export default AddTagPage;
