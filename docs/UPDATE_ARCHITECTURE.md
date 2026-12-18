# Updates

The PWA uses the browser's service worker lifecycle. A worker precaches its complete build or fails installation. The previous worker remains active until all its pages close. Connected users can check for an update from the offline panel. After reopening, the new worker handles navigation with its matching inventory. Files from existing anatomy packs remain available for reuse, and the package screen shows whether the current revision is installed.

Native artifacts currently use manual upgrades. Publish versioned artifacts and checksums. Signing, authenticated release-channel metadata, content withdrawal notifications, and automated rollback are not implemented. Keep prior builds available to a host operator, and back up personal data before sidegrading or reverting.
