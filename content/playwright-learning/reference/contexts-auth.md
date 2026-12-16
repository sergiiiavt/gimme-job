# Browser contexts and authentication

A context owns browser state for a persona. Page fixtures should start independent tests with independent contexts. A single test can use two contexts to observe how a buyer and an admin see the same server-side change.

## Reuse login state

Sign in once under an appropriate identity, wait for the authenticated screen and save `context.storage_state(path=...)`. Pass the result when creating each test context. The serialized state contains cookies and local storage for the relevant origins. For apps that store auth in IndexedDB, capture it explicitly with `indexed_db=True`. Session storage has a separate per-tab lifetime and is outside the standard storage-state file.

```py
signed_in = browser.new_context()
guest = browser.new_context()
# The lab seeds a local demo cookie in signed_in.
assert guest.cookies() == []
restored = browser.new_context(storage_state=signed_in.storage_state())
```

The Python lab's `test_context_isolation_and_storage_state` closes every context, restores a demo cookie and checks that the guest stays independent.

## Keep accounts independent

Fresh contexts isolate client-side state. They can still use the same server account and mutate the same records. Use a distinct test identity per concurrent worker when tests alter account-level state. For one scenario involving two roles, create both contexts explicitly and assert the effects from each role.

## Diagnose an apparently lost session

Check that captured cookies include the expected domain and path, that the correct origin owns stored tokens, and that capture happened after redirect/login completion. Use a clean context to restore the saved state and check an authenticated URL. Check expiry and server revocation separately. Store real authentication artifacts in a local ignored directory and keep them out of commits and shared traces.
