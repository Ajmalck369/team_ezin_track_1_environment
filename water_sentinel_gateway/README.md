# Al Dhafra Water Sentinel — hardware gateway

Python acquisition code with a small-screen dashboard, incident records and an HTTPS telemetry outbox. This repository contains no sensor simulator. Disabled or failed sensors show no measurement. Hardware support is implemented for the interfaces below, but has not been validated on your boards.

## Interfaces

| Sensor | Interface | Configuration needed |
|---|---|---|
| DS18B20 temperature | Linux 1-Wire | Exact device ID |
| pH signal board | ADS1115 analogue input | Safe input voltage and measured calibration points |
| EC signal board | ADS1115 analogue input | Calibration points and output units |
| Turbidity signal board | ADS1115 analogue input | Calibration curve within supported range |
| Soil moisture board | ADS1115 analogue input | Dry/wet calibration |
| ORP RS485 probe | Modbus RTU via USB-RS485 | Manufacturer register, address, baud, scaling and signedness |
| BME280 air temperature/humidity/pressure | I2C | Actual I2C address |
| Second DS18B20 soil temperature | Linux 1-Wire | Separate exact device ID |
| Optional dissolved oxygen probe | Modbus RTU | Compatible single-register format and manufacturer calibration |

RS485 does not automatically mean Modbus. This driver supports a single 16-bit register value per reading, not proprietary frames or multi-register float formats. Adapt the protocol only after reading your sensor manual.

## Install

```bash
sudo apt update
sudo apt install python3-venv python3-tk
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp config.example.json config.json
```

Use Raspberry Pi OS's configuration utility to enable I2C and 1-Wire as required, and configure serial permissions for your USB adapter. Confirm GPIO availability against your LCD pinout first. Edit config.json using docs/WIRING_AND_CALIBRATION.md. All channels start disabled deliberately; enable each only when configured.

```bash
python run.py --config config.json --fullscreen --width 480 --height 320
```

For 320 x 240: change width/height accordingly. For background acquisition without a desktop:

```bash
python run.py --config config.json --headless
```

For one sample and diagnostic output:

```bash
python run.py --config config.json --once
```

The readings page displays measured engineering values. Raw analogue voltage and sensor error details are saved in data/latest.json. Calibration is piecewise linear between your measured reference points; there is no extrapolation. Nonlinear boards require enough valid points or a manufacturer-specific conversion driver. No automatic nutrient dosing, diagnosis or treatment is included.

## Cellular upload

Set uplink.url to your HTTPS telemetry endpoint, then export the actual per-device token before starting:

```bash
export SENTINEL_TOKEN='YOUR_DEVICE_TOKEN'
python run.py --config config.json --headless
```

Do not commit tokens. The IoT SIM must be inside a compatible modem/HAT/router that provides a working Linux IP connection. The Python code uses that connection; it does not configure an unknown modem or guess Etisalat APN settings. See docs/CELLULAR_AND_SERVER.md.

Samples and incident snapshots queue in SQLite. A separate upload thread retries with bounded backoff, retaining failed packets. Successful 2xx responses remove packets. packet_id is also sent as Idempotency-Key; the server must deduplicate it. Uploads verify TLS certificates and refuse redirects. The example server implements durable insert/deduplication. Queue capacity defaults to 10,000; when full, new packets are not queued and a local storage incident is raised. Latest local readings continue. Manage disk retention for longer deployment.

## Testing and evidence

```bash
python -m unittest discover -s tests -v
```

Software tests exercise parsing, calibration, missing hardware handling, queue persistence, incidents and server ingestion. They do not validate physical measurements or cellular coverage. Record actual sensor models, calibration dates, wiring, Pi OS and field results before claiming a working hardware installation.

Upload this folder's contents to your Environment repository. Use genuine commit dates and your registered team member's Git identity. config.json, data and credentials are excluded. Keep the simulation as a separate labelled demo if you also upload it.

The earlier static React admin dashboard is not wired to this endpoint; an API adapter is needed to consume real gateway telemetry. This package's Tk display reads actual local gateway state directly.
