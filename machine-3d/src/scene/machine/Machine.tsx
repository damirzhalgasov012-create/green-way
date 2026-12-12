import { Enclosure } from './Enclosure';
import { Display } from './Display';
import { TicketPrinter } from './TicketPrinter';
import { Chamber } from './Chamber';
import { Conveyor } from './Conveyor';
import { SortingGate } from './SortingGate';
import { Bins } from './Bins';
import { Electronics } from './Electronics';
import { WasteObject } from '../waste/WasteObject';

/** Full Green Way machine assembly. */
export function Machine() {
  return (
    <group>
      <Enclosure />
      <Display />
      <TicketPrinter />
      <Chamber />
      <Conveyor />
      <SortingGate />
      <Bins />
      <Electronics />
      <WasteObject />
    </group>
  );
}
