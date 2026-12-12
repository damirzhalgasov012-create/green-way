import { useEffect } from 'react';
import { Scene } from './scene/Scene';
import { startSequenceRunner } from './simulation/sequence';
import { Header } from './ui/Header';
import { ViewControls } from './ui/ViewControls';
import { WastePanel } from './ui/WastePanel';
import { Dashboard } from './ui/Dashboard';
import { ComponentInfoPanel, ComponentList } from './ui/ComponentInspector';
import { EventLog } from './ui/EventLog';
import { HelpHint } from './ui/HelpHint';
import { TicketPanel } from './ui/TicketPanel';
import { OnlinePanel } from './ui/OnlinePanel';
import { startQrWatch } from './online/qrWatch';
import { useSim } from './simulation/store';

/**
 * Layout:
 *  - desktop (lg+): full-screen 3D canvas with floating panels left/right
 *  - mobile: canvas on top, panels stacked below in a scroll area
 */
export default function App() {
  useEffect(() => startSequenceRunner(), []);
  useEffect(() => startQrWatch(), []);
  const lang = useSim((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-graphite-950">
      <Header />
      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:block lg:overflow-hidden">
        {/* 3D viewport */}
        <div id="viewport" className="relative h-[54vh] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
          <Scene />
          <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-2">
            <div className="pointer-events-auto max-w-full overflow-x-auto">
              <ViewControls />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center gap-2 px-2 lg:bottom-3">
            <div className="pointer-events-auto hidden w-full justify-center lg:flex">
              <ComponentInfoPanel />
            </div>
            <HelpHint />
          </div>
        </div>

        {/* mobile: info card under the viewport */}
        <div className="px-2 pt-2 lg:hidden">
          <ComponentInfoPanel />
        </div>

        {/* left column */}
        <aside className="flex flex-col gap-2 p-2 lg:pointer-events-none lg:absolute lg:bottom-3 lg:left-3 lg:top-3 lg:w-[290px] lg:overflow-y-auto lg:p-0 scrollbar-thin">
          <div className="lg:pointer-events-auto">
            <WastePanel />
          </div>
          <div className="lg:pointer-events-auto">
            <ComponentList />
          </div>
        </aside>

        {/* right column */}
        <aside className="flex flex-col gap-2 p-2 pt-0 lg:pointer-events-none lg:absolute lg:bottom-3 lg:right-3 lg:top-3 lg:w-[340px] lg:overflow-y-auto lg:p-0 scrollbar-thin">
          <div className="lg:pointer-events-auto">
            <OnlinePanel />
          </div>
          <div className="lg:pointer-events-auto">
            <TicketPanel />
          </div>
          <div className="lg:pointer-events-auto">
            <Dashboard />
          </div>
          <div className="lg:pointer-events-auto">
            <EventLog />
          </div>
        </aside>
      </main>
      <div id="print-area" aria-hidden="true" />
    </div>
  );
}
