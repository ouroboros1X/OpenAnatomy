# Infrastructure cost model

Planning estimate dated 2026-12-11. Assume 5.4 MB for a first skeleton session, 25% of users downloading the remaining 28.72 MB of the male pack, 10% downloading the 23.94 MB female pack, and 5% downloading one roughly 58.14 MB Linux artifact. This yields about 17.9 MB of delivered bytes per monthly user before retries. A production server or cache hit can change the transferred byte count. It does not change the users' need to download bytes.

- 100 users. About 1.8 GB per month.
- 1,000 users. About 17.9 GB.
- 10,000 users. About 179 GB.
- 100,000 users. About 1.79 TB.

A conservative 45 object reads per user gives about 4.5 million reads at 100,000 users. Three retained copies of the core app plus both Linux artifacts consume roughly 0.8–0.9 GB, before logs, backups or compression effects. Under the published R2 Standard allowances, modeled storage and reads fit the free tier if the account has no competing usage. This is conditional on provider terms, routes and traffic mix. At 1 million users, 45 million R2 Class B reads would imply about USD 12.60 above a 10 million allowance at USD 0.36 per million, excluding storage, Class A, domain fees and separate services. An operator should budget peak retries and uncached viral downloads.

Costs paid in this phase were zero for hosting. Domain renewal, paid plans and spending alerts require the owner's chosen provider. Set limits before provisioning. Reassess after the first authorized pilot. [Provider quotes and exclusions](HOSTING_PROVIDER_EVALUATION.md)
