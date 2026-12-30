const language = import.meta.env.BASE_URL.split("/")[1];
export const destination = "/login?next=/" + language + "/";
export let scope = "";
export async function identify() {
  const response = await fetch("/api/user", { cache: "no-store" });
  if (response.status === 401) return location.replace(destination);
  if (!response.ok) throw Error();
  scope = (await response.json()).scope;
  if (!/^[a-f0-9]{64}$/.test(scope)) throw Error();
  return true;
}
type Entry = { updatedAt: string };
type Bag = Record<string, Entry>;
export function connect<T extends Bag>(
  read: () => T,
  receive: (s: string) => void,
  notify: (s: string) => void,
) {
  let stopped = false,
    busy = false,
    pending = false;
  let known: Bag = {};
  async function sync() {
    if (stopped) return;
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    const patch = Object.fromEntries(
      Object.entries(read()).filter(
        ([k, v]) => known[k]?.updatedAt !== v.updatedAt,
      ),
    );
    try {
      if (Object.keys(patch).length) notify("同步中…");
      const r = await fetch("/api/" + language, {
        method: "POST",
        headers: { "X-Study": scope, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
        signal: AbortSignal.timeout(20000),
      });
      if (stopped) return;
      if (r.status === 401) {
        location.replace(destination);
        return;
      }
      if (!r.ok) throw Error();
      const text = await r.text();
      if (stopped) return;
      receive(text);
      known = JSON.parse(text).records;
      notify("已同步");
    } catch {
      if (!stopped) notify("同步失败 · 将自动重试");
    } finally {
      busy = false;
      if (pending) {
        pending = false;
        void sync();
      }
    }
  }
  const focus = () => void sync();
  const timer = setInterval(focus, 60000);
  window.addEventListener("focus", focus);
  window.addEventListener("online", focus);
  void sync();
  return {
    sync,
    close() {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
    },
  };
}
