# The Wave Fence

**How a bed of metal pins keeps a microwave on track.** A beginner-friendly, interactive chapter
on ridge gap waveguides and on one PhD thesis that set out to make them practical.

**Live page: https://ved-cmpt.github.io/rgw-explainer/**

[![The top of the page: the title “The Wave Fence”, its tagline, and the interactive view of a wave travelling along a metal ridge between rows of pins, with its controls beside it](docs/screenshot.png)](https://ved-cmpt.github.io/rgw-explainer/)

## What this is

Radar, satellites and phone networks all move microwave signals around inside their hardware,
and those signals must not leak away on the way. A **ridge gap waveguide** does this in an
unusual way: the wave rides in a thin slice of air above a metal ridge, and rows of metal pins
on both sides (a "bed of nails") act as a fence it cannot cross. The lid never has to touch the
rest, which makes the structure easier to build than a classic metal waveguide.

This page explains one PhD thesis on that technology:

> Shokry I. Shamseldin, *Analysis and Design of Microwave Devices Based on Ridge Gap Waveguide
> Technology*, PhD thesis, Concordia University, Montréal, 2016. Supervisor: Dr. Ahmed A. Kishk.

It reads like one continuous textbook chapter for someone with no electrical engineering
background, while staying accurate enough for a specialist. It starts from an everyday problem,
asks the "what if…?" questions a curious reader would ask, shows why the obvious fixes fail,
builds up the pin-fence idea, and then follows the thesis chapter by chapter. Each chapter tells
the same five-part story: the problem, what people had tried, what the thesis did, what it
achieved (with numbers), and what is still open. Optional "Go deeper" boxes hold the equations
and decibel levels.

## What you can explore

Most diagrams open with a **Predict, then play** question: make a guess, try the diagram, and a
one-line answer appears.

- **Trapped or leaking wave.** Slide the frequency and the air gap and watch the wave stay on the
  ridge or spread out through the pins.
- **Wavelength ruler.** See how the length of one wave shrinks as frequency rises.
- **Three ways to carry a microwave.** Open a hairline crack in a hollow metal waveguide and see
  why the ridge gap design does not care.
- **Pin-fence calculator.** Set the pin height and gap, get the rule-of-thumb stop band, and
  compare it with what the thesis's simulations found for its own pins.
- **Connector chart.** How much of the available band old and new connectors use.
- **Counting ripples.** Sweep a test frequency and build a dispersion curve one dot per peak,
  the idea behind the thesis's band-gap measurement.
- **Band-gap schematic.** Add the ridge and watch the usable band shrink.
- **Pin shapes.** Five shapes compared, alone and with the ridge.
- **Circulator roundabout.** Send a signal into any port, flip the magnet, remove it.
- **Fabric measurement.** Pick a sample and see how its permittivity falls out of two lines.
- **Beam-steering antenna.** Lower the frequency and the beam leans over.
- **Results chart.** Every working frequency range on one chart, measured or simulated, with
  a table view and page references.
- **Glossary and quiz.** Dotted-underlined words show a short definition on hover, tap or
  keyboard focus; seven questions at the end check your understanding.

## Page structure

| # | Section | What it covers |
|---|---------|----------------|
| – | The Wave Fence | Title, tagline and the animated wave on the ridge |
| 1 | The everyday problem | What a microwave signal is and why it needs a guide |
| 2 | Today's options | Microstrip and hollow waveguides, and the weak spot of each |
| 3 | Wondering | The "what if…?" questions, and two fixes that don't work |
| 4 | The idea | How a fence of pins can stop a wave; the band-gap calculator |
| 5 | The thesis | What was still missing, and a map of the chapters |
| | Chapter 2 | Getting signals in and out: connectors that use the whole band |
| | Chapter 3 | Knowing where the band really is: measuring it, the ridge, pin shapes |
| | Chapter 4 | Splitting and sharing: a power divider and a 3-dB hybrid coupler |
| | Chapter 5 | Making traffic one-way: the circulator |
| | Chapter 6 | Putting it to work: testing fabric and steering a beam |
| 6 | What it all adds up to | One chart of every working band, measured or simulated |
| 7 | A critical look | Strengths, limitations, next steps and discussion questions |
| | Glossary and quiz | Every technical term in plain words; seven questions |

Each section ends with a short **Sources in the thesis** list. Small raised numbers in the text
link to it.

## How it's built

- **Plain HTML, CSS and vanilla JavaScript.** No framework, no build step, no dependencies.
- **Three files:** `index.html` (content), `styles.css` (layout and look), `script.js`
  (every interactive diagram).
- **No external images.** Every diagram is drawn in code with SVG or canvas.
- **One typeface,** Source Sans 3 from Google Fonts, with system fallbacks so it still works
  offline. Light theme only: ink on warm paper, one accent colour for the signal.
- **Interactives fit the screen.** From 900 px wide, each diagram has its controls in a panel to
  its right, and the whole thing fits within about 85% of the window height. On narrower
  screens the diagram is smaller and the controls sit directly underneath, still on one screen.
  Checked at 1920×1080, 1366×768, 1280×720, 1024×768, 900×800, 768×1024, 390×844 and 360×740.
- **Reduced motion** is respected: animations stop and diagrams show their end state.
- **Keyboard accessible:** real labels on every control, visible focus, sliders and buttons
  usable without a mouse, definitions that open on focus and close with Escape.
- Hosted on GitHub Pages straight from the `main` branch.

## Run locally

```bash
git clone https://github.com/ved-cmpt/rgw-explainer.git
cd rgw-explainer
```

Then double-click `index.html`, or serve the folder if you prefer a local address:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Accuracy

- Every number on the page was checked against the thesis, and the page lists the thesis pages
  each section draws on.
- Results carry a small **measured** (tested on real hardware) or **simulated** (computer
  simulation only) marker, and the results chart uses solid bars for measured and pale bars for
  simulated.
- Visuals that use toy physics to build intuition are labelled "Simplified illustration",
  "Schematic" or "Illustrative angle". They are not simulations.
- Where the thesis leaves something unstated, the page says so instead of guessing. For example,
  it does not claim that two similar pin designs from different chapters are the same one.
- If you find a mistake, it is mine and not the thesis's. Issues and corrections are welcome.

## Credits and licence

**Thesis.** Shokry I. Shamseldin, *Analysis and Design of Microwave Devices Based on Ridge Gap
Waveguide Technology*, PhD thesis, Department of Electrical and Computer Engineering, Concordia
University, Montréal, Québec, Canada, 2016. Supervisor: Dr. Ahmed A. Kishk.
Official record: https://spectrum.library.concordia.ca/id/eprint/981921/

**Not affiliated.** This is an independent student explainer by
[ved-cmpt](https://github.com/ved-cmpt). It is not affiliated with or endorsed by the author or
Concordia University.

**Thesis content belongs to its author.** The ideas, results and numbers are the thesis's. The
explanations here are in my own words. Apart from two short cited quotes, no thesis text is
reproduced, and no thesis figures are used.
The thesis itself is not part of this repository.

**Licence.** The code in this repository is released under the [MIT License](LICENSE). That
licence covers the code only.
