# Asset compression

The existing setup uses meshoptimizer simplification during asset preparation with shared in-app decoding for binaries and gzip transport. Phase 7 measured 79 generated geometry files at 97,893,952 bytes raw and 57,397,949 bytes gzip, about 41.4% smaller. The browser caches gzip files and the geometry worker checks decoded hashes. Linux bundles gzip only. The native loopback host can decode a bounded raw geometry response for WebKit versions without gzip stream decoding. No further vertex changes were made. The default skeleton has 5 compressed files at 4,736,623 bytes.

Draco and Zstandard would require decoder distribution and matched device benchmarks. KTX2 is relevant when source textures exist. Brotli can help the server deliver JavaScript and JSON. Recompression, alternative codec benchmarks, and distinct clinically verified geometry-quality packages remain open. [Asset pipeline](ASSET_PIPELINE.md)
