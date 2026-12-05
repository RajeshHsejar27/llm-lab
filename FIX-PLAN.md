# App fixes and verification

| Work | Result |
|---|---|
| New Session and recovery | Dashboard New Session opens a fresh draft. Each draft has an account-scoped IndexedDB entry. Session history links to earlier device drafts. |
| Imported prompts | Browser verified that returning to a draft preserves its composer and appends the incoming prompt on request. Replace is also available. |
| Historical models | Ambiguous legacy IDs require a provider choice before sending. Browser verified that a disconnected model's response remains readable. |
| Draft writes | Stream updates are batched at 500 ms, with a flush on navigation. Device-save status and account-save confirmation are distinct. |
| Settings and favourites | Retry is available after a sync failure. Two isolated Chrome profiles verified database-backed Playground preferences. Two concurrent favourite additions both appeared in the second profile. |
| Studio aliases | The installed mistral:latest manifest digest matched the official mistral:7b manifest. The inventory and training submission use the digest check and persist the resolved checkpoint. |
| Comparison and clipboard | Switching models aborted both controlled in-flight browser requests. Copying a restored response produced the expected clipboard text and visible confirmation. |

The browser comparison test used controlled responses. It verifies client cancellation, not provider-side billing or remote execution. GPU execution and external SMTP delivery remain deferred.

## Follow-up on draft navigation

- Opening a saved account session now preserves the outgoing device draft. History displays the session name or a prompt excerpt, loaded from a lightweight IndexedDB index.
- Choosing a prompt from the Playground sidebar now offers Append or Replace when the composer already contains text.
- Navigating away aborts active comparison requests. Playground commands targeting a different session or a new draft reinitialize the workspace.
- Chrome verified opening account history and recovering the outgoing draft with its text intact. Disconnected history, clipboard feedback, imported prompt merging, and comparison cancellation also passed. TypeScript and diff checks passed.

## Remaining validation results

- Replace passed in Chrome. Only the imported prompt remained after reload.
- Ambiguous legacy model passed with controlled provider inventories. The transcript stayed visible, sending produced zero requests before provider selection and one afterward.
- IndexedDB upgrade passed with two version-1 drafts. Both appeared in history after migration and retained their prompt, response, model panel data and tested generation settings.
- The real alert evaluator processed a disposable job-completion event and sent one email through Brevo. A repeat evaluation sent zero additional emails. The evaluator was invoked directly. New message inbox receipt and unattended scheduler timing were not independently observed.

## Unattended email monitor

The real FastAPI startup monitor processed a completion event in an isolated PostgreSQL schema. Brevo accepted one message on the poll at 62 seconds. The poll at 122 seconds completed with the total still at one. The checkpoint contained the event ID, and the test schema was removed. Message reference: scheduler_33d86a35261a. The recipient confirmed inbox receipt for this reference, completing the end-to-end delivery check.
