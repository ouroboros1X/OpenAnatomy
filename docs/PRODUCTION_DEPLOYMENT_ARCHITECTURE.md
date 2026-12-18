# Deployment architecture

The project site is static HTML and CSS with its own origin. Opening it does not initialize the viewer or fetch geometry. The viewer uses a separate root HTTPS origin so service workers and browser storage stay scoped to that release channel. The file-download origin serves Linux binaries and the release manifests. The local equivalent binds all three services to loopback.

Use static hosting for the site and the viewer. Keep geometry at the viewer origin for current worker allowlists, typed raw/gzip routes, and offline packaging. Large Debian and portable archives go to separately approved release storage. No database, site-side analytics or application account service is needed.
