# THEMAS Configuration Specification: Multi-Zone Building Thermal and Energy Management

## 1. Purpose

This specification defines one fixed configuration of the Building Thermal and Energy Management System (THEMAS). It covers control, sensing, telemetry, and peak-load shedding for a multi-zone commercial building. Every choice comes from the approved Data Sheet.

## 2. Architecture Decisions

### 2.1 Sensor Bus: Modbus RTU
Modbus RTU runs over rugged RS-485 cabling. Its 120 ms polling latency suits a 10-second polling interval. It avoids the Zigbee battery and zone-count limits and costs less than BACnet/IP.

### 2.2 Zone Control: PID Feedback
Each zone runs a continuous PID loop with steady thermal tracking and 18% energy savings. PID is required for demand-response participation, so it is compatible with the grid link below.

### 2.3 Telemetry Backend: On-Premises Time-Series Server
A dedicated local historian VM provides 365 days of retention and fast local queries. It also keeps data private and leaves headroom for future analytics.

### 2.4 Optional Capabilities
- **Local Manual Override Switches:** Enabled. Facility staff keep direct hardware bypass of HVAC.
- **Demand-Response Utility Grid Link:** Enabled. OpenADR signaling handles utility peak-pricing events.
- **Occupancy & CO2 Multi-Sensor Upgrade:** Disabled. This triggers the conditional shedding rule in Section 4.

## 3. Sizing Parameters

- **Monitored Thermal Zones:** 16. This is within the 4–32 range in steps of 4. It is below 24, so the large-deployment storage rule does not apply.
- **Sensor Polling Interval:** 10 seconds. It adds no cost or power and gives good transient response.

## 4. Peak-Load Shedding Sequence

Loads are shed in this order (1 = shed first, 4 = shed last):

1. Lobby & Common Lighting
2. Auxiliary Perimeter Heating
3. Conference Room HVAC
4. Server Closet Cooling

Server Closet Cooling is shed last because it has the highest operational criticality.

## 5. Configuration & Rule-Compliance Summary

### 5.1 Cost and Power Totals

| Item | Selection | Cost (USD/mo) | Power (W) |
| :--- | :--- | :---: | :---: |
| Sensor bus | Modbus RTU | 240 | 22 |
| Zone control | PID Feedback | 210 | 18 |
| Telemetry | On-Premises Time-Series Server | 160 | 28 |
| Manual override | Enabled | 95 | 4 |
| Demand-response link | Enabled | 110 | 6 |
| Occupancy/CO2 upgrade | Disabled | 0 | 0 |
| Zones | 16 × (15 USD, 2 W) | 240 | 32 |
| Polling interval | 10 s | 0 | 0 |
| **Total** | | **1,055** | **110** |

### 5.2 Hard-Rule Verification

| # | Rule | Verification | Result |
| :-: | :--- | :--- | :---: |
| 1 | Budget ≤ $1,250/mo | 1,055 ≤ 1,250 (195 margin) | Pass |
| 2 | Power ≤ 140 W | 110 ≤ 140 (30 W margin) | Pass |
| 3 | Model-Predictive Scheduling requires manual override | Model-Predictive Scheduling not selected. Override is enabled anyway. | Pass |
| 4 | Model-Predictive Scheduling cannot use SD buffer | Model-Predictive Scheduling not selected. Telemetry is the on-premises server. | Pass |
| 5 | Zigbee needs polling ≥ 30 s and zones ≤ 24 | Zigbee not selected (Modbus RTU), so the rule does not apply | Pass |
| 6 | Demand response is incompatible with Rule-Based Hysteresis | Control is PID, so demand response is allowed | Pass |
| 7 | Zones ≥ 24 forbids SD buffer | Zones = 16 (below 24). Telemetry is not SD. | Pass |
| 8 | Lighting shed before Conference HVAC | Position 1 < position 3 | Pass |
| 9 | Conference HVAC shed before Server Cooling | Position 3 < position 4 | Pass |
| 10 | If the occupancy upgrade is disabled, Perimeter Heating is shed before Server Cooling | Upgrade is disabled. Position 2 < position 4. | Pass |

## 6. Operational Notes

- **Polling:** The controller polls all 16 zones every 10 seconds over RS-485. The 120 ms per-poll latency fits easily within that interval.
- **Demand response:** On an OpenADR peak event, the PID controller invokes the Section 4 shedding sequence in order.
- **Manual override:** Wall bypass switches remain available to facility staff at all times, independent of controller state.
- **Telemetry:** The historian retains 365 days of data for audits and tuning.
- **Budget headroom:** The $195/mo and 30 W margins accommodate modest future expansion.

## 7. Compliance Statement

This configuration selects exactly one option for each mutually exclusive choice and gives an explicit state for each optional capability. It also fixes both numeric parameters and a complete 1-to-4 shedding order. Computed totals are **$1,055/month** and **110 W**. All ten hard rules in Section 5 of the Data Sheet are satisfied.
