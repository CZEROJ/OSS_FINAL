import { useEffect, useRef, useState } from "react";

export function StickyToolbar({ className, children }) {
  const ref = useRef(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const bar = ref.current;
    function measure() {
      setPinned(Math.abs(bar.getBoundingClientRect().top - parseFloat(getComputedStyle(bar).top)) < 1);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(bar.parentElement);
    measure();
    window.addEventListener("scroll", measure, { passive:true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);
  return <div ref={ref} className={"sticky-toolbar " + className} data-pinned={pinned}>{children}</div>;
}
