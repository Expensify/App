# SelectionList components

This doc explains when and how to use the `SelectionList` and `SelectionListWithSections` components in New Expensify.

## Overview


There are two main components:

- [**`SelectionList`**](../src/components/SelectionList/BaseSelectionList.tsx) - For displaying a single array of data (no sections)
- [**`SelectionListWithSections`**](../src/components/SelectionList/SelectionListWithSections/BaseSelectionListWithSections.tsx) - For displaying data organized into multiple sections

## When to Use Each Component

### Use `SelectionList` when:

- Your data is a **single flat array** of items
- You don't need to group items into sections with headers
- You want a simpler, more performant solution for flat lists
- Your data structure looks like: `[{item1}, {item2}, {item3}]`


### Use `SelectionListWithSections` when:

- Your data is organized into **multiple sections** with headers
- You need to group related items together (e.g., "Recent", "All Contacts", "Groups")
- Your data structure looks like:
  ```typescript
  [
    { title: 'Section 1', data: [{item1}, {item2}] },
    { title: 'Section 2', data: [{item3}, {item4}] }
  ]
  ```

## Basic Usage Examples

### Example 1: Simple SelectionList

```tsx
<SelectionList
    data={options}
    ListItem={SingleSelectListItem}
    onSelectRow={(item) => {
        setSelectedOption(item.keyForList);
        Navigation.goBack();
    }}
    shouldShowTextInput
    textInputOptions={{
        label: "Search items",
        value: searchText,
        onChangeText: setSearchText,
        headerMessage
    }}
/>
```

### Example 2: SelectionListWithSections

```tsx
<SelectionListWithSections
    sections={[
        { title: 'Recent', data: recentContacts, sectionIndex: 0 },
        { title: 'All Contacts', data: allContacts, sectionIndex: 1 },
    ]}
    ListItem={UserListItem}
    shouldUseOptionRole
    onSelectRow={handleSelectContact}
    shouldShowTextInput
    textInputOptions={{
        label: "Search items",
        value: searchText,
        onChangeText: setSearchText,
        headerMessage
    }}
/>
```

`shouldUseOptionRole` is required. Pass `true` when pressing a row picks it: single-select rows are then announced as options with their selected state, and on web the list becomes their listbox, while multi-select rows keep their own role, like a checkbox with its checked state. Pass `false` when the rows are fields that open an editor, like the recipient row on the expense confirmation, so they stay buttons.

## Pinning the pre-selected item

A searchable list focuses its search input on open, so on mobile the keyboard covers most of the list. When the list can open with an item already selected, move that item to the top so it stays visible instead of sitting in its natural position behind the keyboard.

- **Snapshot the selection when the list opens**, for example with `useInitialSelection` (from `@hooks/useInitialSelection`), and pin the snapshot rather than the live selection. Otherwise a tap reorders the list while the user is looking at it. If the saved value loads after the first render, take the snapshot once it is available, or the selected row is never pinned.
- **Pin before filtering.** Call `moveInitialSelectionToTop` (from `@libs/SelectionListOrderUtils`) on the full list and filter its result, so the selected item also stays first in search results.
- **Short lists keep their natural order.** `moveInitialSelectionToTop` returns the list unchanged when it has fewer than `CONST.STANDARD_LIST_ITEM_LIMIT` items. Use `shouldMoveInitialSelectionToTop` when other logic needs to know whether the pin applied.
- **A clear or "None" row goes directly below the pinned selection**, not above it.

```tsx
const initialSelectedValue = useInitialSelection(selectedValue, {resetOnFocus: true});
const orderedOptions = moveInitialSelectionToTop(options, initialSelectedValue ? [initialSelectedValue] : []);
const filteredOptions = orderedOptions.filter((option) => isSearchMatch(option, searchText));

<SelectionList
    data={filteredOptions}
    ListItem={SingleSelectListItem}
    onSelectRow={handleSelectRow}
    shouldShowTextInput
    textInputOptions={{
        label: "Search items",
        value: searchText,
        onChangeText: setSearchText,
        headerMessage
    }}
    initiallyFocusedItemKey={initialSelectedValue}
/>
```

`SelectionScreen` does not pin by itself: it renders the `data` it receives as is. A page built on it must call `useSelectionListSearch` with the full list and pass the returned `filteredData` and `textInputOptions` to `SelectionScreen`. The hook snapshots the selected items, pins them, and then filters. It also returns `pinnedValues` for callers that need to know what was pinned.

## Related Components

- `SelectionScreen` - Wrapper component that includes screen layout (1 section)
- `SelectionListWithModal` - Selection list with modal interaction (1 section)

