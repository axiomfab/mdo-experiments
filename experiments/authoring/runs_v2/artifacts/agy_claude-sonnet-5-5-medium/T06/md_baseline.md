# MobilePhone_4 Handset Hardware BOM and Bring-Up Specification

## 1. Purpose and Scope

This document specifies one fully determined configuration of the `MobilePhone_4` handset. It covers the hardware Bill of Materials (BOM), the RAM sizing, and the power-on self-test (POST) bring-up order. Every choice comes from the Data Sheet. The configuration meets all hard rules in Section 5 of the Data Sheet.

The design balances four metrics: BOM cost (USD), battery-life score, productivity score, and security score. It uses a modern Bluetooth stack, a mid-capacity battery, and a mid-tier display. It enables LTE and USB, and leaves WiFi and Quad-Core disabled to protect the security and cost budgets.

## 2. Fixed Platform Baseline

| Subsystem | Cost | Battery | Productivity | Security |
| :--- | :---: | :---: | :---: | :---: |
| Base Connectivity | +101 | -12 | +14 | +43 |
| GSM Modem | +1 | -2 | +2 | -10 |
| **Baseline subtotal** | **+102** | **-14** | **+16** | **+33** |

## 3. Selected Configuration

- **Bluetooth Module:** Bluetooth 4.0. It has the best productivity and the smallest security penalty, and it is compatible with every other choice.
- **Battery Pack:** Li-Ion 1400 mAh. It is the minimum pack that supports LTE and costs less than the 1800 mAh pack.
- **Display and Chassis Tier:** HD IPS Panel. It has no RAM prerequisite, and its productivity is sufficient.
- **System RAM:** 4 GB. This gives a good productivity return per dollar.
- **LTE Cellular Radio:** Enabled.
- **WiFi Radio:** Disabled. This avoids the −15 security penalty and the −10 battery penalty.
- **USB Interface:** Enabled. It adds battery and productivity for only 3 USD.
- **Quad-Core Processor:** Disabled. This saves 25 USD and 10 battery points.

## 4. POST Bring-Up Sequence

| Order | Subsystem |
| :---: | :--- |
| 1 | Power Management IC (PMIC) |
| 2 | Baseband & RF Calibration |
| 3 | Application Processor & RAM |
| 4 | Display & Touch Controller |

## 5. Configuration & Rule-Compliance Summary

### 5.1 Variable Contributions

| Item | Choice | Cost | Battery | Productivity | Security |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Bluetooth | 4.0 | +2 | -1 | +16 | -2 |
| Battery | Li-Ion 1400 mAh | +15 | +70 | 0 | 0 |
| Display | HD IPS Panel | +32 | -9 | +16 | 0 |
| RAM | 4 GB (4 × per-GB) | +16 | -4 | +20 | 0 |
| LTE | Enabled | +3 | -1 | +16 | -3 |
| WiFi | Disabled | 0 | 0 | 0 | 0 |
| USB | Enabled | +3 | +10 | +20 | 0 |
| Quad-Core | Disabled | 0 | 0 | 0 | 0 |
| **Variable total** | | **71** | **65** | **88** | **-5** |
| Fixed baseline | | 102 | -14 | 16 | 33 |
| **Grand total** | | **173** | **51** | **104** | **28** |

### 5.2 Hard-Rule Verification

| # | Rule | Computation | Result |
| :---: | :--- | :--- | :---: |
| 1 | Total cost ≤ 235 | 102 + 71 = 173 | Pass (62 USD margin) |
| 2 | Battery ≥ 35 | -14 + 65 = 51 | Pass (margin 16) |
| 3 | Security ≥ 10 | 33 + (-5) = 28 | Pass (margin 18) |
| 4 | Productivity ≥ 55 | 16 + 88 = 104 | Pass (margin 49) |
| 5 | LTE is incompatible with Li-Ion 1150 mAh | LTE enabled, battery is 1400 mAh | Pass |
| 6 | Quad-Core needs RAM ≥ 4 GB and a pack other than 1150 mAh | Quad-Core disabled, so the rule does not apply (RAM is 4 GB and the pack is 1400 mAh anyway) | Pass |
| 7 | OLED needs RAM ≥ 4 GB | OLED not selected (display is HD IPS), so the rule does not apply (RAM is 4 GB anyway) | Pass |
| 8 | WiFi cannot be combined with Bluetooth 2.0 | WiFi disabled and Bluetooth is 4.0 | Pass |
| 9 | PMIC before Application Processor & RAM | PMIC is 1, Application Processor & RAM is 3 | Pass |
| 10 | Application Processor & RAM before Display & Touch | Application Processor & RAM is 3, Display & Touch is 4 | Pass |
| 11 | If LTE is enabled, PMIC before Baseband & RF | LTE enabled, PMIC is 1, Baseband & RF is 2 | Pass |

## 6. Cross-Check of Equivalent Variable Thresholds

- **Variable cost:** 71 ≤ 133.
- **Variable battery:** 65 ≥ 49.
- **Variable security:** -5 ≥ -23.
- **Variable productivity:** 88 ≥ 39.

## 7. Design Rationale

The mutually exclusive groups each have exactly one selection: one Bluetooth module, one battery pack, and one display tier. RAM is fixed at 4 GB, a discrete allowed value. The optional modules have explicit states: LTE enabled, WiFi disabled, USB enabled, and Quad-Core disabled.

The 1400 mAh battery meets the LTE requirement. The 4 GB RAM would also satisfy the OLED and Quad-Core memory rules if the configuration were changed later.

The final BOM cost is **173 USD**. The final scores are **51** for battery life, **104** for productivity, and **28** for security. All eleven hard rules are satisfied.
