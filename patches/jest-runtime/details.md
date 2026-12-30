# `jest-runtime` patches

### [jest-runtime+30.5.2+001+skip-source-read-when-transform-is-cached.patch](jest-runtime+30.5.2+001+skip-source-read-when-transform-is-cached.patch)

- Reason:

    ```
    Jest read the source of every module again in every test file, even when its transformed code was already in memory.
    With this patch it only reads the source when the transform is not cached. Jest has merged the same change.
    Remove this patch when we update to the first Jest release after 30.5.2.
    ```

- Upstream PR/issue: https://github.com/jestjs/jest/pull/16477
- E/App issue: https://github.com/Expensify/App/issues/111421
- PR introducing patch: https://github.com/Expensify/App/pull/111425

### [jest-runtime+30.5.2+002+reuse-compiled-code-between-test-files.patch](jest-runtime+30.5.2+002+reuse-compiled-code-between-test-files.patch)

- Reason:

    ```
    With --experimental-vm-modules, Node keeps V8 from reusing the compiled code of a script that comes with an
    importModuleDynamically callback, and Jest passed one for every module. So every test file compiled the whole app again.
    With this patch only code that contains `import(`, `eval` or `Function(...)` gets the callback. Code that builds a
    dynamic import in another way fails with ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING; no installed package does that.
    V8 reuses the code the same way for every Jest project that doesn't set the flag. Like there, coverage has to come
    from Istanbul (our default): with --coverageProvider=v8, reused code loses branch details.
    Jest has merged the same idea, but only for its own files, so App code still needs this patch after that release.
    Remove it when we stop setting --experimental-vm-modules, or when Jest reuses the compiled code of App files too.
    ```

- Upstream PR/issue: https://github.com/jestjs/jest/pull/16816 (only covers Jest's own files)
- E/App issue: https://github.com/Expensify/App/issues/111421
- PR introducing patch: https://github.com/Expensify/App/pull/111425

### [jest-runtime+30.5.2+003+copy-coverage-faster.patch](jest-runtime+30.5.2+003+copy-coverage-faster.patch)

- Reason:

    ```
    After every test file, Jest copies the coverage of every module that file loaded. It rebuilt all of it property by
    property, which took about a quarter of the CPU time of a CI test job. Coverage is plain data, so this patch copies it
    with the small function that Jest has merged. For our Istanbul coverage, the copy is identical.
    Remove this patch when we update to the first Jest release after 30.5.2.
    ```

- Upstream PR/issue: https://github.com/jestjs/jest/pull/16821
- E/App issue: https://github.com/Expensify/App/issues/111421
- PR introducing patch: https://github.com/Expensify/App/pull/111425
