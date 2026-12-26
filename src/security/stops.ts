import { CONFIG_STOP } from './config';
import { CRYPTO_STOP } from './crypto';
import { INJECTION_STOP } from './injection';
import { NEIGHBOR_STOP } from './neighbor';
import { SESSION_STOP } from './session';
import { TRACES_STOP } from './traces';
/** Paradas que se pueden jugar, en orden. */
export const STOPS = [SESSION_STOP, NEIGHBOR_STOP, INJECTION_STOP, CONFIG_STOP, CRYPTO_STOP, TRACES_STOP];
