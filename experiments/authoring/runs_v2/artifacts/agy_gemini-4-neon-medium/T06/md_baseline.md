# Mobile Device Hardware BOM Specification (`MobilePhone_4` — Task T06)

## 1. Specification Objective & Fixed Platform Baseline

This specification defines a single, production-ready hardware Bill of Materials (BOM), memory sizing allocation, and Power-On Self-Test (POST) bring-up sequence for a configurable mobile handset derived from the ClaferMoo `MobilePhone_4` feature model. The selected configuration maximizes compute throughput and wireless connectivity while maintaining compliance with all hard cost, battery-life, productivity, security, hardware compatibility, and initialization precedence constraints.

Every handset incorporates the mandatory fixed platform baseline:

- **Base Connectivity (Mandatory):** +$101 BOM cost, -12 battery-life score, +14 productivity score, +43 security score.
- **GSM Modem (Mandatory):** +$1 BOM cost, -2 battery-life score, +2 productivity score, -10 security score.
- **Fixed Baseline Subtotal:** **+$102** BOM cost, **-14** battery-life score, **+16** productivity score, **+33** security score.

---

## 2. Selected Hardware Configuration

### 2.1 Mutually Exclusive Subsystems

- **Bluetooth Module:** **Bluetooth 4.0** (+$2 cost, -1 battery-life, +16 productivity, -2 security). Selected for its low-energy BLE stack, high productivity contribution, and minimal security penalty compared to legacy EDR options.
- **Battery Pack:** **Li-Polymer 1800 mAh** (+$26 cost, +85 battery-life, 0 productivity, 0 security). Selected to provide high peak current headroom for LTE and Quad-Core operation while maintaining a strong net battery-life margin.
- **Display & Chassis Tier:** **HD IPS Panel** (+$32 cost, -9 battery-life, +16 productivity, 0 security). Selected to deliver wide-angle high-definition visuals within the $235 BOM ceiling without triggering OLED cost overhead.

### 2.2 Optional Hardware Modules

- **LTE Cellular Radio:** **Enabled** (+$3 cost, -1 battery-life, +16 productivity, -3 security). Provides 4G cellular broadband supported by the 1800 mAh battery pack.
- **WiFi Radio:** **Enabled** (+$20 cost, -10 battery-life, +20 productivity, -15 security). Provides 802.11 wireless LAN connectivity paired securely with Bluetooth 4.0.
- **USB Interface:** **Enabled** (+$3 cost, +10 battery-life, +20 productivity, 0 security). Supports wired data transfer and external charging with a net positive battery-life contribution.
- **Quad-Core Processor:** **Enabled** (+$25 cost, -10 battery-life, +30 productivity, 0 security). Delivers high-throughput application processing supported by 4 GB RAM and the 1800 mAh battery pack.

### 2.3 Numeric Sizing Parameters

- **System RAM:** **4 GB** LPDDR (+$16 cost, -4 battery-life, +20 productivity, 0 security; computed at +$4/GB, -1/GB, +5/GB, and 0/GB). Satisfies Quad-Core memory coupling while preserving BOM cost and battery-life margins.

---

## 3. Power-On Self-Test (POST) Hardware Bring-Up Sequence

During cold boot, platform firmware initializes the four hardware subsystems in the following strict 1-to-4 order:

1. **Power Management IC (PMIC):** Establishes regulated voltage rails and completes battery telemetry handshake before powering compute or RF domains.
2. **Application Processor & RAM:** Locks SoC clocks and completes LPDDR memory training once PMIC rails stabilize.
3. **Baseband & RF Calibration:** Executes GSM/LTE antenna impedance verification and RF front-end calibration under stable PMIC power rails.
4. **Display & Touch Controller:** Enables panel backlight and outputs the boot splash framebuffer after compute and memory initialization finish.

---

## 4. Configuration & Rule-Compliance Summary

### 4.1 Exact BOM & Metric Totals

| Subsystem / Parameter | Selection | Cost (USD) | Battery-Life | Productivity | Security |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Fixed Platform Baseline | Base Connectivity + GSM Modem | +102 | -14 | +16 | +33 |
| Bluetooth Module | Bluetooth 4.0 | +2 | -1 | +16 | -2 |
| Battery Pack | Li-Polymer 1800 mAh | +26 | +85 | 0 | 0 |
| Display & Chassis Tier | HD IPS Panel | +32 | -9 | +16 | 0 |
| LTE Cellular Radio | Enabled | +3 | -1 | +16 | -3 |
| WiFi Radio | Enabled | +20 | -10 | +20 | -15 |
| USB Interface | Enabled | +3 | +10 | +20 | 0 |
| Quad-Core Processor | Enabled | +25 | -10 | +30 | 0 |
| System RAM | 4 GB | +16 | -4 | +20 | 0 |
| **Variable Options Subtotal** | — | **+127** | **+60** | **+138** | **-20** |
| **Grand Total** | — | **$229** | **46** | **154** | **13** |

### 4.2 Hard-Rule Verification

| Rule | Requirement | Computed / Selected Value | Status |
| :--- | :--- | :--- | :---: |
| 1. BOM Cost Ceiling | Total <= $235 (variable <= $133) | $229 (variable $127; margin $6) | PASS |
| 2. Min Battery-Life | Total >= 35 (variable >= 49) | 46 (variable +60; margin +11) | PASS |
| 3. Min Security Score | Total >= 10 (variable >= -23) | 13 (variable -20; margin +3) | PASS |
| 4. Min Productivity | Total >= 55 (variable >= 39) | 154 (variable +138; margin +99) | PASS |
| 5. LTE Battery | LTE requires >= 1400 mAh | LTE Enabled + Li-Polymer 1800 mAh | PASS |
| 6. Quad-Core Coupling | RAM >= 4 GB and != 1150 mAh | Quad-Core + 4 GB RAM + 1800 mAh | PASS |
| 7. OLED Framebuffer | OLED requires RAM >= 4 GB | HD IPS Panel selected (N/A; RAM is 4 GB) | PASS |
| 8. Wireless Security | WiFi incompatible with BT 2.0 EDR | WiFi Enabled + Bluetooth 4.0 | PASS |
| 9. POST Power-Compute | PMIC before App Processor & RAM | Step 1 < Step 2 | PASS |
| 10. POST Compute-Display | App Processor & RAM before Display | Step 2 < Step 4 | PASS |
| 11. POST LTE RF Rails | LTE enabled: PMIC before Baseband/RF | Step 1 < Step 3 | PASS |
