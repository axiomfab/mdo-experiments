# T11 Specification: 3-Day St. Louis to Las Vegas Itinerary (March 29–31, 2022)

**Task ID:** `T11` · **Source:** `travelplanner:val_14` · **Traveler:** solo · **Budget ceiling:** $1,300

## 1. Objective

This plan covers a 3-day, 2-night trip from St. Louis (STL) to Las Vegas (LAS). It aims for good comfort, a central Strip base and one desert excursion while staying under the $1,300 ceiling. Every choice comes from the Data Sheet, and the plan meets all ten hard rules in Section 5.

## 2. Selected Configuration

### 2.1 Round-Trip Transport: Budget Non-Stop Flight (Spirit/Frontier)
- **Cost:** $220 · **Transit time:** 7 hrs round-trip · **Comfort:** 2
- **Why:** The direct 3.5-hour flights leave the most daylight in Las Vegas. Carrying only a carry-on suits a solo 2-night stay. This option also allows the Red Rock excursion, which the 30-hour bus/rail option would rule out (Rule 4). It costs $170 less than a major carrier, and that money pays for the show.

### 2.2 Accommodation: Mid-Strip Resort (2 nights)
- **Cost:** $360 (resort fees included) · **Comfort:** 4
- **Why:** The traveler can walk to Bellagio, Caesars and central dining, which supports Blocks 1 and 4 without paying for transit. It costs $200 less than the Luxury Suite.

### 2.3 Dining: Mid-Range Strip Bistros
- **Cost:** $255 (~$85/day) · **Comfort:** 4
- **Why:** Sit-down meals cost much less than the $420 Celebrity-Chef package.

### 2.4 Local Ground Transit: Rideshare Allowance (Uber/Lyft)
- **Cost:** $95 · **Comfort:** 4
- **Why:** Covers the airport, the Strip, Downtown and the canyon drop-off. Red Rock cannot be booked with the Deuce Bus Pass (Rule 3), and rideshare is $90 cheaper than a rental car.

### 2.5 Optional Activities

| Activity | Status | Cost | Comfort |
| :--- | :---: | :---: | :---: |
| Evening Cirque / Headliner Show | **Enabled** | $145 | 4 |
| Red Rock Canyon Half-Day Excursion | **Enabled** | $85 | 3 |
| Neon Museum & Arts District Tour | **Disabled** | $0 | 0 |

The traveler still visits Fremont Street as a self-guided block. The paid Neon tour is left out to keep budget headroom.

### 2.6 Numeric Sizing: Discretionary Reserve = **$100**
This covers tips, incidentals and souvenirs. It stays under the $200 cap that applies because the show is enabled (Rule 6).

## 3. Sightseeing Block Sequence

| Order | Block | Timing | Reason |
| :---: | :--- | :--- | :--- |
| **1** | Strip Landmark Walk & Bellagio Fountains | Day 1 afternoon (after arrival) | Walkable from the resort; Rule 8 requires it before the evening block |
| **2** | Hoover Dam / Desert Overlook | Day 2 morning | Needs daylight; Rule 9 requires it before the evening block; can share the day with Red Rock |
| **3** | Fremont Street & Downtown | Day 2 afternoon | Reached by rideshare; already placed before the evening block, so Rule 10 would be met even if the Neon tour were added |
| **4** | Evening Entertainment & Dining | Day 2 night | Bistro dinner plus the Cirque/headliner show |

Day 3: checkout and flight home.

## 4. Configuration & Rule-Compliance Summary

| Category | Selection | Cost (USD) | Comfort |
| :--- | :--- | :---: | :---: |
| Transport | Budget Non-Stop Flight | 220 | 2 |
| Accommodation | Mid-Strip Resort | 360 | 4 |
| Dining | Mid-Range Strip Bistros | 255 | 4 |
| Local Transit | Rideshare Allowance | 95 | 4 |
| Activity | Evening Cirque / Headliner Show (On) | 145 | 4 |
| Activity | Red Rock Canyon Excursion (On) | 85 | 3 |
| Activity | Neon Museum Tour (Off) | 0 | 0 |
| Reserve | Discretionary Reserve | 100 | — |
| **Total** | | **1,260** | **21** |

| # | Rule | Check | Result |
| :---: | :--- | :--- | :---: |
| 1 | Budget ≤ $1,300 | 220+360+255+95+145+85+0+100 = **$1,260** ($40 headroom) | ✅ |
| 2 | Comfort ≥ 10 | 2+4+4+4+4+3+0 = **21** | ✅ |
| 3 | Red Rock not paired with Deuce Pass | Red Rock on; transit = Rideshare | ✅ |
| 4 | Bus/Rail rules out Red Rock | Transport = Budget Flight | ✅ |
| 5 | Luxury Suite not paired with Bus/Rail | Hotel = Mid-Strip Resort | ✅ |
| 6 | Show on → Reserve ≤ $200 | Reserve = $100 | ✅ |
| 7 | Fremont Hotel + Deuce not paired with Celebrity-Chef | None of the three selected | ✅ |
| 8 | Strip (1) before Evening (4) | 1 < 4 | ✅ |
| 9 | Hoover (2) before Evening (4) | 2 < 4 | ✅ |
| 10 | Neon on → Fremont before Evening | Neon off (rule doesn't apply); Fremont (3) < Evening (4) anyway | ✅ |

## 5. Conclusion

The final plan is: budget flight, Mid-Strip Resort, mid-range bistros, rideshare, the show and Red Rock enabled, and a $100 reserve. It costs **$1,260**, which is **$40 under** the ceiling, and scores **21** on comfort, more than twice the floor of 10. It meets all ten hard rules, and the 1→2→3→4 block order satisfies every precedence rule.
