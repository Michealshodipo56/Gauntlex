# Account deletion safety

Gauntlex uses managed Neon Auth. During a production disposable-account QA run,
the app-data deletion request returned 204, then the auth provider's
self-deletion route returned 404. The sign-in identity remained. Performing
those two operations from the browser in that order is not safe.

Until complete identity and application data removal can be coordinated,
Settings clearly marks full account deletion unavailable and directs the
learner to the administrator. The API rejects `DELETE /api/me` with 503
without touching any application data; this protects cached older clients too.
The existing learning-progress reset and account-data export are separate,
still working, and do not promise full account deletion.

To restore self-service deletion, first establish a supported identity-removal
mechanism for this managed auth branch, with scoped server-side authorization
and fresh-user confirmation. Do not put an administrator credential in the
browser. Design an idempotent, recoverable server-side flow that removes both
identity and all app records, handles partial failures without false success,
and verifies that a deleted learner cannot sign in again. Exercise that flow
on a disposable learner and confirm other accounts are unchanged before
re-enabling the Settings action. No production migration or auth configuration
change is included in this safeguard.
