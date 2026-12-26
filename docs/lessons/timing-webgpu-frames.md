Waiting for the graphics card after every frame makes a fast game look slow: the chip sits half idle, lowers its clock, and frames measure about twice their real cost.

On 2026-12-26 Ultra measured 19 to 20 ms a frame whatever was switched off, and quality was cut to match. One stray 10 ms reading gave it away. Keeping two frames in flight, as a browser does, and timing the gap between finished frames gave 5.5 ms for the same scene. `tools/perf.mjs` works this way.

Check any new measure by drawing more pixels: at 4K (2.25 times as many) the cost rose 1.8 times. If it had not moved, it would not have been measuring drawing. Also look at `uptime` first, because other projects share this machine.
