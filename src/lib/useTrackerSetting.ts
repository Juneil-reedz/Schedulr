"use client";

import { useRef, useState } from "react";
import { useApp } from "./store";
import type { Settings } from "./types";

export function useTrackerSetting<K extends "budgetTracker" | "habits">(key: K) {
  const value = useApp((state) => state.settings[key]);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);

  async function update(change: (current: Settings[K]) => NonNullable<Settings[K]>) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    const { settings, setSetting, fail } = useApp.getState();
    try {
      await setSetting(key, change(settings[key]));
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return { value, saving, update };
}
