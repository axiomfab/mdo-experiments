# T11 Specification: Budgeted 3-Day Itinerary, St. Louis (STL) to Las Vegas (LAS)

## 1. Objective

This document specifies one configuration for a solo 3-day, 2-night trip. The traveler departs St. Louis, MO and visits Las Vegas, NV from March 29 to March 31, 2022. The total spending ceiling is $1,300. Every choice comes from the Data Sheet. The configuration is checked against all ten hard rules in Section 5 of the Data Sheet.

## 2. Selected Configuration

### 2.1 Mutually Exclusive Choices

- **Round-trip transport:** Budget Non-Stop Flight (Spirit/Frontier). It costs $220 and has comfort 2. It takes 7 hours round trip, which leaves daylight time on site.
- **Accommodation (2 nights):** Mid-Strip Resort. It costs $360 and has comfort 4. It offers walking access to central Strip dining and landmarks.
- **Dining plan (3 days):** Mid-Range Strip Bistros. It costs $255 and has comfort 4.
- **Local ground transit (3 days):** Rideshare Allowance (Uber/Lyft). It costs $95 and has comfort 4. It covers airport, Strip, Downtown and canyon trips.

### 2.2 Optional Activities

- **Evening Cirque / Headliner Show:** Enabled. It costs $145 and has comfort 4.
- **Red Rock Canyon Half-Day Excursion:** Enabled. It costs $85 and has comfort 3. Rideshare provides canyon access, and the flight avoids the overland time limit.
- **Neon Museum & Arts District Tour:** Disabled. It costs $0 and has comfort 0.

### 2.3 Numeric Sizing

- **Discretionary Reserve:** $100. This is within the 50–250 range, on the step of 50, and below the $200 cap that applies because the show is enabled.

### 2.4 Sightseeing Block Sequence

1. Strip Landmark Walk & Bellagio Fountains
2. Fremont Street & Downtown
3. Hoover Dam / Desert Overlook
4. Evening Entertainment & Dining

## 3. Configuration & Rule-Compliance Summary

| Item | Selection | Cost (USD) | Comfort |
| :--- | :--- | :---: | :---: |
| Transport | Budget Non-Stop Flight | 220 | 2 |
| Accommodation | Mid-Strip Resort | 360 | 4 |
| Dining | Mid-Range Strip Bistros | 255 | 4 |
| Local transit | Rideshare Allowance | 95 | 4 |
| Show | Enabled | 145 | 4 |
| Red Rock excursion | Enabled | 85 | 3 |
| Neon Museum tour | Disabled | 0 | 0 |
| Discretionary reserve | $100 | 100 | n/a |
| **Totals** | | **1,260** | **21** |

The cost total is 220 + 360 + 255 + 95 + 145 + 85 + 0 + 100 = $1,260. The comfort total is 2 + 4 + 4 + 4 + 4 + 3 + 0 = 21.

## 4. Rule Verification

| # | Rule | Check | Result |
| :-: | :--- | :--- | :---: |
| 1 | Budget ≤ $1,300 | $1,260 ≤ $1,300, leaving $40 of headroom | Pass |
| 2 | Comfort ≥ 10 | 21 ≥ 10 | Pass |
| 3 | Red Rock needs Rideshare or Rental | Red Rock is enabled and the transit choice is Rideshare, not the Deuce pass | Pass |
| 4 | Bus/Rail excludes Red Rock | Transport is a flight, so the rule does not apply | Pass |
| 5 | Luxury Suite not paired with Bus/Rail | The suite is not selected (Mid-Strip Resort is) | Pass |
| 6 | Show enabled means reserve ≤ $200 | Reserve is $100 ≤ $200 | Pass |
| 7 | Fremont hotel + Deuce pass excludes Celebrity-Chef | Hotel is Mid-Strip, the pass is not selected, and the dining plan is Mid-Range | Pass |
| 8 | Strip block before Evening | Strip is block 1 and Evening is block 4 | Pass |
| 9 | Desert block before Evening | Desert is block 3 and Evening is block 4 | Pass |
| 10 | Neon enabled means Fremont before Evening | Neon is disabled, so the rule does not apply. Fremont is block 2 and Evening is block 4 in any case. | Pass |

## 5. Rationale

The Budget Non-Stop Flight keeps the transit time at 7 hours and saves $170 against the major-carrier option. That saving funds the Mid-Strip Resort, which puts the Strip within walking distance. Rideshare supports the Red Rock excursion and the late-evening return after the show. Mid-Range Strip Bistros fit the central location and the evening block. The $100 reserve covers tips and incidentals and keeps the total $40 under the ceiling.

## 6. Final Determination

The configuration costs $1,260 against a $1,300 ceiling and scores 21 against a floor of 10. It meets all ten hard rules and uses the block order 1 → 2 → 3 → 4 given above.
