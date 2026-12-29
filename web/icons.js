// One set, one weight. Drawn on a 24 grid.
const P = {
  look_up: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  refund: '<rect x="3" y="6.5" width="18" height="11" rx="1.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.4 9.6v0M17.6 14.4v0"/>',
  inspect: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  ask_boss: '<path d="M6.2 3.6l3 .9.9 4-2 1.6a12 12 0 0 0 5.8 5.8l1.6-2 4 .9.9 3c-.6 1.9-2 2.7-3.9 2.5C9.700 19.500 4.500 14.300 3.700 7.500 3.500 5.600 4.300 4.200 6.200 3.600z"/>',
  book: '<rect x="3.500" y="5" width="17" height="15.500" rx="1.5"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4M9 15l2.200 2.200L15.400 13"/>',
  cancel: '<rect x="3.500" y="5" width="17" height="15.500" rx="1.5"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4M9.600 13l4.800 4.800M14.400 13l-4.800 4.800"/>',
  call_nurse: '<path d="M9.500 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  message_doctor: '<path d="M4 5h16v11.500H11L6.500 20v-3.500H4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  pick: '<path d="M3.500 8L12 3.800 20.500 8v8.500L12 20.500 3.500 16.500z"/><path d="M3.500 8L12 12.200 20.500 8M12 12.200v8.300"/>',
  load: '<path d="M2.500 6.500h11.500v10H2.500zM14 10h4l3.500 3.500v3H14z"/><circle cx="7" cy="17.500" r="2"/><circle cx="17.500" cy="17.500" r="2"/>',
  key: '<circle cx="7.500" cy="12" r="4"/><path d="M11.500 12H21M17.500 12v3.600M21 12v2.600"/>',
  rules: '<path d="M8.500 6h12M8.500 12h12M8.500 18h12M3.800 6h.4M3.800 12h.4M3.800 18h.4"/>',
  minus: '<path d="M6 12h12"/>',
  yes: '<path d="M4.500 12.800l5 5L19.500 7"/>',
  no: '<path d="M6 6l12 12M18 6L6 18"/>',
  shop: '<path d="M4 9.500l1.500-5h13L20 9.500M4 9.500h16M5 9.500V20h14V9.500M9.500 20v-6h5v6"/>',
  clinic: '<path d="M9.500 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  warehouse: '<path d="M3.500 8L12 3.800 20.500 8v8.500L12 20.500 3.500 16.500z"/><path d="M3.500 8L12 12.200 20.500 8M12 12.200v8.300"/>',
  hand: '<path d="M7 12.500V6.200a1.600 1.600 0 0 1 3.200 0V11M10.200 11V4.600a1.600 1.600 0 0 1 3.200 0V11M13.400 11V6a1.600 1.600 0 0 1 3.200 0v7.500c0 4.500-2 7-5.600 7-3 0-4.300-1.500-5.700-4.200L3.700 13c.9-1.300 2.300-1 3.300-.5z"/>',
  plug: '<path d="M8 3v5M16 3v5M5.500 8h13v3.500a6.500 6.500 0 0 1-13 0zM12 18v3.500"/>',
  learn: '<path d="M3.500 18.500l5-6 4 3 8-10M15.500 5.500h5v5"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M16 8V4H4v12h4"/>',
  code: '<path d="M8.500 7L3.500 12l5 5M15.500 7l5 5-5 5"/>',
  again: '<path d="M19.500 12a7.500 7.500 0 1 1-2.400-5.500M19.500 3.500v4.300h-4.300"/>',
};
P.find_orders = P.find_patient = P.slots = P.read_order = P.look_up;
P.count_shelf = P.inspect;
P.charge = P.refund;
P.adjust_till = P.read_notebook = P.hand;
export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[name] ?? P.look_up}</svg>`;
