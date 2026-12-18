# CDN and asset delivery

The app starts with the skeleton and requests other geometry on demand. Raw geometry names are content-addressed. The companion gzip represents the same decoded bytes, but gzip transport bytes can change across compressors. Serve gzip as application/gzip without Content-Encoding and revalidate it rather than treating the encoded stream as permanently immutable. Fingerprinted JS/CSS may use a year-long immutable cache. HTML, the worker, manifests and notices need release-aware revalidation.

The prepared inventory records the exact bytes and digests. Retain the matching shell and anatomy metadata together through deployment. Keep older deployment artifacts for rollback. File checkpoint resume is supported. Intra-file HTTP range resume is outside the app. Test provider response MIME, CORS and caching rules on an authorized staging endpoint before switching domains.
