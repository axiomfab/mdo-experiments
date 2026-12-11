# THEMAS Architecture & System Specification (T01)

## 1. System Overview & Selected Architecture

This specification defines a production architecture for the Building Thermal and Energy Management System (THEMAS) serving a 16-zone commercial facility. The design prioritizes high thermal efficiency, local data sovereignty, and automated utility demand-response participation while remaining within strict monthly operating cost and controller power envelopes.

### 1.1 Core Subsystem Selections (Mutually Exclusive)

- **Sensor Bus Topology:** **Modbus RTU** (`240 USD/mo`, `22 W`, `120 ms` polling latency). Provides a rugged RS-485 industrial serial backbone without battery-life constraints, enabling rapid sensor polling across all zones.
- **Zone Control Strategy:** **Model-Predictive Scheduling** (`380 USD/mo`, `42 W`, `31%` energy savings). Uses weather and occupancy horizon optimization to maximize HVAC energy efficiency across the building.
- **Telemetry & Archive Backend:** **On-Premises Time-Series Server** (`160 USD/mo`, `28 W`, `365 days` retention). A dedicated local historian VM providing fast historical queries for predictive control and full on-site data privacy.

### 1.2 Optional Capabilities

- **Local Manual Override Switches:** **Enabled** (`95 USD/mo`, `4 W`). Hardware wall bypasses allow facility staff to assume direct HVAC control and satisfy safety interlocks for predictive scheduling.
- **Demand-Response Utility Grid Link:** **Enabled** (`110 USD/mo`, `6 W`). Enables automated OpenADR signaling for utility peak-pricing and curtailment events.
- **Occupancy & CO2 Multi-Sensor Upgrade:** **Disabled** (`0 USD/mo`, `0 W`). Omitted to preserve controller power headroom and stay within the monthly operating budget.

### 1.3 Numeric Sizing Parameters

- **Monitored Thermal Zones:** **16 zones** (`240 USD/mo` at `15 USD/mo` per zone; `32 W` at `2 W` per zone).
- **Sensor Polling Interval:** **10 seconds** (`0 USD/mo`, `0 W`). Provides responsive transient thermal tracking over the wired Modbus RTU bus without incurring battery drain.

---

## 2. Peak-Load Shedding Priority Sequence

During a utility peak-demand curtailment event, the controller sheds electrical load groups in the following strict order (`1` = shed first, `4` = shed last):

1. **Lobby & Common Lighting** — Architectural and corridor lighting dimmed to code minimum first to achieve immediate load reduction with minimal occupant disruption.
2. **Auxiliary Perimeter Heating** — Electric baseboard boost strips along exterior glazing shed second to preserve core comfort and satisfy the non-occupancy-sensor curtailment rule.
3. **Conference Room HVAC** — Intermittent meeting-room conditioning shed third prior to critical infrastructure.
4. **Server Closet Cooling** — Dedicated IT rack cooling shed last to protect mission-critical computing hardware.

---

## 3. Configuration & Rule-Compliance Summary

| Component / Parameter | Selected Value | Monthly Cost (USD/mo) | Controller Power (W) |
| :--- | :--- | :---: | :---: |
| **Sensor Bus Topology** | Modbus RTU | 240 | 22 |
| **Zone Control Strategy** | Model-Predictive Scheduling | 380 | 42 |
| **Telemetry & Archive Backend** | On-Premises Time-Series Server | 160 | 28 |
| **Local Manual Override Switches** | Enabled | 95 | 4 |
| **Demand-Response Utility Grid Link** | Enabled | 110 | 6 |
| **Occupancy & CO2 Multi-Sensor Upgrade** | Disabled | 0 | 0 |
| **Monitored Thermal Zones** | 16 zones (`16 × 15 USD`, `16 × 2 W`) | 240 | 32 |
| **Sensor Polling Interval** | 10 seconds | 0 | 0 |
| **Total System Footprint** | **Compliant Configuration** | **1,225** | **134** |

### Hard Rule Verification

1. **Monthly Operating Budget Ceiling (`<= 1,250 USD/mo`):** Total cost is `1,225 USD/mo` (`25 USD/mo` margin). **PASS.**
2. **Controller Power Envelope (`<= 140 W`):** Total power draw is `134 W` (`6 W` margin). **PASS.**
3. **Predictive Control Safety Interlock:** Model-Predictive Scheduling is paired with Local Manual Override Switches **Enabled**. **PASS.**
4. **Predictive Telemetry Prerequisite:** Model-Predictive Scheduling is paired with On-Premises Time-Series Server (not Local SD Ring Buffer). **PASS.**
5. **Zigbee Battery-Life Guard:** Not triggered (Modbus RTU selected instead of Wireless Zigbee Mesh). **PASS.**
6. **Demand-Response Control Coupling:** Demand-Response Utility Grid Link is paired with Model-Predictive Scheduling (not Rule-Based Hysteresis). **PASS.**
7. **Large-Deployment Storage Rule:** Zone count is `16` (`< 24`) and Local SD Ring Buffer is not used. **PASS.**
8. **Shedding Precedence (Lighting before HVAC):** Lobby & Common Lighting (`1`) precedes Conference Room HVAC (`3`). **PASS.**
9. **Shedding Precedence (HVAC before Server Cooling):** Conference Room HVAC (`3`) precedes Server Closet Cooling (`4`). **PASS.**
10. **Conditional Shedding Precedence (No Occupancy Sensors):** Occupancy & CO2 Multi-Sensor Upgrade is **Disabled**, and Auxiliary Perimeter Heating (`2`) precedes Server Closet Cooling (`4`). **PASS.**
