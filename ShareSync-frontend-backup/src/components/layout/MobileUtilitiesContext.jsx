import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';

// R2.1: registered actions stay owned by their existing feature components.
const MobileUtilitiesContext = createContext(null);

export function MobileUtilitiesProvider({ active, children }) {
  const [actions, setActions] = useState({});
  const register = useCallback((name, action) => {
    const owner = Symbol(name);
    setActions(previous => ({ ...previous, [name]: { owner, action } }));
    return () => setActions(previous => {
      if (previous[name]?.owner !== owner) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }, []);
  const value = useMemo(() => ({ active: Boolean(active), actions, register }), [active, actions, register]);
  return <MobileUtilitiesContext.Provider value={value}>{children}</MobileUtilitiesContext.Provider>;
}

export function useMobileUtilities() {
  return useContext(MobileUtilitiesContext);
}

export function useMobileUtilityAction(name, action, enabled = true) {
  const utilities = useMobileUtilities();
  const ref = useRef(action);
  useLayoutEffect(() => { ref.current = action; }, [action]);
  const active = Boolean(utilities?.active && enabled);
  const register = utilities?.register;
  useLayoutEffect(() => {
    if (!active || !register) return undefined;
    return register(name, () => ref.current());
  }, [active, register, name]);
  return active;
}
