import {splitterBody,railBody} from '../router-components.mjs';
export const block='SPLITTER', label='Splitter', tiers=1, budgetClass='common';
export const body=()=>splitterBody();
// All three routers close an unused side with it.
export const variants={rail:railBody};
