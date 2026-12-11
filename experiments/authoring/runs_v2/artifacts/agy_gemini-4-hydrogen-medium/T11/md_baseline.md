# T11 Specification: 3-Day Budgeted Itinerary — St. Louis to Las Vegas

## 1. Executive Overview

This specification defines a complete, single-solution 3-day (2-night) solo travel itinerary from St. Louis, MO (STL) to Las Vegas, NV (LAS) for March 29–31, 2022. The selected configuration maximizes on-site experiences and comfort while strictly adhering to the **\$1,300** spending ceiling, minimum comfort floor, and all logistical compatibility and sequencing constraints. Total trip expenditure is **\$1,265**, leaving a **\$35** margin beneath the hard budget cap, with a total comfort and enjoyment score of **23**.

---

## 2. Selected Configuration

### 2.1 Core Logistics & Sizing

- **Round-Trip Transport (STL ↔ LAS):** **Budget Non-Stop Flight (Spirit/Frontier)** — **\$220** | 7 hours round-trip | Comfort Score: **2**. Direct 3.5-hour flights each way preserve daylight hours for excursions while keeping airfare low.
- **Accommodation (2 Nights):** **Mid-Strip Resort** — **\$360** | Central Strip | Comfort Score: **4**. Includes resort fees and provides walking access to Bellagio, Caesars Palace, and central Strip venues.
- **Dining Plan (3 Days):** **Mid-Range Strip Bistros** — **\$255** | Comfort Score: **4**. Allocates ~\$85/day for sit-down lunches and neighborhood dinners without exceeding the budget.
- **Local Ground Transit (3 Days):** **Rideshare Allowance (Uber/Lyft)** — **\$95** | Comfort Score: **4**. Provides door-to-door transfers across the airport, central Strip, Downtown, and Red Rock Canyon.
- **Discretionary Reserve:** **\$50** (selected within the `50` to `250` USD range, step `50`) — **\$50** | Comfort Impact: **0**. Covers tips, incidentals, and light souvenirs.

### 2.2 Optional Activities & Excursions

- **Evening Cirque / Headliner Show:** **Enabled** — **\$145** | Comfort Score: **4**. Reserved main-floor seat at a premier Strip evening production.
- **Red Rock Canyon Half-Day Excursion:** **Enabled** — **\$85** | Comfort Score: **3**. Timed scenic-loop entry and guided morning overlook hike west of the city.
- **Neon Museum & Arts District Tour:** **Enabled** — **\$55** | Comfort Score: **2**. Curated historical neon boneyard tour near Downtown and Fremont Street.

### 2.3 Sightseeing Block Sequence

The four primary itinerary blocks are scheduled in the following strict chronological order (1 = earliest, 4 = latest):

1. **Strip Landmark Walk & Bellagio Fountains** — Mid-Strip orientation, conservatory visit, and fountain viewing near the Mid-Strip Resort.
2. **Hoover Dam / Desert Overlook** — Daylight desert scenic excursion outside the Strip corridor, paired with morning desert routing.
3. **Fremont Street & Downtown** — Old Vegas canopy, Container Park, Arts District stroll, and the enabled Neon Museum & Arts District Tour.
4. **Evening Entertainment & Dining** — Signature Mid-Range Strip Bistro dinner followed by the Evening Cirque / Headliner Show.

---

## 3. Configuration & Rule-Compliance Summary

| Component / Rule | Selected Choice / Requirement | Cost (USD) | Comfort Score | Status |
| :--- | :--- | :---: | :---: | :--- |
| **Round-Trip Transport** | Budget Non-Stop Flight (Spirit/Frontier) | 220 | 2 | Selected |
| **Accommodation (2 Nights)** | Mid-Strip Resort | 360 | 4 | Selected |
| **Dining Plan (3 Days)** | Mid-Range Strip Bistros | 255 | 4 | Selected |
| **Local Ground Transit** | Rideshare Allowance (Uber/Lyft) | 95 | 4 | Selected |
| **Evening Cirque / Headliner Show** | Enabled | 145 | 4 | Selected |
| **Red Rock Canyon Half-Day Excursion** | Enabled | 85 | 3 | Selected |
| **Neon Museum & Arts District Tour** | Enabled | 55 | 2 | Selected |
| **Discretionary Reserve** | \$50 (range `50`–`250`, step `50`) | 50 | 0 | Selected |
| **Computed Totals** | **All Selected Categories** | **1,265** | **23** | **Compliant** |

### Hard Rule Verification

1. **Hard Trip Budget Ceiling (`<= $1,300`):** Total cost is `220 + 360 + 255 + 95 + 145 + 85 + 55 + 50 = $1,265` (`<= $1,300`). **PASS.**
2. **Minimum Comfort Floor (`>= 10`):** Total comfort score is `2 + 4 + 4 + 4 + 4 + 3 + 2 = 23` (`>= 10`). **PASS.**
3. **Red Rock Transit Requirement:** Red Rock Canyon Half-Day Excursion is enabled and paired with Rideshare Allowance (not RTC Deuce Bus Pass). **PASS.**
4. **Overland Transit Time Limit:** Red Rock Canyon Half-Day Excursion is enabled; transport is Budget Non-Stop Flight (7 hours), not Intercity Bus / Rail Combo (30 hours). **PASS.**
5. **Suite-Transport Pairing Rule:** Mid-Strip Resort and Budget Non-Stop Flight avoid the prohibited Luxury Strip Suite + Intercity Bus / Rail Combo pairing. **PASS.**
6. **Show & Reserve Cap:** Evening Cirque / Headliner Show is enabled, and Discretionary Reserve is `50` USD (`<= 200` USD). **PASS.**
7. **Late-Night Fine-Dining Access:** Mid-Range Strip Bistros, Mid-Strip Resort, and Rideshare Allowance avoid the prohibited Fremont Street Budget Hotel + RTC Deuce Bus Pass + Celebrity-Chef Tasting Package combination. **PASS.**
8. **Strip before Evening Precedence:** Strip Landmark Walk & Bellagio Fountains (Block 1) precedes Evening Entertainment & Dining (Block 4). **PASS.**
9. **Desert Daylight before Evening Precedence:** Hoover Dam / Desert Overlook (Block 2) precedes Evening Entertainment & Dining (Block 4). **PASS.**
10. **Conditional Neon Museum Routing:** Neon Museum & Arts District Tour is enabled, and Fremont Street & Downtown (Block 3) precedes Evening Entertainment & Dining (Block 4). **PASS.**
