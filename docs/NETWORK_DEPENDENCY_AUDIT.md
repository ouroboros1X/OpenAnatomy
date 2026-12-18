# Network dependency audit

The production entry HTML loads local JavaScript, CSS, geometry worker, app icons and a web manifest. Both model catalogues, manifests, relationships, an atlas thumbnail, the lesson catalogue and credits are served from the same origin. The default font stack uses local system fonts. Three.js, React and icon components are bundled. Geometry is fetched same origin by the existing worker. Build-time preparation uses pinned upstream inputs and can require downloads on a clean checkout.

External dataset attribution and medical references are outbound links opened on request. They are outside the service worker's cache scope. There are no runtime requests for remote fonts, BioDigital assets, analytics, accounts or AI. Automatic service worker update checks contact the app origin when online. Linux serves its own local assets on loopback. In Chrome the launch server was fully stopped and probed before relaunch. [Offline test results](OFFLINE_TEST_RESULTS.md)
