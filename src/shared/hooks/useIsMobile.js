import { useState, useEffect } from 'react';

export const useIsMobile = (breakpoint = 768) => {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < breakpoint;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const query = `(max-width: ${breakpoint - 1}px)`;
    const mql = window.matchMedia ? window.matchMedia(query) : null;

    const handleChange = () => {
      setIsMobile(window.innerWidth < breakpoint);
    };

    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleChange);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(handleChange);
      }
    }
    window.addEventListener('resize', handleChange);

    return () => {
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', handleChange);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(handleChange);
        }
      }
      window.removeEventListener('resize', handleChange);
    };
  }, [breakpoint]);

  return isMobile;
};

export default useIsMobile;
