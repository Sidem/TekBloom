import {filterBody,starBody} from '../router-components.mjs';
export const block='FILTER', label='Filter', tiers=1, budgetClass='common';
export const body=()=>filterBody();
export const variants={star:starBody};
