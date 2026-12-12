import { useState } from 'react';
import { useT, type StringKey } from '../i18n';
import { useSim } from '../simulation/store';
import { ApiError, signIn, signOut } from '../online/greenwayApi';

/** Connects the machine to the shared Green Way database (administrator sign-in). */
export function OnlinePanel() {
  const t = useT();
  const online = useSim((s) => s.online);
  const setOnline = useSim((s) => s.setOnline);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<StringKey | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const em = await signIn(email.trim(), pw);
      setOnline(em);
      setOpen(false);
      setPw('');
    } catch (x) {
      const code = x instanceof ApiError ? x.code : 'server';
      setErr(code === 'badCreds' ? 'on.badCreds' : code === 'notAdmin' ? 'on.notAdmin' : code === 'network' ? 'on.network' : 'on.server');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="panel-title flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${online ? 'bg-gw-400' : 'bg-graphite-500'}`} />
          {t('on.title')}
        </h2>
        {online ? (
          <button
            className="btn px-2.5 py-1 text-[11px]"
            onClick={() => {
              signOut();
              setOnline(null);
            }}
          >
            {t('on.disconnect')}
          </button>
        ) : (
          !open && (
            <button className="btn border-gw-600/60 px-2.5 py-1 text-[11px] text-gw-300" onClick={() => setOpen(true)}>
              {t('on.connect')}
            </button>
          )
        )}
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-graphite-400">{online ? t('on.online') : t('on.offline')}</p>
      {online && <p className="mt-1 truncate text-[10px] text-graphite-500">{t('on.as', { email: online })}</p>}
      {!online && open && (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-1.5">
          <input
            type="email"
            required
            autoComplete="username"
            placeholder={t('on.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-graphite-700 bg-graphite-900 px-2.5 py-1.5 text-sm text-white outline-none focus:border-gw-500"
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder={t('on.password')}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            className="rounded-lg border border-graphite-700 bg-graphite-900 px-2.5 py-1.5 text-sm text-white outline-none focus:border-gw-500"
          />
          {err && <p className="text-[11px] font-semibold text-red-300">{t(err)}</p>}
          <div className="flex gap-1.5">
            <button type="submit" disabled={busy} className="btn btn-active flex-1 justify-center py-1.5 text-xs">
              {busy ? t('on.connecting') : t('on.connect')}
            </button>
            <button type="button" className="btn py-1.5 text-xs" onClick={() => setOpen(false)}>
              {t('tk.close')}
            </button>
          </div>
          <p className="text-[10px] leading-snug text-graphite-500">{t('on.hint')}</p>
        </form>
      )}
    </section>
  );
}
