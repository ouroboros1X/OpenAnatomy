# Production deployment guide

Public deployment is gated. After owner approval, identify an HTTPS origin for each prepared tree and publish the project site, root app and separately stored artifacts as one reviewed release. Rebuild the preview with the authorized app and download origins to verify links before publication. Preview labels and noindex are intentional in this generator. A public-channel change requires explicit review rather than a silent flag.

Keep DNS/TLS credentials outside the build. Use the verified host CSP and disable excess browser permissions. Confirm that app and worker files are same-origin, staging and stable use separate origins, unknown geometry returns 404 and precompressed geometry retains matching bytes. Configure HSTS only after the approved HTTPS origins are reliably served and understand domain scope. No external endpoint exists to test here.
