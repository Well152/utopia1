import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Boss } from "@/data/bosses";
import { nowMinutesInRegion, formatMinutes24 } from "@/hooks/use-region";
import { parseSpawn, todayBR } from "@/lib/spawn";

const KEY = "utopia-spawn-alert";

type AlertPrefs = { enabled: boolean; minutes: number };

function readPrefs(): AlertPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { enabled: false, minutes: 5, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { enabled: false, minutes: 5 };
}

export function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.65);
  } catch {
    /* ignore */
  }
}

/** Avisa (notificação do navegador + aviso na tela) X minutos antes de cada spawn. */
export function useSpawnAlerts(bosses: Boss[], region: string) {
  const [prefs, setPrefs] = useState<AlertPrefs>({ enabled: false, minutes: 5 });
  const fired = useRef<Set<string>>(new Set());

  useEffect(() => setPrefs(readPrefs()), []);

  const save = useCallback((next: AlertPrefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const toggle = useCallback(async () => {
    if (prefs.enabled) {
      save({ ...prefs, enabled: false });
      toast("Alertas de spawn desligados");
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => undefined);
    }
    save({ ...prefs, enabled: true });
    toast.success(`Alertas ligados: você será avisado ${prefs.minutes} min antes de cada boss`);
  }, [prefs, save]);

  const setMinutes = useCallback((minutes: number) => save({ ...prefs, minutes }), [prefs, save]);

  useEffect(() => {
    if (!prefs.enabled || bosses.length === 0) return;
    const check = () => {
      const now = nowMinutesInRegion(region);
      const day = todayBR();
      const due: string[] = [];
      for (const b of bosses) {
        for (const s of b.spawns) {
          const m = parseSpawn(s);
          if (m < 0) continue;
          const diff = ((m - now) % 1440 + 1440) % 1440;
          if (diff > 0 && diff <= prefs.minutes) {
            const id = `${day}|${b.key}|${s}`;
            if (fired.current.has(id)) continue;
            fired.current.add(id);
            due.push(`${b.nome} às ${formatMinutes24(m, 0)}`);
          }
        }
      }
      if (due.length === 0) return;
      const title = due.length === 1 ? "Boss nascendo em breve" : `${due.length} bosses nascendo em breve`;
      const body = due.slice(0, 4).join(" • ") + (due.length > 4 ? ` e mais ${due.length - 4}` : "");
      toast(title, { description: body, duration: 15000 });
      beep();
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(title, { body, tag: "utopia-spawn", icon: "/favicon.ico" });
        } catch {
          /* ignore */
        }
      }
    };
    check();
    const t = setInterval(check, 20_000);
    return () => clearInterval(t);
  }, [prefs.enabled, prefs.minutes, bosses, region]);

  return { enabled: prefs.enabled, minutes: prefs.minutes, toggle, setMinutes };
}
