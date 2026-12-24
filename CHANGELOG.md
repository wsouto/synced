# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-24

### Fixed

- Prevent an older background refresh from triggering a second icon rotation after the popup shows newer tabs.

## [0.2.0] - 2026-12-24

### Added

- Briefly rotate the toolbar icon when the synced tab list changes.

## [0.1.1] - 2026-12-24

### Changed

- Each release now publishes with its version-pinned installer already attached. The install and update command is unchanged.

## [0.1.0] - 2026-12-24

### Added

- List open tabs from synced devices in the Brave Origin toolbar popup. Open a single tab or restore all windows from a device.
- Show tab titles, URLs, and favicons when Brave makes them available. Favicons come from Brave's built-in service rather than external icon URLs.
- Show the synced tab count on the toolbar badge and refresh it every five minutes.
- Check for late-arriving devices for up to 30 seconds while the popup is open. Offer manual refresh and Brave Sync guidance when no tabs appear.
- Report failed restores in the popup and notify users about failed bulk restores even after the popup closes.
- Install or update on Linux with one command using the release's `install.sh` asset, without cloning the repository or using a browser store.

### Fixed

- Keep synced tabs visible when the toolbar badge fails to update.

[Unreleased]: https://github.com/wsouto/synced/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/wsouto/synced/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/wsouto/synced/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/wsouto/synced/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/wsouto/synced/releases/tag/v0.1.0
