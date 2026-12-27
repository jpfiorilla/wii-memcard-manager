import { useRef } from "react";
import { say as sayMessage, setUpdating } from "@/components/messages/messages";
import type { UpdateState } from "@/vite-env";

/** Restarts in the new version, or says why not yet. */
export function useInstallUpdate() {
  return async () => {
    const r = await window.updates.install();
    if (!r.ok) sayMessage({ title: r.error });
  };
}

/** The same, but looks for a new version first when none is ready. It always says what came of it, or restarts. */
export function useUpdateNow() {
  const install = useInstallUpdate();
  const isLooking = useRef(false);
  return async () => {
    const say = (what: string) => sayMessage({ title: what });
    const now = await window.updates.get();
    if (!now.canUpdate) return void say("This copy can't update itself");
    if (now.status === "ready") return install();
    if (isLooking.current) return;
    isLooking.current = true;
    const show = ({ status, version, progress = 0 }: UpdateState) => {
      if (status === "downloading" && version) setUpdating({ version, progress });
      // Still up while it's unpacked and checked, until the app is gone.
      else if (status === "ready" && version) setUpdating({ version, progress: 1 });
    };
    const stop = window.updates.onChanged(show);
    try {
      show(now);
      await window.updates.check();
      const { status } = await window.updates.get();
      if (status === "ready") await install();
      else say(status === "failed" ? "Couldn't get the update. Try again in a bit." : `${__APP_VERSION__} is the latest`);
    } finally {
      stop();
      setUpdating(null);
      isLooking.current = false;
    }
  };
}
