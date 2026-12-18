# Local staging

Assemble the candidate using the [release guide](RELEASE_ENGINEERING_GUIDE.md). Run `node scripts/serve-preview.mjs`. Visit loopback port 41991 for the site, 41992 for the app and 41993 for Linux downloads. The staged site and app use noindex and disallow crawlers. These directives do not provide access control. The local host listens only on 127.0.0.1.

Run `node scripts/smoke-preview.mjs` while the ports are free. That script starts and stops the staging servers automatically. Use a fresh profile for an independent browser check. Any external pilot needs a separate approved origin, access controls, restricted logs and a verified private feedback channel.
