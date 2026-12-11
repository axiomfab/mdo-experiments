# MobilePhone_4 Hardware BOM and POST Bring-Up Specification (Task T06)

## 1. Scope

This document specifies one complete hardware configuration for the `MobilePhone_4` handset, along with its power-on self-test (POST) bring-up order. It covers every mutually exclusive option, every optional module, the RAM size and the boot sequence, and checks them against all hard rules in Data Sheet Section 5.

The design aims for high productivity and a high security score. It uses the high-density battery so that cost and battery-life targets are still met.

## 2. Fixed Platform Baseline

Every handset includes two mandatory subsystems:

- **Base Connectivity:** cost +101, battery-life −12, productivity +14, security +43
- **GSM Modem:** cost +1, battery-life −2, productivity +2, security −10

The baseline subtotal is cost **102 USD**, battery-life **−14**, productivity **+16** and security **+33**.

## 3. Selected Configuration

### 3.1 Mutually Exclusive Choices

- **Bluetooth module: Bluetooth 4.0.** It gives the most productivity (+16) with the smallest security penalty (−2). Its +2 USD cost is negligible.
- **Battery pack: Li-Polymer 1800 mAh.** It gives the highest battery-life contribution (+85). It also meets the battery requirements for LTE (Rule 5) and the Quad-Core processor (Rule 6).
- **Display and chassis tier: Low-Power OLED.** It is the only display with a positive security score (+4), and it adds +22 productivity. It requires at least 4 GB of RAM, which this configuration meets (Rule 7).

### 3.2 Optional Modules

| Module | State | Rationale |
| :--- | :---: | :--- |
| LTE Cellular Radio | **Enabled** | +16 productivity for +3 USD. The 1800 mAh pack meets Rule 5. |
| WiFi Radio | **Disabled** | Avoids a −15 security and −10 battery-life penalty. It is not needed to reach the productivity minimum. |
| USB Interface | **Enabled** | Adds +10 battery-life and +20 productivity for +3 USD. |
| Quad-Core Processor | **Enabled** | +30 productivity. Rule 6 is met by 4 GB RAM and the 1800 mAh pack. |

### 3.3 Numeric Sizing

- **System RAM: 4 GB.** This is the minimum needed for both Quad-Core (Rule 6) and OLED (Rule 7). Its contribution is 4 × (cost +4, battery-life −1, productivity +5, security 0), which equals cost **+16**, battery-life **−4**, productivity **+20** and security **0**.

## 4. POST Hardware Bring-Up Sequence

| Order | Subsystem | Justification |
| :---: | :--- | :--- |
| 1 | Power Management IC (PMIC) | Power rails and battery telemetry must be up before any other block starts (Rules 9 and 11). |
| 2 | Baseband & RF Calibration | LTE is enabled, so this runs after the PMIC (Rule 11). |
| 3 | Application Processor & RAM | Runs after the PMIC (Rule 9) and before the display (Rule 10). |
| 4 | Display & Touch Controller | The framebuffer needs trained LPDDR memory first (Rule 10). |

## 5. Attribute Roll-Up

| Item | Cost (USD) | Battery-Life | Productivity | Security |
| :--- | :---: | :---: | :---: | :---: |
| Fixed baseline | 102 | −14 | +16 | +33 |
| Bluetooth 4.0 | +2 | −1 | +16 | −2 |
| Li-Polymer 1800 mAh | +26 | +85 | 0 | 0 |
| Low-Power OLED | +46 | −6 | +22 | +4 |
| LTE (on) | +3 | −1 | +16 | −3 |
| WiFi (off) | 0 | 0 | 0 | 0 |
| USB (on) | +3 | +10 | +20 | 0 |
| Quad-Core (on) | +25 | −10 | +30 | 0 |
| RAM 4 GB | +16 | −4 | +20 | 0 |
| **Variable subtotal** | **121** | **+73** | **+124** | **−1** |
| **Handset total** | **223** | **59** | **140** | **32** |

## 6. Configuration and Rule-Compliance Summary

| # | Rule | Requirement | Configuration Value | Status |
| :---: | :--- | :--- | :--- | :---: |
| 1 | BOM cost ceiling | ≤ 235 USD (variable ≤ 133) | 223 USD (variable 121) | ✅ |
| 2 | Minimum battery-life | ≥ 35 (variable ≥ 49) | 59 (variable 73) | ✅ |
| 3 | Minimum security | ≥ 10 (variable ≥ −23) | 32 (variable −1) | ✅ |
| 4 | Minimum productivity | ≥ 55 (variable ≥ 39) | 140 (variable 124) | ✅ |
| 5 | LTE battery requirement | LTE not paired with 1150 mAh | LTE on, 1800 mAh | ✅ |
| 6 | Quad-Core coupling | RAM ≥ 4 GB and not 1150 mAh | 4 GB, 1800 mAh | ✅ |
| 7 | OLED framebuffer | RAM ≥ 4 GB | 4 GB | ✅ |
| 8 | Wireless security | WiFi not paired with BT 2.0 EDR | WiFi off, BT 4.0 | ✅ |
| 9 | PMIC before AP & RAM | Position 1 before position 3 | 1 → 3 | ✅ |
| 10 | AP & RAM before display | Position 3 before position 4 | 3 → 4 | ✅ |
| 11 | PMIC before baseband (if LTE on) | Position 1 before position 2 | 1 → 2 | ✅ |

## 7. Conclusion

This configuration meets all eleven hard rules:

- **Cost:** 12 USD of headroom under the ceiling.
- **Battery-life:** 24 points above the minimum.
- **Security:** 22 points above the minimum.
- **Productivity:** 85 points above the minimum.

Disabling WiFi is what keeps security high while still allowing the Quad-Core, OLED and LTE options. The 1800 mAh Li-Polymer pack meets every power-coupling rule. The bring-up order PMIC → Baseband & RF → AP & RAM → Display meets all unconditional rules and the LTE-conditional rule.
