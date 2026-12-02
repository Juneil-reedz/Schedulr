A local-first planner for events, meetings, tasks, habits, budgets, notes and reminders, in a floral clay design. Planner data is saved on your own computer.

## What's new in 1.3.0

- **Budget** has monthly spending limits in Philippine pesos, editable expense entries, and totals for spending, remaining funds, and over-budget amounts.
- **Habits** gives each habit its own card. Check off days, review Monday–Sunday weeks, and see the current streak.
- **Task cards** have custom titles, due dates, priorities, categories, and notes. Add checklist items directly inside the card. Completed items stay visible with a strike-through.
- **Event and meeting checklists** can be added to, checked off, shown, or hidden directly from saved cards in the Events and All saved Meetings lists.
- **Calendar dates** can use full-cell colors, background photos, and an emoji dragged in from the calendar toolbar.
- **Card customization** includes drag-to-reorder controls, colors, and background photos. The desktop sidebar is taller, with more space between navigation buttons.

## Install on Windows 10 or 11

1. Download the file ending in **x64-setup.exe** below.
2. Double-click it. If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**. This appears because the app is not code-signed.
3. Open Schedulr from the Start menu and allow notifications if asked.
4. In **Settings**, turn on **Start with Windows** so reminders always run, and press **Send one** under Test notification.

The `.msi` file is the same app for people who prefer Windows Installer packages. You only need one of the two.

## Install on Linux (64-bit)

Pick the file for your system below:

- **Ubuntu, Debian, Linux Mint, Pop!_OS:** download the `.deb`, then double-click it to open it in your software installer, or run `sudo apt install ./Schedulr_*_amd64.deb` in the folder you saved it to.
- **Fedora, openSUSE:** download the `.rpm`, then run `sudo dnf install ./Schedulr-*.x86_64.rpm` (openSUSE: `sudo zypper install ./Schedulr-*.x86_64.rpm`).
- **Any other Linux:** download the `.AppImage`, make it runnable with `chmod +x Schedulr_*_amd64.AppImage`, then double-click it. On Ubuntu 22.04 and newer you may first need `sudo apt install libfuse2` (on 24.04: `libfuse2t64`).

Schedulr appears in your applications menu. Your data is saved in `~/.local/share/com.schedulr.app`. Pip's voice needs speech voices on the computer; without them Pip shows the words only.

## Updates

From version 1.1.0 on, Schedulr checks for new versions by itself whenever you are online. When one is ready, an **Update** button appears in the top bar and Windows shows a notification. Click it, then **Update now**: Schedulr downloads the new version, closes for a moment and opens again. You can also check any time in **Settings > Updates**.

If you have version 1.0.0, install this version once by hand. After that, updates come inside the app.

## Feedback

Use the speech-bubble button in the top bar, or **Settings > Feedback**, to send ideas, problems or praise to the developer.

## Good to know

- Your data is saved in `%APPDATA%\com.schedulr.app` and is not removed when you update or uninstall.
- Closing the window keeps Schedulr in the system tray so reminders keep coming. Quit from the tray icon.
- Reminders cannot arrive while the laptop is off or asleep; anything missed is listed when Schedulr starts again.
- To move your data to another laptop, use **Settings > Your data > Back up**, then **Restore from a file** on the other laptop.
