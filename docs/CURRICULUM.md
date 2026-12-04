# CURRICULUM.md — what MechStudy teaches

MechStudy covers mechanical engineering theory through lessons, diagrams, worked problems,
practice, timed checkpoints and original mock exams. This specification uses stable internal
subject identifiers for content authoring. Learners see the subject names.

The source library includes Bird, Meriam, Çengel and the references below. Exam analysis
informs blueprint structure, difficulty and mark allocation. Author original questions,
scenarios, numbers and solutions.

---

## Part A — Subjects and sources

### A.1 Study format

A subject has ordered modules, each with lessons, practice and a timed checkpoint. Full
mocks typically allow 180 minutes to write after 10 minutes of reading, with a calculator
and formula sheet. Optional simulations teach measurement and data analysis with modelled data.

### A.2 Subject order

| Order | Internal ID | Subject | Prerequisite subjects (internal IDs) |
|---:|---|---|---|
| 1 | DE4102 | Engineering Mathematics 1 | None |
| 2 | DE4101 | Engineering Science | None |
| 3 | DE5305 | Statics and Dynamics | DE4101, DE4102 |
| 4 | DE5301 | Thermodynamics and Heat Transfer | DE4101, DE4102 |
| 5 | DE5306 | Engineering Materials | None |
| 6 | DE6301 | Fluid Mechanics | DE4101, DE4102, DE5305 |
| 7 | DE5302 | Strength of Materials | DE5305 |
| 8 | DE5304 | Electrical Principles | DE4101, DE4102 |
| 9 | DE6302 | Mechanics of Machines | DE5302 |
| 10 | DE6309 | Applied Thermodynamics | DE5301 |

### A.3 Bibliography (`content/_shared/books.json` ids)

Cite only these. Page numbers are **printed** page numbers. The offset notes help authors
find pages in Shannon's PDFs, but the app shows printed pages.

| id | Reference | Use | Offset note (PDF page → printed) |
|---|---|---|---|
| `moaveni-6e` | Moaveni, S. (2020). *Engineering Fundamentals: An Introduction to Engineering* (6th ed., SI). Cengage. | DE4101 support | printed = PDF − 29 |
| `bird-sme` | Bird, J. *Science and Mathematics for Engineering.* Routledge. | DE4101 primary practice text | printed = PDF − 15 |
| `bolton-es6` | Bolton, W. *Engineering Science* (6th ed.). Routledge. | DE4101 primary theory | contents give printed pages |
| `bird-may-es2` | Bird, J. O., & May, A. J. C. *Engineering Science 2 Checkbook.* Butterworth. | DE4101 drill | printed = PDF − 5 |
| `gu-units` | Gu, Y. (2025). *Engineering Dimensions, Units, and Conversions.* CRC Press. | Units | body starts PDF ~20 = printed 1 |
| `ivanoff-em` | Ivanoff, V. *Engineering Mechanics* (McGraw-Hill). | DE4101 reference | Not local; cite chapter only if certain |
| `cengel-thermo-9e` | Çengel, Y. A., & Boles, M. A. (2018). *Thermodynamics: An Engineering Approach* (9th ed.). | DE4101 humidity, DE5301, DE6309 | Ch 14 Gas–vapour mixtures and air-conditioning (§14-2 specific and relative humidity) |
| `meriam-statics-9e`, `meriam-dynamics-9e` | Meriam, Kraige & Bolton (2018), *Engineering Mechanics: Statics / Dynamics* (9th ed.). | DE5305; DE4101 stretch | — |
| `hibbeler-statics-12e` | Hibbeler, *Engineering Mechanics: Statics* (12th ed.) | DE5305 alt | — |
| `mott-asm` | Mott, *Applied Strength of Materials* | DE5302, DE4101 stretch | — |
| `hearn-mom1` | Hearn, *Mechanics of Materials 1* (3rd ed.) | DE5302 | — |
| `schaum-fluids-wp` | Potter & Wiggert, *Schaum's Outline of Fluid Mechanics* (2nd ed.) | DE6301, DE4101 hydrostatics stretch | — |
| `schaum-fluids-giles` | Giles et al., *Schaum's Outline of Fluid Mechanics and Hydraulics* (4th ed.) | DE6301 | — |
| `cengel-fluids-4e` | Çengel & Cimbala, *Fluid Mechanics* (4th ed., SI) | DE6301 primary (not local yet) | — |
| `bishop-electronics` | Bishop, *Electronics: A First Course* (3rd ed.) | DE5304 | — |
| `darbyshire` | Darbyshire & Gibson, *Mechanical Engineering* | DE5306 | printed = PDF − 19 |
| `hannah-hillier`, `hannah-stephens` | Hannah & Hillier, *Applied Mechanics*; Hannah & Stephens, *Mechanics of Machines* | DE6302 | — |
| `rajput-adv-thermo`, `singh-applied-thermo`, `schaum-thermo` | Advanced thermo texts | DE6309 | — |
| `nz-esr` | Electricity (Safety) Regulations 2010 (NZ) and AS/NZS 3000 Wiring Rules | DE4101 LO5, DE5304 | Cite by topic |

---

## Part B — Learning outcomes for the ten subjects

Skills (sub-outcomes, our wording) are given in full for the first subject in Part D.
Phase 2+ papers get skill breakdowns when they're scheduled (see the ROADMAP Phase 2 template
task).

**DE4102 Engineering Mathematics 1**
- LO1 Solve, manipulate and apply mathematical functions, including application of graphs where appropriate.
- LO2 Apply the rules and principles of trigonometry using both degree and radian measure.
- LO3 Demonstrate knowledge of differentiation and integration techniques and apply them to problems in an engineering context.
- LO4 Demonstrate a knowledge of complex numbers.
- LO5 Use spreadsheets to analyse data in an engineering context to perform calculations and present data in an appropriate format.

**DE4101 Engineering Science**
- LO1 Demonstrate an understanding of, and apply, the fundamentals of statics, dynamics and mechanic energy concepts.
- LO2 Evaluate direct stress and strain, and derive elastic properties from tensile test results.
- LO3 Demonstrate an understanding of the engineering properties of fluids and apply the fundamentals of hydrostatics.
- LO4 Demonstrate an understanding of electrical voltage, current and resistance and explain the difference between AC and DC.
- LO5 Demonstrate awareness of the New Zealand Electricity system and describe some of its safety features.
- LO6 Demonstrate an understanding of heat energy and transfer, temperature and humidity of air.

**DE5305 Statics and Dynamics**
- LO1 Analyse basic theory, principles and applications of forces and moments in mechanics and engineering.
- LO2 Calculate indirect stresses (bending and torsion) in mechanical components and select appropriate sections from standard tables.
- LO3 Analyse the forces, moments, torques, work and energy, including conservation of energy, resulting from linear acceleration, rotational acceleration and centripetal acceleration.
- LO4 Apply the basic principles of fluid analysis.

**DE5301 Thermodynamics and Heat Transfer**
- LO1 Demonstrate an understanding of thermodynamics principals for temperature, pressure, gas laws, thermal expansion, conservation of energy, change of phase, heating and thermal efficiency.
- LO2 Apply thermodynamics principals to practical applications for air compressors, refrigeration, heat exchanger, and solar collectors.
- LO3 Calculate rates of heat transfer through multiple layers and combined modes.
- LO4 Evaluate and compare the sources on energy in NZ.

**DE5306 Engineering Materials**
- LO1 Demonstrate an understanding of basic materials science chemistry.
- LO2 Describe and test properties of materials used in mechanical engineering.
- LO3 Describe and specify methods to change engineering material properties.
- LO4 Determine and apply selection criteria for engineering materials.
- LO5 Identify and explain likely causes of material failure.

**DE6301 Fluid Mechanics**
- LO1 Demonstrate an understanding of the basic principles of fluid mechanics.
- LO2 Describe and assess hydrostatic fluid applications.
- LO3 Describe and assess hydrodynamic fluid applications.
- LO4 Demonstrate an understanding of the requirements for fluid machinery.
- LO5 Produce fluid power systems (pneumatic and hydraulic) to meet operational requirements.

**DE5302 Strength of Materials**
- LO1 Demonstrate an understanding of complex states of stress and the effects of dynamic loadings on a mechanical system.
- LO2 Design jointing systems.
- LO3 Demonstrate an understanding of beam failure modes and calculate deflections and shear stresses.
- LO4 Calculate failure loads for concentrically loaded columns.

**DE5304 Electrical Principles**
- LO1 Demonstrate an understanding of the electrical principles commonly required by mechanical engineers relating to DC, AC, and Safety.
- LO2 Demonstrate an understanding of electrical and electronic components relating to Amplifiers, rectifiers, transducers, DC motors, AC motors.
- LO3 Demonstrate an understanding of electrical and electronic control systems.

**DE6302 Mechanics of Machines**
- LO1 Identify dynamic loads in rotational equipment and explain the need for balance and how it is achieved.
- LO2 Analyse mechanical systems to determine natural frequencies and the effects of resonance.
- LO3 Explain acoustic term and solve for noise level and noise attenuation in an engineering environment.
- LO4 Explain gear terminology. Solve velocity ratios and forces in gear systems.
- LO5 Analyse power transmission components for life, force and application.

**DE6309 Applied Thermodynamics**
- LO1 Demonstrate an understanding of the laws of thermodynamics.
- LO2 Analyse common Internal combustion engine cycles and explain their operation and their effects on the environment.
- LO3 Demonstrate an understanding of process heating/cooling systems.
- LO4 Explain nozzle terminology, calculate velocities and pressures.
- LO5 Outline HVAC system operation and equipment and determine heating, cooling and dehumidifying loads.
- LO6 Determine air/fuel ratios and exhaust analysis for common fuels and describe handling requirements.

---

## Part D — DE4101 Engineering Science (Phase 1)

### D.1 Exam analysis (Jun 2025, Oct 2025, Feb 2026)

**Format (identical across all three):** Question-and-answer booklet; 3 h + 10 min reading;
100 marks; **answer all 10 questions**; closed book; approved calculators (Casio fx-82/83/
100/115ES/570ES/991ES, Sharp EL-531, TI-30XB and so on); a 4-page *Data, Formulae and Tables*
sheet. Time budget: **1.8 min per mark**.

| Q | Section title | Marks | What is asked (patterns across the 3 papers, our summary) | LO |
|---:|---|---:|---|---|
| 1 | Definitions, Laws and Units | 10 | (a) 3 × fill-in-the-blank definitions/laws (1 each): Newton's 1st/3rd law, the newton, Ohm's law incl. constant temperature, specific/latent heat definitions, meter connection (voltmeter parallel, ammeter series), resultant range of two forces. (b) SI unit table: full name + symbol for 3 quantities (1 each), e.g. potential energy, electrical potential, momentum (kg·m/s), water head (m), heat flow rate (W), kinetic energy, resistance, absolute temperature. (c) 4 conversions (1 each): km/h ↔ m/s, hours → s, scientific and engineering notation, GPa ↔ N/mm², Pa → N/mm², t ↔ kg, mmHg → kPa, nW → W. | LO1, LO2, LO4, LO6 |
| 2 | Kinematics | 8 | Constant-acceleration (suvat) problems; vertical projectile (max height, time of flight); horizontal launch from a cliff (fall time, range in km); sketch a v–t graph from a description (2 marks) and find distance as the area (3 marks); read accelerations/decelerations off a given v–t graph. | LO1 |
| 3 | Dynamics | 7 | PE ↔ KE energy conservation (drop height, speed at a height; trolley on a track; energy losses → heat/sound); conservation of momentum: rear-end collision with the direction of the result, head-on perfectly inelastic, cannon recoil, pile driver (speed before impact, momentum, what is and isn't conserved). | LO1 |
| 4 | Concurrent and Non-Concurrent Forces | 15 | (a) ~6–8 marks: resolve 3 concurrent forces into x/y components, resultant magnitude and direction, equilibrant/reaction; or a rope over a frictionless pulley with hanging weights: FBD + triangle of forces, angle and tension (sine/cosine rule or components); pulley tensions then the unknown weight. (b) ~7–9 marks: simply supported beam with self-weight, point loads and UDLs (incl. stacked UDLs): show equivalent point loads at their centres, the total downward force, and both reactions by moments. | LO1 |
| 5 | Centroids and Centres of Gravity | 10 | Composite area centroid: disc with two holes (symmetry → x̄; y̆ by area moments, 8 marks); square minus right-angled triangle (uses the triangle centroid ⅓ rule); symmetric I-section ȳ. Then the centre of gravity of a uniform plate or beam of given thickness or length (1 mark). | LO1 |
| 6 | Stress and Strain | 10 | σ = F/A on round bars/wires; ε = ΔL/L; E = σ/ε; ΔL = FL/(AE); minimum area from allowable stress; elastic recovery meaning; tensile-test curve: label elastic and plastic regions, (upper) yield point, UTS, failure; necking ⇒ ductile; sketch the mild-steel curve with yield-point phenomenon; describe a compression test with a sketch. | LO2 |
| 7 | Fluids and Hydrostatics | 10 | Density, relative density (SG), specific weight from mass and volume; mercury barometer: column height ↔ kPa, low pressure ⇒ unsettled/rainy weather and why; water barometer height (~10.3 m) ⇒ suction-lift limit; U-tube manometer with a gas bulb (gauge and absolute, 4 s.f.); dam wall: where pressure is greatest and p = ρgh at the base. | LO3 |
| 8 | Electricity | 15 | Series–parallel DC circuits with ammeters/voltmeters and lamps: circuit resistance, combination resistance, current split by ratio, unknown resistors, lamp power; AC vs DC: RMS vs peak (12 V RMS ⇒ ~17 V peak), period of 50 Hz, labelling a sine wave (axes, peak, period), why AC meters are needed, whether DC answers change with AC for resistive loads; electricity cost per year (kW × h × price). | LO4 |
| 9/10 | Heat Transfer (8) and The NZ Electricity Distribution System (7) | 8 + 7 | **Heat:** three modes with descriptions; sensible + latent heat chains (steam → water → ice); mixing to equilibrium with ice melting (expressions in T, solve to 0.1 °C); conduction through window glass Q̇ = kAΔT/x (kW), with practical critique (single glazing, suggest double glazing/insulation); specific vs latent heat. **NZ system:** RCD operation (detects live–neutral imbalance, disconnects fast); MEN (multiple earthed neutral): the purpose of bonding neutral to earth at many points, and what risk it avoids; why transmission uses high voltage (lower current ⇒ lower I²R loss); why AC is economic (transformers); not all lines are AC (the HVDC Inter-Island link); earths (stake, water pipes, metal structures); live-work risks near earth; DIY shock scenario (switch wired in the neutral, so the light was still live; failure to isolate at the switchboard and test before touching). | LO6, LO5 |

The order of Q9/Q10 varies (Feb 2026: NZ system then Heat; 2025: Heat then NZ system). The
mark split is 7/8 or 8/7. Blueprint variants A and B mirror this.

**LO weighting in the real exams (approx.):** LO1 ≈ 40–45 marks (Q2–Q5 + parts of Q1),
LO2 10–12, LO3 10–11, LO4 15–17, LO5 7, LO6 8–10. **Humidity (part of LO6) has not appeared
in these three exams, but it is an official outcome, so the app teaches and tests it**
(practice + checkpoint), and it carries a small weight in mock variant C.

**Data sheet (the app writes its own equivalent; values are facts):** g = 9.81 m/s²;
p_atm = 101.3 kPa; 1 t = 1000 kg; sine and cosine rules; v = u + at; s = ut + ½at²;
v² = u² + 2as; s = (u + v)t/2; V = IR; series and parallel resistance; P = IV; ρ = RA/l; F = ma;
p = mv; P = W/t; W = Fs; P = Fv; m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂; p = ρgh; p = F/A; E_p = mgh;
E_k = ½mv²; Q = mcΔT; Q = mL; Q̇ = kAΔT/x; working stress = ultimate stress / factor of safety;
ΔL = FL/(AE); μ = F_f/N; E = σ/ε; ε = Δl/l; σ = F/A; centroid of a right-angled triangle at
⅓ of the base and ⅓ of the height from the right angle. Tables: specific heat capacities
(J/(kg·K)): liquid water 4181, ice 2110, steam 2010, aluminium 897, copper 385, diamond 509,
iron 450, magnesium 1020, asphalt 920, brick 840, concrete 880, Pyrex glass 780, granite 790,
gypsum 1090, marble 880, sand 835, soil 800. Latent heats (kJ/kg) with melting and boiling
points: ethyl alcohol 108 / −114 °C, 855 / 78.3 °C; ammonia 339 / −75 °C, 1369 / −33.34 °C;
water 334 / 0 °C, 2257 / 100 °C; nitrogen 25.7 / −210 °C, 200 / −196 °C. Thermal
conductivity k (W/(m·K)): copper 385, aluminium 220, cast iron 52, plain carbon steel 48,
stainless steel 22, concrete 1.1, face brick 1.33, common brick 0.70, glass 0.79, firebrick
0.72, water 0.65, plasterboard 0.4, timber (oregon) 0.11, corkboard 0.045, glass wool 0.037,
air 0.025.

**Errata and traps the app must handle:**
- The data sheet gives −75 °C as the ammonia melting point. The shared property table uses
  the sheet value. The normal melting point is approximately −77.7 °C (NBSIR 77-1409, §2, Eq. 13).
- One past paper defines 1 kWh as 600 000 J. That is wrong: **1 kWh = 3.6 MJ**. Teach the
  correct value. Add a "spot the error" item.
- One past paper refers to E for concrete as "in the Formulae Book", but the data sheet has
  no E table. App questions must always state E or provide a typical value
  (`content/_shared/constants.json`: steel 200–210 GPa, aluminium ~70 GPa, copper ~120 GPa,
  high-strength concrete ~30–40 GPa, each cited).
- Temperature change: K and °C intervals are equal. Absolute temperature is in K.
- "Weight" is in kN (a force). Mass is in t or kg. Questions mix them deliberately.

### D.2 Skills (`DE4101.LOx.sNN`)

| LO | Skills |
|---|---|
| LO1 Statics, dynamics, energy | s01 SI base/derived units, prefixes, scientific and engineering notation, conversions · s02 state Newton's laws and key definitions · s03 resolve forces into components; resultant and equilibrant of concurrent forces · s04 triangle/polygon of forces; Lami/sine/cosine rule; FBDs of particles; pulleys and ropes · s05 moments and the principle of moments; couples · s06 simply supported beams: point loads, UDLs, self-weight, reactions · s07 centroids of composite areas (incl. holes and triangles) and centres of gravity · s08 linear motion with constant acceleration (suvat) and v–t graphs (gradient, area) · s09 projectiles (vertical; horizontal launch) · s10 Newton's 2nd law F = ma, weight, friction μ = F_f/N · s11 momentum and impulse; conservation in collisions (elastic/inelastic, recoil) · s12 work, energy (PE, KE), conservation and losses; power P = W/t = Fv; efficiency |
| LO2 Stress and strain | s01 direct stress (tensile/compressive), units · s02 direct strain · s03 Hooke's law, Young's modulus, ΔL = FL/(AE) · s04 design: minimum area from allowable stress; factor of safety and working stress · s05 tensile test procedure and specimen; load–extension → stress–strain conversion · s06 interpret curves: limit of proportionality, elastic limit, (upper/lower) yield, 0.2% proof stress, UTS, fracture, necking; ductile vs brittle · s07 derive E, yield, UTS, % elongation, % reduction of area from test data · s08 compression test and behaviour of brittle materials |
| LO3 Fluids | s01 density, relative density, specific weight, specific volume · s02 viscosity and other fluid properties (qualitative), compressibility · s03 pressure p = F/A; hydrostatic p = ρgh; gauge vs absolute · s04 barometers (mercury and water), mmHg ↔ kPa, weather interpretation, suction-lift limit · s05 manometers (U-tube, with gas bulbs, differential) · s06 pressure on walls and dams (distribution; maximum at base; resultant force on a vertical rectangular wall and its line of action as stretch) · s07 Pascal's principle and the hydraulic press · s08 buoyancy and Archimedes' principle (intro) |
| LO4 Electricity | s01 charge, current, voltage (p.d.), resistance, units · s02 Ohm's law and its conditions · s03 series, parallel and series–parallel networks; current and voltage division · s04 meter placement and readings (ammeter series, voltmeter parallel, ideal meters) · s05 power and energy P = IV = I²R = V²/R; kWh and cost · s06 resistivity ρ = RA/l; temperature effects · s07 AC vs DC: waveform, frequency, period, peak, peak-to-peak, RMS (V_rms = V_peak/√2 for sine); AC/DC meters; resistive loads behave the same with RMS values · s08 batteries/internal resistance (intro) |
| LO5 NZ electricity system & safety | s01 generation mix and the grid structure (generation → step-up → HV transmission → substations → distribution → consumer), operators at awareness level (Transpower, distribution companies) · s02 why high voltage for transmission (P = VI, losses I²R) and transformers ⇒ AC · s03 HVDC Inter-Island link (why DC there) · s04 230 V 50 Hz single-phase / 400 V three-phase supply · s05 earthing and the MEN system: purpose and how it works · s06 protective devices: fuses, MCBs, RCDs (how each works, what each protects against) · s07 electric shock physiology basics; safe isolation (isolate, lock out, tag, test before touch); wiring faults (e.g. switch in the neutral) · s08 legal framework awareness (Electricity (Safety) Regulations, AS/NZS 3000, registered electrical workers) |
| LO6 Heat, temperature, humidity | s01 temperature scales, K ↔ °C · s02 heat as energy; specific heat capacity Q = mcΔT · s03 latent heat Q = mL; heating/cooling curves; multi-stage chains · s04 method of mixtures and thermal equilibrium (incl. melting ice) · s05 modes of heat transfer: conduction, convection, radiation (descriptions, examples) · s06 conduction Q̇ = kAΔT/x; insulation and glazing; heater sizing · s07 thermal expansion (linear) (intro, from Bird Ch 31) · s08 humidity of air: absolute and relative humidity, saturation, dew point, wet- and dry-bulb (psychrometer) reading at an introductory level, comfort and condensation |

### D.3 Modules, lessons, templates

Each template listed is a declarative template unless marked *(TS)*. "Exam" tags map to D.1
sections. All lessons cite `bird-sme` and/or `bolton-es6` plus one other where it helps.
Printed-page ranges for Bird are known from its contents (Bird printed = PDF − 15); lessons
should cite chapter + page range as below.

**M1 Units, notation, definitions and laws** (LO1 s01–s02, plus definitional parts of LO2,
LO4 and LO6; 5 h) — exam Q1
| Lesson | Templates | Cite |
|---|---|---|
| l01 SI base and derived units | `si-unit-name-symbol` (match: quantity ↔ unit name ↔ symbol; pool ≥ 40 quantities incl. momentum, head, heat-flow rate, resistance, absolute temperature, potential, energy forms) | bird-sme Ch 15 (pp. 169–174); gu-units; moaveni-6e Ch 6 |
| l02 Prefixes, scientific and engineering notation | `notation-convert` (notation type), `prefix-convert` | bird-sme Ch 3 (pp. 24–41) |
| l03 Unit conversions that catch people | `convert-speed` (km/h ↔ m/s), `convert-time` (h,min → s), `convert-stress` (GPa/MPa/Pa ↔ N/mm²), `convert-mass` (t ↔ kg), `convert-pressure` (mmHg/kPa/bar), `convert-power` | gu-units |
| l04 Laws and definitions you must state precisely | `definition-blank` (blank pool: Newton 1/2/3, the newton, the joule, the watt, Ohm's law, specific heat, latent heat, Hooke's law, the pascal, the meter placement rule), `two-force-resultant-range` (numeric min/max) | bolton-es6 Ch 1, 6 |
Checkpoint: 10 items in Q1 format, 18 min.

**M2 Kinematics** (LO1 s08–s09; 6 h) — exam Q2
| Lesson | Templates | Cite |
|---|---|---|
| l01 Displacement, velocity, acceleration | `suvat-pick-equation` (choice), `suvat-solve` (multi-step; independent check via a different suvat route) | bird-sme Ch 17–18 (pp. 181–194) |
| l02 v–t graphs | `vt-sketch` (grid-sketch from description) *(TS)*, `vt-area-distance` (numeric; check = trapezoid sum vs analytic), `vt-read-accel` | bird-sme Ch 18; bolton-es6 Ch 4 |
| l03 Vertical motion under gravity | `vertical-projectile` (max height, time up/down, total flight) | bolton-es6 Ch 4 |
| l04 Horizontal launch | `horizontal-launch` (fall time, range in m/km; check via the trajectory equation) | meriam-dynamics-9e (projectile motion, stretch) |
| l05 Braking and stopping distances | `stopping-distance` (reaction + braking) | bird-sme Ch 18 |
Checkpoint: 6 items, 15 min.

**M3 Dynamics, momentum and energy** (LO1 s10–s12; 6 h) — exam Q3
| Lesson | Templates | Cite |
|---|---|---|
| l01 Newton's second law, weight and friction | `f-ma`, `friction-incline-intro` | bird-sme Ch 19 (pp. 195–202), Ch 24 (pp. 253–257) |
| l02 Momentum and impulse | `impulse-force-time` | bird-sme Ch 27 (pp. 282–289) |
| l03 Collisions | `collision-rear-end` (find velocity and **direction**), `collision-head-on-coalesce`, `recoil` (cannon/gun), `pile-driver` (multi-step: v before impact, momentum, common velocity, resistance force from penetration; check by work–energy) | bird-sme Ch 27 |
| l04 Work, PE and KE | `drop-energy` (PE at heights, KE and v; check v = √(2gh)), `track-energy` (trolley, no losses vs with losses) | bird-sme Ch 21 (pp. 218–233) |
| l05 Power and efficiency | `power-fv`, `lift-efficiency` | bird-sme Ch 21 |
| l06 What is conserved? | `conserved-choice` (momentum vs KE in inelastic collisions; energy to heat/sound) | bolton-es6 Ch 7 |
Checkpoint: 6 items, 15 min.

**M4 Forces, moments and beams** (LO1 s03–s06; 10 h) — exam Q4 (15 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Vectors and components | `resolve-force` | bird-sme Ch 20 (pp. 203–217) |
| l02 Resultant and equilibrant of concurrent forces | `three-force-resultant` (components → magnitude → direction with quadrant; check by sequential cosine-rule vector addition), `equilibrant` | bird-sme Ch 20; bolton-es6 Ch 2 |
| l03 Free-body diagrams and the triangle of forces | `fbd-build` (drag forces onto a particle; hotspot) *(TS)*, `rope-pulley-angle` (rope over a frictionless pulley with two weights, one horizontal segment: θ and tension; check by components vs sine rule), `lami-three-force` | bolton-es6 Ch 6 (FBDs, p. 59); mott-asm (cable FBDs) |
| l04 Pulley systems | `pulley-tensions-weight` (tension equal either side of an ideal pulley; resolve at a knot) | bird-sme Ch 25 (simple machines, pp. 258–268) |
| l05 Moments and the principle of moments | `moment-calc`, `lever-balance` | bird-sme Ch 22 (pp. 234–242), Ch 28 (pp. 290–299) |
| l06 Simply supported beams | `beam-reactions` (point loads + UDLs + self-weight; stacked UDLs; overhang at stretch level; equivalent point loads at centroids; check: moments about the other support vs ΣF_y), `udl-equivalent` (magnitude and position) | bird-sme Ch 22; bolton-es6 Ch 21 (stretch: SFD/BMD pp. 254–255) |
Checkpoint: 6 items incl. 1 full 15-mark Q4-style item, 30 min.

**M5 Centroids and centres of gravity** (LO1 s07; 5 h) — exam Q5
| Lesson | Templates | Cite |
|---|---|---|
| l01 Centroid, centre of mass and centre of gravity | `centroid-concept` (choice) | bolton-es6 Ch 2 |
| l02 Standard shapes | `centroid-standard` (rectangle, circle, right triangle ⅓ rule, semicircle 4r/3π as stretch) | bird-sme Ch 12 (areas, pp. 123–135) |
| l03 Composite areas and holes | `composite-centroid` *(TS)* (random compositions of rectangles, circles and right triangles with removals; symmetry detection gives the trivial coordinate; check via polygon shoelace integration on a fine polygonisation), `i-section-centroid`, `tee-section-centroid` | bolton-es6 Ch 2; meriam-statics-9e (composite bodies, stretch) |
| l04 From area centroid to centre of gravity | `cg-uniform-plate` (thickness → mid-plane), `cg-uniform-beam` (mid-length, at the section centroid) | bolton-es6 Ch 2 |
Checkpoint: 4 items incl. 1 full 10-mark Q5-style item, 20 min.

**M6 Stress, strain and the tensile test** (LO2; 7 h) — exam Q6
| Lesson | Templates | Cite |
|---|---|---|
| l01 Direct stress | `direct-stress` (round/rect/hollow sections; misconception: d vs r) | bird-sme Ch 26 (pp. 270–281) |
| l02 Strain and Young's modulus | `tie-bar-extension` (see ARCHITECTURE §3.3), `wire-test-E` (load, d, L, new length → σ in GPa, ε, E), `strain-quick` | bird-sme Ch 26; bolton-es6 Ch 3 |
| l03 Designing for allowable stress | `min-area-pillar` (min area, then shortening; check by FL/AE), `factor-of-safety` | bolton-es6 Ch 22 |
| l04 The tensile test | **Virtual tensile test lab** *(TS)*: the user picks a material; the simulation produces a load–extension dataset with noise; the user converts it to stress–strain, finds E (linear fit), yield or 0.2% proof, UTS, % elongation; marked with tolerance. `tensile-curve-label` (hotspot: elastic region, plastic region, upper yield, UTS, fracture, necking zone) | bird-sme Ch 26; mott-asm (stress–strain diagrams) |
| l05 Ductile vs brittle; compression tests | `ductile-brittle` (choice/self-marked: necking ⇒ ductile; cup-and-cone), `compression-test-explain` (self-marked with key points + diagram) | bolton-es6 Ch 3 |
Checkpoint: 5 items incl. 1 full 10-mark item, 20 min. Lab companion: tensile test pre-lab.

**M7 Fluids and hydrostatics** (LO3; 7 h) — exam Q7
| Lesson | Templates | Cite |
|---|---|---|
| l01 Fluid properties | `density-sg-specific-weight` (mass and volume in mixed units → ρ, SG, γ), `fluid-property-choice` (viscosity, compressibility) | bird-sme Ch 15 (density, pp. 169–174); schaum-fluids-wp Ch 1 |
| l02 Pressure and depth | `hydrostatic-pressure` (gauge/absolute), `dam-max-pressure` (where and how much; stretch: resultant force on a 1 m strip = ρgh²/2 at h/3) | bird-sme Ch 29 (pp. 300–313); schaum-fluids-wp Ch 2 §2.2 (printed pp. 25–28) |
| l03 Barometers | `mercury-barometer` (mm ↔ kPa; check via the mmHg unit), `water-barometer-height` (≈ 10.3 m ⇒ suction-lift limit), `weather-from-pressure` (self-marked: falling/low pressure ⇒ rising air ⇒ cloud/rain) | bird-sme Ch 29 |
| l04 Manometers | `manometer-gas-bulb` *(diagram)* (gauge then absolute to 4 s.f.), `u-tube-two-fluid` (stretch), `bulb-thermometer-apparatus` (pressure in a bulb under a water column; factors: temperature and atmospheric pressure) | bird-sme Ch 29; schaum-fluids-wp Ch 2 |
| l05 Pascal and the hydraulic press | `hydraulic-press` | bird-sme Ch 29 |
| l06 Buoyancy (intro) | `buoyancy-basic` | bird-sme Ch 29 |
Checkpoint: 5 items incl. 1 full 10-mark item, 20 min. Lab companion: hydrostatics pre-lab.

**M8 Electricity: DC and AC** (LO4; 8 h) — exam Q8 (15 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Charge, current, voltage, resistance | `ohm-basic`, `charge-current-time` | bird-sme Ch 34 (pp. 363–374) |
| l02 Resistivity | `resistivity` (ρ = RA/l with unit traps: mm² → m²) | bird-sme Ch 35 (pp. 375–383) |
| l03 Series and parallel networks | `series-parallel-network` *(TS)* (random 3–5-resistor/lamp networks with meters; tasks: total R, combination R, branch currents by ratio, unknown R from meter readings, lamp power; check: netlist **nodal analysis** with a linear solve vs series–parallel reduction) | bird-sme Ch 37 (pp. 403–415) |
| l04 Meters in circuits | `meter-placement` (hotspot), `meter-readings` | bird-sme Ch 43 (pp. 478–493) |
| l05 Power, energy and cost | `power-forms`, `energy-cost` (kW × h × c/kWh per day/year; 365.25 days option; **1 kWh = 3.6 MJ**), `spot-the-error-kwh` | bird-sme Ch 34 |
| l06 Alternating current | `ac-waveform-label` (hotspot/blank on a generated sine: axes, peak, period for 50 Hz = 20 ms), `rms-peak` (V_peak = √2 V_rms), `ac-vs-dc-explain` (self-marked: resistive loads give the same values with RMS AC meters; DC meters read ~0 on AC) | bird-sme Ch 41 (pp. 450–460) |
Checkpoint: 6 items incl. 1 full 15-mark item, 30 min. Lab companion: Ohm's law and network pre-lab.

**M9 The NZ electricity system and electrical safety** (LO5; 4 h) — exam Q9/10 (7 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 From power station to plug | `grid-order` (order the stages), `nz-generation-mix` (choice; awareness, data dated and sourced) | bird-sme Ch 36, 44 (pp. 384–402, 494–510) |
| l02 Why high voltage and AC? | `transmission-loss` (numeric: same power at two voltages ⇒ I²R loss ratio; check: P_loss = (P/V)²R vs I from P = VI), `why-ac-explain` (self-marked: transformers), `hvdc-link` (choice/self-marked: Benmore–Haywards Inter-Island HVDC) | bird-sme Ch 40 (induction/transformers, pp. 438–449) |
| l03 Earthing and the MEN system | `men-explain` (self-marked key points: neutral bonded to earth at the main switchboard and at many points in the network; keeps the neutral near earth potential; gives a low-impedance fault path so the protection operates; avoids exposed metalwork becoming live), `earth-examples` | nz-esr (AS/NZS 3000 earthing) |
| l04 Fuses, MCBs and RCDs | `protective-device-match` (device ↔ what it detects ↔ what it protects), `rcd-explain` | nz-esr |
| l05 Safe isolation and common faults | `diy-shock-scenario` (choice/self-marked: switched neutral ⇒ live conductor; isolate at the switchboard, lock out, test before touch), `live-work-risk` | nz-esr |
Checkpoint: 6 items, 13 min.

**M10 Heat, temperature and humidity** (LO6; 7 h) — exam Q9/10 (8 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Temperature and heat | `temp-convert`, `heat-vs-temperature` (choice) | bird-sme Ch 30, 33 (pp. 314–327, 349–360) |
| l02 Specific heat capacity | `q-mc-dt` (uses data-sheet c values) | bird-sme Ch 30 |
| l03 Latent heat and heating curves | `phase-chain` *(diagram HeatingCurve)* (e.g. steam at 100 °C → ice at 0 °C, or ice at −T → steam; per-stage marks; check: stage sum vs enthalpy-difference function), `specific-vs-latent` (self-marked) | bird-sme Ch 30 |
| l04 Method of mixtures | `ice-in-water-equilibrium` (warm ice → melt → mix; expressions in T; solve to 0.1 °C; handle the case where not all ice melts as a stretch flag; check: bisection on the energy balance vs closed form) | bird-sme Ch 30 |
| l05 Conduction, convection, radiation | `modes-describe` (self-marked + choice), `conduction-window` (Q̇ = kAΔT/x in kW for N panes; check by thermal resistance R = x/(kA)), `heater-critique` (self-marked: single glazing gives an unrealistically high load, surface/air films ignored, prefer double glazing/insulation) | bird-sme Ch 30; moaveni-6e Ch 11 §11.2 (printed 379–) |
| l06 Thermal expansion (intro) | `linear-expansion` | bird-sme Ch 31 (pp. 328–336) |
| l07 Humidity of air | `relative-humidity` (RH = p_v/p_sat; p_sat from an app table at the given temperature; dew point by table lookup; independent check by inverse lookup/interpolation), `wet-dry-bulb-read` (simplified psychrometric table), `condensation-explain` (self-marked) | cengel-thermo-9e Ch 14 §14-2; moaveni-6e Ch 11 §11.3 |
Checkpoint: 6 items incl. 1 full 8-mark heat item, 18 min. Lab companion: specific heat and latent heat pre-lab.

### D.4 Mock exam blueprint (`content/DE4101/exams/blueprint.json`)

| Section | Marks | Parts → template pools |
|---|---:|---|
| Q1 Definitions, Laws and Units | 10 | 3 × `definition-blank` (1 each) · 3 × `si-unit-name-symbol` (1 each) · 4 × {`notation-convert`, `convert-*`} (1 each) |
| Q2 Kinematics | 8 | {`suvat-solve`, `vertical-projectile`, `horizontal-launch`} (3) · {`vt-sketch` + `vt-area-distance`, `vt-read-accel`} (5) |
| Q3 Dynamics | 7 | {`drop-energy`, `track-energy`} (3–4) · {`collision-*`, `recoil`, `pile-driver`} (3–4) |
| Q4 Concurrent and Non-Concurrent Forces | 15 | {`three-force-resultant`, `rope-pulley-angle`, `pulley-tensions-weight`} (6–8) · `beam-reactions` (7–9) |
| Q5 Centroids and CG | 10 | {`composite-centroid`, `i-section-centroid`} (9) · `cg-uniform-*` (1) |
| Q6 Stress and Strain | 10 | {`tie-bar-extension`, `wire-test-E`, `min-area-pillar`} (5–6) · {`tensile-curve-label`, `ductile-brittle`, `compression-test-explain`} (4–5) |
| Q7 Fluids and Hydrostatics | 10 | {`density-sg-specific-weight`, `mercury-barometer`, `water-barometer-height`} (5) · {`manometer-gas-bulb`, `dam-max-pressure`, `bulb-thermometer-apparatus`} (5) |
| Q8 Electricity | 15 | `series-parallel-network` (9–10) · {`rms-peak`, `ac-waveform-label`, `ac-vs-dc-explain`} (3–5) · `energy-cost` (0–2) |
| Q9/Q10 Heat Transfer | 8 | {`phase-chain`, `ice-in-water-equilibrium`, `conduction-window`} (5–8) · {`modes-describe`, `specific-vs-latent`} (0–3) |
| Q9/Q10 NZ Electricity System | 7 | 3–4 × {`men-explain`, `rcd-explain`, `transmission-loss`, `why-ac-explain`, `hvdc-link`, `diy-shock-scenario`, `earth-examples`, `live-work-risk`} |

Variants: **A** (NZ system before Heat, 7 then 8, like Feb 2026), **B** (Heat 8 then NZ
system 7, like 2025), **C** (B with 2 marks of humidity inside the Heat section). Fixed mocks
`mock-a`, `mock-b`, `mock-c` (pinned seeds, reviewed by the engineering-accuracy reviewer)
plus unlimited generated mocks. Mock timing: 10 min reading (inputs locked, calculator and
formula sheet available), then 180 min. Results are reported per section and per LO with
time spent per question vs the 1.8 min/mark budget.

### D.5 Simulations and data analysis

Use extended multi-step problems with full worked solutions. In the lab companion, use
the virtual tensile test and formative hydrostatics, circuit and heating simulations to
teach interpretation of measurements and uncertainty.

### D.6 DE4101 completion rule

All six LOs mastered + mock exams `mock-a` and `mock-b` (or two generated mocks) ≥ 65% with
no section < 40% + lab companion pre-labs completed.

---

## Part E — Future subject mock blueprints

| Paper | Past exams | Structure (summary) | Notes for authors |
|---|---|---|---|
| DE4102 | Jun 2025, Oct 2025, Feb 2026 | 6 questions, 100 marks: Section A Basic numeracy and algebra 4 × 15; Section B Calculus techniques 1 × 20; Section C Trigonometry and complex numbers 1 × 20 | Shannon's own practice bank (31 PDFs) exists in Drive; revision paper |
| DE5305 | Jun 2025, Oct 2025A | All questions, 7–8 questions, 100 marks, uneven (e.g. 10/6/20/10/20/10/14/10). Topics: resultant of a force system; equilibrium/aircraft loads; simply supported beam with section → bending stress; friction on an incline with stacked blocks; trusses (method of joints/sections); energy on inclines; relative velocity (boat across a river); section-properties table supplied | Meriam style; statics + dynamics + bending/torsion |
| DE5301 | 2023, May 2024 (MG5030), Jun 2025 | 2023/2024: Section 1 compulsory (70 marks, 12 Qs) + any 2 of 3 × 15. 2025: all questions, 14 Qs in sections (40/28/20/12) | Çengel 9e; gas laws, phase change, compressors, refrigeration, heat exchangers, multi-layer conduction, NZ energy sources |
| DE5302 | 2023, May 2024 (MG5029), Jun 2025 | **70 marks: answer any 7 of 8 × 10.** Fixed topics: Complex stress; Impact; Joints; Bending shear; Beam deflection; Column; Fatigue; Stress calculation. Section-property tables (RHS etc.) supplied | Very regular. Blueprint pools per topic |
| DE5304 | Sept 2024, Oct 2025A | 6 sections, 100 marks: Electrical basics (19), Electronics basics (15–18), DC and AC circuit analysis (24), Measuring and testing (10–12), Transducers and control (13–15), DC/AC machines (14–17) | Bishop is light on machines/control: flag the gap |
| DE5306 | Jun 2025, Oct 2025A | Section A 10 × 1-mark MCQs; Section B 7 questions totalling 90 marks | Darbyshire only; needs a materials-science source |
| DE6301 | 2023, Sept 2024, Oct 2025 | 5 × 20 marks, all compulsory: buoyancy/stability; pumps and similarity laws; hydraulic/pneumatic circuits (accumulators etc.); hydrostatic gates; pipe flow with losses (fittings, valves) and momentum force on reducers; section-properties table | Schaum + Çengel style |
| DE6302 | Sept 2024, Oct 2025A | Section A compulsory short questions (20) + any 5 of 6 × 10 in Section B. Total 70 (2025) / scaled to 100 (2024). Belt drives (V-belts), balancing, vibration, noise, gears | Hannah & Stephens |
| DE6309 | Sept 2024, Oct 2025A | All questions, 8 questions, 100 marks: Fuels and combustion; Air compressors (multi-stage); Ideal cycles (Otto/Diesel); Gas turbine; Steam (Rankine with reheat/regeneration); Refrigeration; HVAC (psychrometric mixing); nozzles | Çengel 9e + Rajput; steam tables and psychrometric chart needed (licence-clean data) |

Known source gaps: Çengel’s *Fluid Mechanics* is available in Drive, the Ivanoff
reference is unavailable locally, and DE5306 needs a materials-science book. Phase 2+ planning tasks must list sources before authoring.
