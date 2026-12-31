// True counts of people who finished each task, e.g. { brisket: 12 }. A task without one shows no label.
export const REAL = {};
export const learners = id => REAL[id] ?? 0;
export const isSample = () => false;
