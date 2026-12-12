import { useSim } from '../simulation/store';
import { ApiError, txClaimed } from './greenwayApi';

/** Every 2 s asks the database whether a student confirmed the QR on the screen; expires it after 10 min. */
export function startQrWatch(): () => void {
  let busy = false;
  const timer = window.setInterval(async () => {
    const s = useSim.getState();
    const q = s.qr;
    if (!q || q.status !== 'pending' || busy) return;
    busy = true;
    try {
      const done = await txClaimed(q.code);
      const cur = useSim.getState().qr;
      if (!cur || cur.code !== q.code || cur.status !== 'pending') return;
      if (done) {
        s.setQr({ ...cur, status: 'claimed' });
        s.addLog('log.qrClaimed', { code: q.code }, 'ok');
      } else if (Date.now() > Date.parse(q.expires_at)) {
        s.setQr({ ...cur, status: 'expired' });
        s.addLog('log.qrExpired', { code: q.code }, 'warn');
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'auth') s.setOnline(null);
    } finally {
      busy = false;
    }
  }, 2000);
  return () => window.clearInterval(timer);
}
