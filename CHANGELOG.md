# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Install or update Synced Tabs from the latest GitHub release with one command.
- Refresh the toolbar count every five minutes and check for late-arriving devices for 30 seconds while the popup is open.
- Offer a manual refresh and Brave Sync guidance when no tabs arrive.
- Show restore failures inline and notify about failed bulk restores even after the popup closes.

- Show the number of tabs available from synced devices on the toolbar badge.
- Request the `tabs` permission so synced tab titles and URLs are available when Brave exposes them.
- Show synced-tab favicons in the popup when the browser can retrieve them.
- Brave Origin extension: toolbar popup listing the open tabs of synced devices, with open-single-tab and per-device "Open all" (restoring each synced window).

### Fixed
- Use only the browser's favicon service, without loading synced icon URLs directly.
- Keep synced tabs visible when toolbar updates fail.
