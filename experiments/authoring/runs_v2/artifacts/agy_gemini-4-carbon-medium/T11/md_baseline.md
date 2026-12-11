# Technical Specification — T11: Budgeted 3-Day Itinerary (St. Louis to Las Vegas)

- **Task ID:** `T11` (`travelplanner:val_14`)
- **Origin / Destination:** St. Louis, MO (`STL`) ↔ Las Vegas, NV (`LAS`)
- **Travel Dates:** March 29 – March 31, 2022 (3 days, 2 nights, solo traveler)
- **Hard Spending Ceiling:** \$1,300 USD

## 1. Specification Objective

This specification defines a single, fully committed 3-day solo itinerary from St. Louis to Las Vegas within a strict \$1,300 budget ceiling. The configuration prioritizes fast air transit to preserve on-site daylight hours, walkable central Strip lodging, reliable door-to-door ground mobility for desert access, balanced sit-down dining, two high-value excursions, and a compliant sightseeing sequence.

## 2. Committed Itinerary Selections

### 2.1 Core Mutually Exclusive Selections

- **Round-Trip Transport (`STL` ↔ `LAS`):** **Budget Non-Stop Flight (Spirit/Frontier)** — \$220 USD, 7 hours total round-trip transit, Comfort Score `2`. Preserves full daytime availability across the 3-day window via 3.5-hour direct flights each way.
- **Accommodation (2 Nights Total):** **Mid-Strip Resort** — \$360 USD (resort fees included), Comfort Score `4`, Central Strip location. Provides direct pedestrian access to central landmarks, dining, and evening entertainment.
- **Dining Plan (3 Days Total):** **Mid-Range Strip Bistros** — \$255 USD (~\$85/day), Comfort Score `4`. Covers sit-down lunches and neighborhood dinners throughout the trip.
- **Local Ground Transit (3 Days Total):** **Rideshare Allowance (Uber/Lyft)** — \$95 USD, Comfort Score `4`. Covers airport transfers, Downtown trips, Strip hops, and west-side canyon drop-off.

### 2.2 Optional Activities & Excursions (Explicit Toggles)

- **Evening Cirque / Headliner Show:** **Enabled** — \$145 USD, Comfort/Enjoyment Score `4`. Reserved main-floor seating for a premier Strip evening production.
- **Red Rock Canyon Half-Day Excursion:** **Enabled** — \$85 USD, Comfort/Enjoyment Score `3`. Timed scenic-loop entry and guided morning overlook hike west of Las Vegas.
- **Neon Museum & Arts District Tour:** **Disabled** — \$0 USD, Comfort/Enjoyment Score `0`. Omitted to maintain budget headroom and a \$100 cash reserve.

### 2.3 Numeric Sizing Parameter

- **Discretionary Reserve:** **\$100 USD** (valid step within the `50` to `250` USD range, step `50`; `+1` USD cost per dollar, Comfort Score `0`). Allocated for gratuities, snacks, and minor incidentals.

## 3. Sightseeing Block Sequence (1 to 4)

The four primary sightseeing blocks are scheduled in the following strict chronological order (`1` = earliest, `4` = latest):

1. **Block 1 — Strip Landmark Walk & Bellagio Fountains:** Central Strip arrival orientation, conservatory visit, and fountain viewing adjacent to the Mid-Strip Resort.
2. **Block 2 — Hoover Dam / Desert Overlook:** Daylight regional desert overlook excursion outside the Strip corridor.
3. **Block 3 — Fremont Street & Downtown:** Afternoon and early-evening exploration of the Old Vegas canopy, Container Park, and Arts District via rideshare.
4. **Block 4 — Evening Entertainment & Dining:** Signature Strip bistro dinner followed by the reserved Evening Cirque / Headliner Show production.

## 4. Configuration & Rule-Compliance Summary

### 4.1 Selected Options & Exact Computed Totals

| Category | Committed Selection / Status | Cost (USD) | Transit (hrs) | Comfort Score |
| :--- | :--- | :---: | :---: | :---: |
| **Round-Trip Transport** | Budget Non-Stop Flight (Spirit/Frontier) | 220 | 7 | 2 |
| **Accommodation (2 Nights)** | Mid-Strip Resort | 360 | — | 4 |
| **Dining Plan (3 Days)** | Mid-Range Strip Bistros | 255 | — | 4 |
| **Local Ground Transit** | Rideshare Allowance (Uber/Lyft) | 95 | — | 4 |
| **Optional Activity 1** | Evening Cirque / Headliner Show (**Enabled**) | 145 | — | 4 |
| **Optional Activity 2** | Red Rock Canyon Half-Day Excursion (**Enabled**) | 85 | — | 3 |
| **Optional Activity 3** | Neon Museum & Arts District Tour (**Disabled**) | 0 | — | 0 |
| **Numeric Parameter** | Discretionary Reserve (`100` USD) | 100 | — | 0 |
| **Computed Trip Totals** | **All Categories Combined** | **1,260** | **7** | **21** |

### 4.2 Hard Rule & Cross-Cutting Constraint Verification

| Rule # | Constraint Name | Requirement | Configured Value / State | Status |
| :---: | :--- | :--- | :--- | :---: |
| **1** | Hard Trip Budget Ceiling | Total cost `<= $1,300` | `220 + 360 + 255 + 95 + 145 + 85 + 0 + 100 = $1,260` (\$40 margin) | **PASS** |
| **2** | Minimum Comfort Floor | Total comfort `>= 10` | `2 + 4 + 4 + 4 + 4 + 3 + 0 = 21` (`>= 10`) | **PASS** |
| **3** | Red Rock Transit Requirement | Red Rock excludes RTC Deuce Bus Pass | Red Rock **Enabled** with **Rideshare Allowance** | **PASS** |
| **4** | Overland Transit Time Limit | Intercity Bus/Rail excludes Red Rock | **Budget Non-Stop Flight** (7 hrs) selected | **PASS** |
| **5** | Suite-Transport Pairing Rule | Luxury Suite excludes Intercity Bus/Rail | **Mid-Strip Resort** + **Budget Non-Stop Flight** | **PASS** |
| **6** | Show & Reserve Cap | If Cirque enabled, Reserve `<= $200` | Cirque **Enabled**; Discretionary Reserve = `$100 <= $200` | **PASS** |
| **7** | Late-Night Fine-Dining Access | No Fremont Hotel + Bus + Tasting Menu | None of the three restricted options selected | **PASS** |
| **8** | Precedence: Strip before Evening | Strip Walk before Evening Block | Block `1` precedes Block `4` (`1 < 4`) | **PASS** |
| **9** | Precedence: Desert before Evening | Hoover Dam before Evening Block | Block `2` precedes Block `4` (`2 < 4`) | **PASS** |
| **10** | Conditional: Neon Museum Routing | If Neon enabled, Fremont before Evening | Neon Museum **Disabled** (and Block `3 < 4`) | **PASS** |
