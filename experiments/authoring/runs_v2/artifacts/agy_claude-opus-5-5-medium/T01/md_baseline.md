# THEMAS Specification: Multi-Zone Building Thermal and Energy Management Configuration

**Task ID:** T01 · **Source:** PURE `pure:2005-themas` (Ferrari et al., 2017)

## 1. Scope

This document specifies one control, sensing, telemetry and peak-load shedding architecture for a 16-zone commercial building. Every choice comes from the T01 Data Sheet. The configuration meets every hard rule in Section 5 of the Data Sheet. Section 7 shows the calculations that prove it.

## 2. Architecture Selections

### 2.1 Sensor Bus Topology: **Modbus RTU**
Modbus RTU runs over rugged RS-485 serial cabling. Its cost is 240 USD/mo and its power draw is 22 W. Its 120 ms polling latency is fast enough for a 10-second polling interval. It also avoids Zigbee's battery-life limits and costs less than BACnet/IP.

### 2.2 Zone Control Strategy: **PID Feedback**
PID Feedback runs a continuous control loop in each zone and delivers 18% energy savings. Its cost is 210 USD/mo and its power draw is 18 W. Unlike Rule-Based Hysteresis, PID can work with the Demand-Response Grid Link (Rule 6). It also uses much less power and budget than Model-Predictive Scheduling.

### 2.3 Telemetry & Archive Backend: **On-Premises Time-Series Server**
This is a local historian with 365-day retention. Its cost is 160 USD/mo and its power draw is 28 W. It keeps all data on site, answers queries quickly, and stores enough history to add predictive control later.

## 3. Optional Capabilities

| Capability | State | Rationale |
| :--- | :---: | :--- |
| Local Manual Override Switches | **Enabled** | Lets facility staff take direct control of HVAC. It also means a future switch to MPC would already meet Rule 3. |
| Demand-Response Utility Grid Link | **Enabled** | Sends automated OpenADR signals during peak-pricing events. It is allowed because PID is selected (Rule 6). |
| Occupancy & CO2 Multi-Sensor Upgrade | **Disabled** | Saves 130 USD/mo and 9 W. Because it is off, Rule 10 applies to the shedding order. |

## 4. Numeric Sizing

| Parameter | Value | Impact |
| :--- | :---: | :--- |
| Monitored Thermal Zones | **16** | 16 × 15 = 240 USD/mo; 16 × 2 = 32 W |
| Sensor Polling Interval | **10 s** | 0 USD/mo, 0 W |

Zone count is 16, below the 24-zone limit in Rule 7. The Zigbee limits in Rule 5 do not apply because Zigbee is not selected.

## 5. Peak-Load Shedding Priority Sequence

| Priority | Load Group | Justification |
| :---: | :--- | :--- |
| 1 | Lobby & Common Lighting | Lowest criticality; must be shed before Conference HVAC (Rule 8) |
| 2 | Auxiliary Perimeter Heating | Must be shed before Server Cooling because the occupancy upgrade is disabled (Rule 10) |
| 3 | Conference Room HVAC | Shed after Lighting and before Server Cooling (Rules 8, 9) |
| 4 | Server Closet Cooling | Highest operational criticality; shed last |

## 6. Operational Behaviour

- The controller polls all 16 zones over Modbus RTU every 10 seconds.
- PID loops drive the dampers and perimeter heating in each zone.
- All telemetry is stored in the on-premises historian for 365 days.
- When an OpenADR peak event arrives, the controller sheds loads in priority order 1 → 4 until it reaches the curtailment target.
- Manual override switches can bypass automatic control in any zone at any time.

## 7. Configuration & Rule-Compliance Summary

| Element | Selection | Cost (USD/mo) | Power (W) |
| :--- | :--- | :---: | :---: |
| Sensor Bus | Modbus RTU | 240 | 22 |
| Zone Control | PID Feedback | 210 | 18 |
| Telemetry | On-Prem Time-Series Server | 160 | 28 |
| Manual Override | Enabled | 95 | 4 |
| Demand-Response Link | Enabled | 110 | 6 |
| Occupancy/CO2 Upgrade | Disabled | 0 | 0 |
| Zones | 16 | 240 | 32 |
| Polling Interval | 10 s | 0 | 0 |
| **Total** | — | **1,055** | **110** |

| Rule | Requirement | Result | Status |
| :---: | :--- | :--- | :---: |
| 1 | Cost ≤ 1,250 USD/mo | 1,055 (195 headroom) | ✅ |
| 2 | Power ≤ 140 W | 110 (30 W headroom) | ✅ |
| 3 | MPC ⇒ Manual Override | MPC not selected (override enabled anyway) | ✅ |
| 4 | MPC ⇏ SD Ring Buffer | MPC not selected; on-prem server used | ✅ |
| 5 | Zigbee ⇒ polling ≥ 30 s, zones ≤ 24 | Zigbee not selected | ✅ |
| 6 | DR Link ⇏ Hysteresis | DR Link paired with PID | ✅ |
| 7 | Zones ≥ 24 ⇏ SD Buffer | 16 zones; on-prem server used | ✅ |
| 8 | Lighting before Conference HVAC | 1 < 3 | ✅ |
| 9 | Conference HVAC before Server Cooling | 3 < 4 | ✅ |
| 10 | No occupancy upgrade ⇒ Heating before Server Cooling | 2 < 4 | ✅ |

**Conclusion:** The configuration costs 1,055 USD/month and draws 110 W. It meets all ten hard rules.
