# Specification — T11: Budgeted 3-Day Itinerary (St. Louis to Las Vegas)

## 1. Trip Overview & Design Objective

This specification defines a single, logistically coherent 3-day (2-night) solo itinerary departing **St. Louis, MO (STL)** for **Las Vegas, NV (LAS)** from **March 29 to March 31, 2022**, within a hard spending ceiling of **$1,300**. The configuration maximizes on-site daylight hours, central Strip walkability, and excursion coverage—combining a direct flight, central lodging, sit-down dining, door-to-door rideshare mobility, and all three optional experiences—while preserving a $50 cash reserve and $35 of unallocated budget headroom.

## 2. Selected Itinerary Configuration

### 2.1 Core Logistics (Mutually Exclusive Choices)

- **Round-Trip Transport (STL ↔ LAS):** **Budget Non-Stop Flight (Spirit/Frontier)** — **$220**, **7 hours** round-trip transit, **Comfort Score: 2**. The 3.5-hour direct flight each way preserves full daylight hours on site while saving $170 compared to a major-carrier fare.
- **Accommodation (2 Nights):** **Mid-Strip Resort** — **$360**, **Comfort Score: 4**. Central Strip location (resort fees included) provides direct walking access to Bellagio, Caesars, and evening entertainment venues.
- **Dining Plan (3 Days):** **Mid-Range Strip Bistros** — **$255**, **Comfort Score: 4**. Provides ~$85/day for sit-down lunches and neighborhood dinners without exceeding budget limits.
- **Local Ground Transit (3 Days):** **Rideshare Allowance (Uber/Lyft)** — **$95**, **Comfort Score: 4**. Delivers door-to-door airport transfers, Downtown trips, and Red Rock Canyon drop-off without rental garage overhead.

### 2.2 Optional Activities & Excursions

- **Evening Cirque / Headliner Show:** **Enabled** — **$145**, **Comfort Score: 4**. Reserved main-floor seat at a premier central Strip evening production.
- **Red Rock Canyon Half-Day Excursion:** **Enabled** — **$85**, **Comfort Score: 3**. Timed scenic-loop entry and guided morning overlook hike west of Las Vegas.
- **Neon Museum & Arts District Tour:** **Enabled** — **$55**, **Comfort Score: 2**. Curated historical neon boneyard tour in the Downtown / Fremont Street corridor.

### 2.3 Numeric Sizing Parameters

- **Discretionary Reserve:** **$50** (valid range: $50–$250 in $50 steps; cost impact: **+$50**). Covers tips, incidentals, and minor souvenirs while respecting the show-paired reserve cap.

## 3. Sightseeing Block Sequence (March 29–31, 2022)

The four primary itinerary blocks are scheduled in strict chronological order (`1` = earliest, `4` = latest):

1. **Strip Landmark Walk & Bellagio Fountains** *(Day 1, March 29 — Afternoon)*: Post-arrival check-in at the Mid-Strip Resort followed by central Strip orientation, conservatory visit, and fountain viewing.
2. **Hoover Dam / Desert Overlook** *(Day 2, March 30 — Morning/Midday)*: Daylight desert excursion paired with the Red Rock Canyon Half-Day Excursion via rideshare.
3. **Fremont Street & Downtown** *(Day 2, March 30 — Late Afternoon)*: Old Vegas canopy, Container Park, and Arts District stroll incorporating the enabled Neon Museum & Arts District Tour.
4. **Evening Entertainment & Dining** *(Day 2, March 30 — Night)*: Signature Mid-Range Strip Bistro dinner followed by the enabled Evening Cirque / Headliner Show before Day 3 departure on March 31.

## 4. Configuration & Rule-Compliance Summary

| Category | Selected Option / Value | Status | Cost (USD) | Comfort Score |
| :--- | :--- | :---: | :---: | :---: |
| Round-Trip Transport | Budget Non-Stop Flight (Spirit/Frontier) | Selected | 220 | 2 |
| Accommodation (2 Nights) | Mid-Strip Resort | Selected | 360 | 4 |
| Dining Plan (3 Days) | Mid-Range Strip Bistros | Selected | 255 | 4 |
| Local Ground Transit | Rideshare Allowance (Uber/Lyft) | Selected | 95 | 4 |
| Evening Cirque / Headliner Show | Main-floor Strip show | Enabled | 145 | 4 |
| Red Rock Canyon Half-Day Excursion | Timed scenic loop & hike | Enabled | 85 | 3 |
| Neon Museum & Arts District Tour | Curated Downtown tour | Enabled | 55 | 2 |
| Discretionary Reserve | $50 cash buffer | Sized | 50 | 0 |
| **Computed Totals** | **Sequence: 1 → 2 → 3 → 4** | **Compliant** | **$1,265** | **23** |

### Hard Rule Verification

1. **Budget Ceiling ($\le$ $1,300):** **$1,265 $\le$ $1,300** ($35 headroom) — **Pass**.
2. **Minimum Comfort Floor ($\ge$ 10):** **23 $\ge$ 10** — **Pass**.
3. **Red Rock Transit Requirement:** Red Rock Canyon enabled with **Rideshare Allowance** (not RTC Deuce Bus Pass) — **Pass**.
4. **Overland Transit Time Limit:** **Budget Non-Stop Flight** (7 hrs) selected, not Intercity Bus / Rail Combo — **Pass**.
5. **Suite-Transport Pairing Rule:** Neither Luxury Strip Suite nor Intercity Bus / Rail Combo selected — **Pass**.
6. **Show & Reserve Cap ($\le$ $200):** Show enabled with Discretionary Reserve of **$50 $\le$ $200** — **Pass**.
7. **Late-Night Fine-Dining Access:** None of Fremont Street Budget Hotel, RTC Deuce Bus Pass, or Celebrity-Chef Tasting Package selected — **Pass**.
8. **Strip before Evening:** Block 1 (Strip Landmark Walk) precedes Block 4 (Evening Entertainment & Dining) — **Pass**.
9. **Desert Daylight before Evening:** Block 2 (Hoover Dam / Desert Overlook) precedes Block 4 (Evening Entertainment & Dining) — **Pass**.
10. **Neon Museum Routing:** Neon Museum enabled; Block 3 (Fremont Street & Downtown) precedes Block 4 (Evening Entertainment & Dining) — **Pass**.
