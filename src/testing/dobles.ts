import type { PreferencesPlugin } from '@capacitor/preferences';

export function preferenciasEnMemoria(): { datos: Map<string, string>; plugin: PreferencesPlugin } {
  const datos = new Map<string, string>();
  const plugin = {
    get: async ({ key }: { key: string }) => ({ value: datos.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => void datos.set(key, value),
    remove: async ({ key }: { key: string }) => void datos.delete(key),
  } as unknown as PreferencesPlugin;
  return { datos, plugin };
}
