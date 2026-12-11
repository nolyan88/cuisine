import { getSetting } from './db.js';
import { runAllSources } from './importer/run.js';

let running = false;

export function startScheduler(log = console) {
  // Vérifie toutes les 10 minutes si une mise à jour est due
  setInterval(async () => {
    const hours = Number(getSetting('auto_import_hours', '0'));
    if (!hours || running) return;
    const last = Number(getSetting('last_auto_import', '0'));
    if (Date.now() - last < hours * 3600 * 1000) return;
    running = true;
    try {
      const { setSetting } = await import('./db.js');
      setSetting('last_auto_import', Date.now());
      const res = await runAllSources();
      log.info?.({ res }, 'Import automatique terminé');
    } catch (e) {
      log.error?.(e, 'Import automatique en échec');
    } finally {
      running = false;
    }
  }, 10 * 60 * 1000);
}
