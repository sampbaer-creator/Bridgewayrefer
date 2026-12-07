"use client";
import { useId } from "react";
import { BACKGROUND_DEFAULT, BACKGROUND_MAX, BACKGROUND_MIN, useBackgroundVisibility } from "../lib/appearance";

/** Slider for how much of the dashboard background photo shows through. */
export function BackgroundVisibilityControl({ className }: { className?: string }) {
  const [value, setValue] = useBackgroundVisibility();
  const id = useId();
  return <div className={["bw-background-control", className].filter(Boolean).join(" ")}>
    <div className="bw-background-control-label">
      <label htmlFor={id}>Background visibility</label>
      <output htmlFor={id}>{value}%</output>
    </div>
    <input id={id} type="range" min={BACKGROUND_MIN} max={BACKGROUND_MAX} step={5} value={value}
      aria-describedby={`${id}-hint`} onChange={event => setValue(Number(event.target.value))} />
    <div className="bw-background-control-foot">
      <small id={`${id}-hint`}>Saved on this device. Tables and forms stay solid for readability.</small>
      <button type="button" className="bw-background-reset" disabled={value === BACKGROUND_DEFAULT}
        onClick={() => setValue(BACKGROUND_DEFAULT)}>Reset</button>
    </div>
  </div>;
}
