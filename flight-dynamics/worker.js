// Runs the planner's long searches off the page's thread, so a slow phone keeps scrolling meanwhile
import * as T from './transfer.js?v=1';

self.onmessage = ({ data: { id, fn, args } }) => self.postMessage({ id, result: T[fn](...args) });
