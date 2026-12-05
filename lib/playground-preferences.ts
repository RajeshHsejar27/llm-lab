export const defaults = { streaming: true, autoSave: true, syncSettings: false, defaultProvider: "", defaultTemp: 0.7 };

export function readPreferences(userId?: number) {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(`playground:${userId ?? "guest"}`) ?? "{}") } as typeof defaults; }
  catch { return defaults; }
}
