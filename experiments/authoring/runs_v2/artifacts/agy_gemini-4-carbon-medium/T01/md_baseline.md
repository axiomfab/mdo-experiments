# Technical Specification: Building Thermal and Energy Management System (THEMAS)

## 1. Scope and Operational Objective

This specification defines the production architecture for the multi-zone commercial Building Thermal and Energy Management System (`T01` / `pure:2005-themas`). THEMAS monitors room temperatures, actuates HVAC dampers and perimeter heating, archives operational telemetry, and executes automated peak-demand curtailment across **16 thermal zones** within strict monthly cost (`<= $1,250/month`) and controller power (`<= 140 W`) ceilings.

## 2. Selected Architecture, Capabilities, and Sizing

### 2.1 Mutually Exclusive Subsystem Selections
- **Sensor Bus Topology — Modbus RTU:** RS-485 serial bus (`$240/month`, `22 W`, `120 ms` polling latency) providing deterministic industrial wiring without sensor battery limitations.
- **Zone Control Strategy — Model-Predictive Scheduling:** Weather- and occupancy-aware horizon optimization (`$380/month`, `42 W`) delivering `31%` energy savings across controlled thermal zones.
- **Telemetry & Archive Backend — On-Premises Time-Series Server:** Dedicated local historian VM (`$160/month`, `28 W`) providing a `365-day` retention window, fast local queries, full data privacy, and historical telemetry required for predictive control.

### 2.2 Optional Capability Toggles
- **Local Manual Override Switches — Enabled:** Hardware wall bypass switches (`$95/month`, `4 W`) enabling facility staff to take direct HVAC control and satisfying the predictive control safety interlock.
- **Demand-Response Utility Grid Link — Enabled:** Automated OpenADR signaling (`$110/month`, `6 W`) integrating utility peak-pricing curtailment events with predictive zone scheduling.
- **Occupancy & CO2 Multi-Sensor Upgrade — Disabled:** Omitted (`$0/month`, `0 W`) to preserve operating budget and controller power headroom across the 16-zone deployment.

### 2.3 Numeric Sizing Parameters
- **Monitored Thermal Zones — `16` zones:** Selected from the `4` to `32` (step `4`) range, adding `$240/month` (`16 * $15/zone`) and `32 W` (`16 * 2 W/zone`).
- **Sensor Polling Interval — `10` seconds:** Selected from `{5, 10, 30, 60}` seconds (`$0/month`, `0 W`) to maintain responsive transient tracking over the wired RS-485 bus.

## 3. Peak-Load Shedding Priority Sequence

During OpenADR utility peak-demand events, the controller sheds electrical load groups in the following strict 1-to-4 priority order (`1` = shed first, `4` = shed last):

1. **Lobby & Common Lighting** — Architectural and corridor lighting dimmed to code minimum.
2. **Auxiliary Perimeter Heating** — Electric baseboard boost strips along exterior glazing.
3. **Conference Room HVAC** — Intermittent meeting-room cooling and heating units.
4. **Server Closet Cooling** — Dedicated IT rack cooling preserved as highest operational criticality.

## 4. Configuration & Rule-Compliance Summary

### 4.1 Configuration Cost and Power Totals

| Category / Parameter | Committed Selection | Monthly Cost (USD/mo) | Controller Power (W) | Key Attribute |
| :--- | :--- | :---: | :---: | :--- |
| Sensor Bus Topology | Modbus RTU | 240 | 22 | 120 ms polling latency |
| Zone Control Strategy | Model-Predictive Scheduling | 380 | 42 | 31% energy savings |
| Telemetry & Archive Backend | On-Premises Time-Series Server | 160 | 28 | 365-day retention |
| Local Manual Override Switches | Enabled | 95 | 4 | Hardware wall bypasses |
| Demand-Response Utility Grid Link | Enabled | 110 | 6 | OpenADR grid signaling |
| Occupancy & CO2 Multi-Sensor Upgrade | Disabled | 0 | 0 | Inactive |
| Monitored Thermal Zones | 16 zones | 240 | 32 | +15 USD/mo, +2 W per zone |
| Sensor Polling Interval | 10 seconds | 0 | 0 | Wired RS-485 polling |
| **Total Configured System** | **16-Zone Predictive Baseline** | **1,225** | **134** | **Compliant (`$25/mo`, `6 W` margin)** |

### 4.2 Hard Rule Verification

- **Rule 1 (Monthly Operating Budget Ceiling):** Pass — `$1,225/month <= $1,250/month` (`$25/month` margin).
- **Rule 2 (Controller Power Envelope):** Pass — `134 W <= 140 W` (`6 W` margin).
- **Rule 3 (Predictive Control Safety Interlock):** Pass — Model-Predictive Scheduling is paired with Enabled Local Manual Override Switches.
- **Rule 4 (Predictive Telemetry Prerequisite):** Pass — Model-Predictive Scheduling uses On-Premises Time-Series Server (not Local SD Ring Buffer).
- **Rule 5 (Zigbee Battery-Life Guard):** Pass — Wireless Zigbee Mesh is not selected (Modbus RTU used).
- **Rule 6 (Demand-Response Control Coupling):** Pass — Demand-Response Utility Grid Link is paired with Model-Predictive Scheduling (not Rule-Based Hysteresis).
- **Rule 7 (Large-Deployment Storage Rule):** Pass — Monitored Thermal Zones is `16` (`< 24`) and Local SD Ring Buffer is not used.
- **Rule 8 (Shedding Precedence — Lighting before HVAC):** Pass — Lobby & Common Lighting (Priority `1`) sheds before Conference Room HVAC (Priority `3`).
- **Rule 9 (Shedding Precedence — HVAC before Server Cooling):** Pass — Conference Room HVAC (Priority `3`) sheds before Server Closet Cooling (Priority `4`).
- **Rule 10 (Conditional Shedding — No Occupancy Sensors):** Pass — Occupancy & CO2 Multi-Sensor Upgrade is Disabled, and Auxiliary Perimeter Heating (Priority `2`) sheds before Server Closet Cooling (Priority `4`).
