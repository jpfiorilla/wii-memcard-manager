import { useRef } from "react";
import { say as sayMessage } from "@/components/messages/messages";
import type { UpdateState } from "@/vite-env";

/** Restarts in the new version, or says why not yet. */
export function useInstallUpdate() {
  return async () => {
    const r = await window.updates.install();
    if (!r.ok) sayMessage({ title: r.error });
  };
}

/** The same, but looks for a new version first when none is ready. It always says what came of it. */
export function useUpdateNow() {
  const install = useInstallUpdate();
  const isLooking = useRef(false);
  return async () => {
    const say = (what: string) => sayMessage({ title: what });
    const { status, version, canUpdate } = await window.updates.get();
    if (!canUpdate) return void say("This copy can't update itself");
    if (status === "ready") return install();
    if (isLooking.current) return;
    isLooking.current = true;
    let isTold = false;
    const tell = (s: UpdateState) => {
      if (isTold || s.status !== "downloading") return;
      isTold = true;
      say(`Downloading ${s.version}. The app restarts when it's done.`);
    };
    const stop = window.updates.onChanged(tell);
    try {
      if (status === "downloading") tell({ status, version });
      else say("Checking for updates");
      await window.updates.check();
      const now = await window.updates.get();
      if (now.status === "ready") await install();
      else say(now.status === "failed" ? "Couldn't get the update. Try again in a bit." : `${__APP_VERSION__} is the latest`);
    } finally {
      stop();
      isLooking.current = false;
    }
  };
}
