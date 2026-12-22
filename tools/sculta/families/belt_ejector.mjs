// Low, open intake platform and inclined discharge trough. The mouth is at [0,.38,.31]
// (game-local [0,.31,-.38]), exactly where the simulation spawns the thrown item.
import {box,join,cyl} from '../components.mjs';
import {side} from '../belt-components.mjs';
export const block='BELT_EJECTOR', label='Belt Ejector', tiers=1, budgetClass='common';

export function body(){
  // Belt-height intake and a narrow riser; clearance above the chute is open, not a capped barrel.
  const cheek=[[-.28,-.27],[-.21,-.29],[.38,.13],[.38,.36],[.28,.36],[-.28,-.14]];
  return join(
    box('deck',[.88,.88,.16],[0,0,-.42],'petrol',.055),
    box('intake',[.70,.69,.055],[0,-.03,-.325],'steel',.035),
    side('riser',[[-.12,-.33],[.27,-.33],[.27,.10],[-.12,-.16]],-.18,.18,'petrol',false),
    side('chute',[[-.28,-.24],[.38,.20],[.38,.16],[-.28,-.28]],-.22,.22,'graphite',false),
    side('cheek',cheek,.22,.29,'ivory',false),
    'otherCheek = cheek | mirror(x)',
    cyl('feedRoller',.065,.42,[0,-.29,-.25],'steel',12,'x'),
    box('drive',[.15,.25,.19],[.30,-.10,-.18],'petrol',.035),
    box('driveTrim',[.055,.14,.05],[.345,-.10,-.06],'poppy',.008)
  );
}
