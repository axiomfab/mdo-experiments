# Mobile Device Hardware BOM Specification (`MobilePhone_4` — T06)

## 1. Platform Overview

This specification defines a single, fully compliant hardware Bill of Materials (BOM) and cold-boot Power-On Self-Test (POST) sequence for the `MobilePhone_4` mobile handset platform. The selected configuration targets a balanced, high-throughput 4G enterprise handset with full wireless and wired connectivity, sustained battery endurance, and strict adherence to all cost, power, security, productivity, compatibility, and bring-up precedence constraints.

Every handset incorporates the mandatory **Fixed Platform Baseline** (**Base Connectivity** + **GSM Modem**), which contributes **+$102** BOM cost, **-14** battery-life score, **+16** productivity score, and **+33** security score.

---

## 2. Selected Hardware Configuration

### 2.1 Mutually Exclusive Subsystems
- **Bluetooth Module:** **Bluetooth 4.0** (+$2 cost, -1 battery-life, +16 productivity, -2 security). Selected for its low-energy BLE stack, high productivity contribution, and minimal security penalty compared to legacy EDR stacks.
- **Battery Pack:** **Li-Polymer 1800 mAh** (+$26 cost, +85 battery-life, 0 productivity, 0 security). Selected to provide sufficient current and net endurance for simultaneous LTE, WiFi, HD display, and quad-core operation.
- **Display & Chassis Tier:** **HD IPS Panel** (+$32 cost, -9 battery-life, +16 productivity, 0 security). Selected to deliver wide-angle high-brightness output within the $235 BOM ceiling.

### 2.2 Optional Hardware Modules
- **LTE Cellular Radio:** **Enabled** (+$3 cost, -1 battery-life, +16 productivity, -3 security).
- **WiFi Radio:** **Enabled** (+$20 cost, -10 battery-life, +20 productivity, -15 security).
- **USB Interface:** **Enabled** (+$3 cost, +10 battery-life, +20 productivity, 0 security).
- **Quad-Core Processor:** **Enabled** (+$25 cost, -10 battery-life, +30 productivity, 0 security).

### 2.3 Numeric Sizing Parameter
- **System RAM:** **4 GB** LPDDR (+$16 cost, -4 battery-life, +20 productivity, 0 security, computed at +$4, -1, +5, and 0 per GB respectively).

---

## 3. Power-On Self-Test (POST) Hardware Bring-Up Sequence

During cold boot, firmware executes subsystem initialization in the following strict 1-to-4 order:

1. **Power Management IC (PMIC):** Establishes regulated voltage rails and completes battery telemetry handshake before any RF or compute load is energized.
2. **Baseband & RF Calibration:** Executes GSM/LTE antenna impedance checks and RF front-end calibration using stabilized PMIC rails.
3. **Application Processor & RAM:** Locks SoC clocks and performs 4 GB LPDDR memory training.
4. **Display & Touch Controller:** Enables the HD IPS backlight and renders the initial splash framebuffer.

---

## 4. Configuration & Rule-Compliance Summary

### 4.1 Quantitative BOM & Attribute Totals

| Component / Subsystem | Selection / Status | Cost (USD) | Battery-Life | Productivity | Security |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Base Connectivity + GSM Modem** | Mandatory Baseline | +102 | -14 | +16 | +33 |
| **Bluetooth Module** | Bluetooth 4.0 | +2 | -1 | +16 | -2 |
| **Battery Pack** | Li-Polymer 1800 mAh | +26 | +85 | 0 | 0 |
| **Display & Chassis Tier** | HD IPS Panel | +32 | -9 | +16 | 0 |
| **LTE Cellular Radio** | Enabled | +3 | -1 | +16 | -3 |
| **WiFi Radio** | Enabled | +20 | -10 | +20 | -15 |
| **USB Interface** | Enabled | +3 | +10 | +20 | 0 |
| **Quad-Core Processor** | Enabled | +25 | -10 | +30 | 0 |
| **System RAM** | 4 GB | +16 | -4 | +20 | 0 |
| **Total Handset Configuration** | **All Rules Verified** | **$229** | **46** | **154** | **13** |

### 4.2 Hard Rule Verification (Section 5)

| Rule | Requirement / Constraint | Computed Result / Configuration State | Status |
| :--- | :--- | :--- | :---: |
| **1. BOM Cost Ceiling** | Total cost <= $235 (variable <= $133) | **$229** (variable = $127; $6 margin) | **PASS** |
| **2. Minimum Net Battery-Life** | Total score >= 35 (variable >= 49) | **46** (variable = +60; +11 margin) | **PASS** |
| **3. Minimum Security Score** | Total score >= 10 (variable >= -23) | **13** (variable = -20; +3 margin) | **PASS** |
| **4. Minimum Productivity Score** | Total score >= 55 (variable >= 39) | **154** (variable = +138; +99 margin) | **PASS** |
| **5. LTE Battery Requirement** | LTE != Li-Ion 1150 mAh (>= 1400 mAh) | LTE Enabled + Li-Polymer 1800 mAh | **PASS** |
| **6. Quad-Core Coupling** | RAM >= 4 GB and != Li-Ion 1150 mAh | 4 GB RAM + Li-Polymer 1800 mAh | **PASS** |
| **7. OLED Framebuffer** | Low-Power OLED requires RAM >= 4 GB | HD IPS Panel selected (4 GB RAM installed) | **PASS** |
| **8. Wireless Security** | WiFi != Bluetooth 2.0 EDR | WiFi Enabled + Bluetooth 4.0 | **PASS** |
| **9. POST: Power -> Compute** | PMIC before Application Processor & RAM | Step 1 (PMIC) < Step 3 (App Proc & RAM) | **PASS** |
| **10. POST: Compute -> Display** | App Proc & RAM before Display & Touch | Step 3 (App Proc & RAM) < Step 4 (Display) | **PASS** |
| **11. POST: LTE RF Rails** | If LTE enabled, PMIC before Baseband & RF | LTE Enabled; Step 1 (PMIC) < Step 2 (RF) | **PASS** |
