# Privacy audit

The deployed frontend has no account, telemetry, cloud sync or remote crash upload. Workspaces and learning records are saved locally. Backup export is user initiated. Optional encryption protects exported content with PBKDF2 and AES-GCM. Data in the web storage profile and plaintext backups is readable by a process with profile access. Rendered claims and notes remain separate from optional browser assistant tools.

Medical feedback asks for a versioned claim and optional reviewer identity/qualification. It downloads locally and does not advance approval state. External citations are visible links and may contact their publisher when selected. [Network record](NETWORK_ACTIVITY_REPORT.md)
