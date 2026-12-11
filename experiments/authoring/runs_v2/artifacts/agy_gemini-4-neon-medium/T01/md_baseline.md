# Building Thermal and Energy Management System (THEMAS) Architecture Specification — T01

## 1. System Overview & Scope

This specification defines a complete, single-solution architecture for the Building Thermal and Energy Management System (THEMAS) governing multi-zone commercial HVAC control, room-temperature sensing, historical telemetry archiving, and automated peak-demand load shedding. The selected design maximizes projected thermal energy savings (31%) and enables automated utility demand-response participation while maintaining deterministic wired field communications, local data residency, hardware safety overrides, and strict adherence to operating cost ($1,250/month) and controller power (140 W) ceilings.

## 2. Selected Architecture & Sizing Parameters

- **Sensor Bus Topology:** **Modbus RTU** ($240/month, 22 W, 120 ms polling latency). An RS-485 serial backbone provides rugged industrial cabling and deterministic field polling without wireless battery-drain limitations.
- **Zone Control Strategy:** **Model-Predictive Scheduling** ($380/month, 42 W, 31% energy savings). Horizon-based thermal optimization leverages historical telemetry and forecast schedules to pre-condition zones and minimize HVAC energy consumption.
- **Telemetry & Archive Backend:** **On-Premises Time-Series Server** ($160/month, 28 W, 365-day retention window). A dedicated local historian VM supplies fast, private historical queries required by predictive control models without recurring cloud subscription fees.
- **Optional Capabilities:**
  - **Local Manual Override Switches:** **Enabled** ($95/month, 4 W). Provides mandatory physical wall bypasses for facility operators to assume direct HVAC control during maintenance or faults.
  - **Demand-Response Utility Grid Link:** **Enabled** ($110/month, 6 W). Integrates automated OpenADR utility signaling to trigger peak-pricing curtailment routines.
  - **Occupancy & CO2 Multi-Sensor Upgrade:** **Disabled** ($0/month, 0 W). Omitted to preserve operating cost and controller power headroom while relying on scheduled occupancy profiles.
- **Numeric Sizing Parameters:**
  - **Monitored Thermal Zones:** **16 zones** (+$240/month at $15/zone; +32 W at 2 W/zone).
  - **Sensor Polling Interval:** **10 seconds** ($0/month, 0 W), delivering rapid transient thermal tracking over the RS-485 bus.

## 3. Peak-Load Shedding Priority Sequence

Upon receiving a utility peak-demand curtailment signal via the Demand-Response Utility Grid Link, the controller sheds electrical load groups in the following strict 1-to-4 priority order (1 = shed first, 4 = shed last):

1. **Lobby & Common Lighting** — Dimmed first to code-minimum illumination with minimal occupant productivity impact.
2. **Auxiliary Perimeter Heating** — Exterior electric baseboard boost strips shed second to cut resistive peak demand while thermal mass buffers comfort.
3. **Conference Room HVAC** — Intermittent meeting-room conditioning shed third after common lighting and perimeter boost loads.
4. **Server Closet Cooling** — Dedicated IT rack cooling retained until last to protect mission-critical computing infrastructure.

## 4. Configuration & Rule-Compliance Summary

### 4.1 Selected Configuration & Exact Resource Totals

| Component / Parameter | Selection | Monthly Cost (USD/mo) | Controller Power (W) |
| :--- | :--- | :---: | :---: |
| Sensor Bus Topology | Modbus RTU | 240 | 22 |
| Zone Control Strategy | Model-Predictive Scheduling | 380 | 42 |
| Telemetry & Archive Backend | On-Premises Time-Series Server | 160 | 28 |
| Local Manual Override Switches | Enabled | 95 | 4 |
| Demand-Response Utility Grid Link | Enabled | 110 | 6 |
| Occupancy & CO2 Multi-Sensor Upgrade | Disabled | 0 | 0 |
| Monitored Thermal Zones | 16 zones ($15/zone, 2 W/zone) | 240 | 32 |
| Sensor Polling Interval | 10 seconds | 0 | 0 |
| **Computed Total** | **All Active Components** | **1,225** | **134** |

### 4.2 Hard Rule Compliance Verification

| Rule # | Constraint | Verification & Computed Value | Status |
| :---: | :--- | :--- | :---: |
| 1 | Monthly cost `<= $1,250/mo` | `$1,225/mo <= $1,250/mo` (`$25/mo` margin) | Pass |
| 2 | Controller power `<= 140 W` | `134 W <= 140 W` (`6 W` margin) | Pass |
| 3 | Predictive control requires manual overrides | Model-Predictive Scheduling paired with Enabled Local Manual Override Switches | Pass |
| 4 | Predictive control excludes SD Ring Buffer | Paired with On-Premises Time-Series Server (365-day retention) | Pass |
| 5 | Zigbee polling `>= 30 s` and zones `<= 24` | Modbus RTU selected (Zigbee not used) | Pass |
| 6 | Demand-Response excludes Hysteresis | Demand-Response Enabled with Model-Predictive Scheduling | Pass |
| 7 | `>= 24` zones excludes SD Ring Buffer | `16` zones (`< 24`) and On-Premises Time-Series Server used | Pass |
| 8 | Lighting shed before Conference Room HVAC | Priority 1 (Lighting) precedes Priority 3 (Conference Room HVAC) | Pass |
| 9 | Conference Room HVAC shed before Server Cooling | Priority 3 (Conference Room HVAC) precedes Priority 4 (Server Closet Cooling) | Pass |
| 10 | No Occupancy sensors: Perimeter Heating before Server Cooling | Occupancy Disabled; Priority 2 (Auxiliary Perimeter Heating) precedes Priority 4 (Server Closet Cooling) | Pass |
