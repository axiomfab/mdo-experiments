# Hardware Platform & POST Specification: `MobilePhone_4` (Task T06)

## 1. Platform Overview

This specification defines a single, production-ready hardware Bill of Materials (BOM), memory sizing configuration, and cold-boot Power-On Self-Test (POST) bring-up sequence for a mobile handset grounded strictly in the `clafermoo:MobilePhone_4` model. The platform pairs broadband wireless connectivity and an active-matrix OLED display with high-density battery capacity and expanded LPDDR memory, satisfying all cost, endurance, security, productivity, compatibility, and initialization constraints.

## 2. Committed Hardware Configuration & Memory Sizing

### 2.1 Mandatory Fixed Baseline
- **Base Connectivity:** Included (`+101` USD, `-12` Battery-Life, `+14` Productivity, `+43` Security).
- **GSM Modem:** Included (`+1` USD, `-2` Battery-Life, `+2` Productivity, `-10` Security).

### 2.2 Mutually Exclusive Subsystem Selections
- **Bluetooth Module:** **Bluetooth 4.0** (`+2` USD, `-1` Battery-Life, `+16` Productivity, `-2` Security). Selected over Bluetooth 2.0 EDR and Bluetooth 2.1 EDR for BLE efficiency, high productivity yield, and wireless security compliance alongside WiFi.
- **Battery Pack:** **Li-Polymer 1800 mAh** (`+26` USD, `+85` Battery-Life, `0` Productivity, `0` Security). Selected over Li-Ion 1150 mAh and Li-Ion 1400 mAh to sustain LTE, WiFi, OLED, and 6 GB RAM loads with ample net battery margin.
- **Display & Chassis Tier:** **Low-Power OLED** (`+46` USD, `-6` Battery-Life, `+22` Productivity, `+4` Security). Selected over Compact LCD and HD IPS Panel for superior visual productivity and integrated privacy-filter security gain.

### 2.3 Independent Optional Hardware Modules
- **LTE Cellular Radio:** **Enabled** (`+3` USD, `-1` Battery-Life, `+16` Productivity, `-3` Security).
- **WiFi Radio:** **Enabled** (`+20` USD, `-10` Battery-Life, `+20` Productivity, `-15` Security).
- **USB Interface:** **Enabled** (`+3` USD, `+10` Battery-Life, `+20` Productivity, `0` Security).
- **Quad-Core Processor:** **Disabled** (`0` USD, `0` Battery-Life, `0` Productivity, `0` Security). Omitted to preserve the $235 BOM ceiling and maximize battery longevity.

### 2.4 Numeric Sizing Parameter
- **System RAM:** **`6` GB** (`+24` USD at `+4`/GB, `-6` Battery-Life at `-1`/GB, `+30` Productivity at `+5`/GB, `0` Security at `0`/GB). Exceeds the 4 GB minimum framebuffer threshold required by the Low-Power OLED panel.

## 3. Power-On Self-Test (POST) Hardware Bring-Up Sequence

During cold boot, system firmware executes hardware bring-up in the following strict 1-to-4 order:

1. **Power Management IC (PMIC):** Establishes regulated voltage rails and completes the 1800 mAh battery telemetry handshake prior to RF calibration and SoC power-up.
2. **Baseband & RF Calibration:** Performs GSM and LTE antenna impedance verification and RF front-end calibration over stabilized PMIC rails.
3. **Application Processor & RAM:** Locks SoC system clocks and executes 6 GB LPDDR memory training for framebuffer readiness.
4. **Display & Touch Controller:** Enables the Low-Power OLED panel and outputs the boot splash framebuffer.

## 4. Configuration & Rule-Compliance Summary

### 4.1 Hardware BOM & Attribute Ledger

| Subsystem / Parameter | Committed Selection / State | Cost (USD) | Battery-Life | Productivity | Security |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Base Connectivity | Mandatory Baseline | +101 | -12 | +14 | +43 |
| GSM Modem | Mandatory Baseline | +1 | -2 | +2 | -10 |
| **Fixed Baseline Subtotal** | **Included** | **+102** | **-14** | **+16** | **+33** |
| Bluetooth Module | **Bluetooth 4.0** | +2 | -1 | +16 | -2 |
| Battery Pack | **Li-Polymer 1800 mAh** | +26 | +85 | 0 | 0 |
| Display & Chassis Tier | **Low-Power OLED** | +46 | -6 | +22 | +4 |
| LTE Cellular Radio | **Enabled** | +3 | -1 | +16 | -3 |
| WiFi Radio | **Enabled** | +20 | -10 | +20 | -15 |
| USB Interface | **Enabled** | +3 | +10 | +20 | 0 |
| Quad-Core Processor | **Disabled** | 0 | 0 | 0 | 0 |
| System RAM | **`6` GB** (`6` x per-GB rate) | +24 | -6 | +30 | 0 |
| **Variable Options Subtotal** | **Configured Additions** | **+124** | **+71** | **+124** | **-16** |
| **Platform Total** | **Baseline + Variable** | **$226** | **57** | **140** | **17** |

### 4.2 Section 5 Hard-Rule Compliance Verification

| Rule | Requirement Summary | Computed Value / Configuration Proof | Status |
| :---: | :--- | :--- | :---: |
| **1** | Total BOM Cost `<= $235` (variable `<= $133`) | `$102 + $124 = $226 <= $235` (`$124 <= $133`) | **PASS** |
| **2** | Net Battery-Life Score `>= 35` (variable `>= 49`) | `-14 + 71 = 57 >= 35` (`71 >= 49`) | **PASS** |
| **3** | Security Score `>= 10` (variable `>= -23`) | `33 - 16 = 17 >= 10` (`-16 >= -23`) | **PASS** |
| **4** | Productivity Score `>= 55` (variable `>= 39`) | `16 + 124 = 140 >= 55` (`124 >= 39`) | **PASS** |
| **5** | LTE incompatible with Li-Ion 1150 mAh | LTE Enabled with **Li-Polymer 1800 mAh** | **PASS** |
| **6** | Quad-Core requires RAM `>= 4` GB, not 1150 mAh | **Quad-Core Processor Disabled** (vacuously satisfied) | **PASS** |
| **7** | Low-Power OLED requires System RAM `>= 4` GB | Low-Power OLED paired with **`6` GB RAM** (`6 >= 4`) | **PASS** |
| **8** | WiFi incompatible with Bluetooth 2.0 EDR | WiFi Enabled with **Bluetooth 4.0** | **PASS** |
| **9** | POST: PMIC before Application Processor & RAM | Step `1` (PMIC) precedes Step `3` (Compute/RAM) | **PASS** |
| **10** | POST: Compute/RAM before Display & Touch | Step `3` (Compute/RAM) precedes Step `4` (Display) | **PASS** |
| **11** | POST: If LTE Enabled, PMIC before Baseband/RF | LTE Enabled; Step `1` (PMIC) precedes Step `2` (RF) | **PASS** |
