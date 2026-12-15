# Al Dhafra Water Sentinel

A water and farm monitoring project for Al Dhafra, combining a Raspberry Pi gateway, configurable sensor interfaces, server storage and dashboard workflows.

Developed by Team Ezin.

## Purpose

Help farm owners and staff monitor water conditions, identify changes that require attention and maintain a record of measurements and responses.

## System Architecture

Sensor probes → Raspberry Pi gateway → HTTPS ingestion API → Server database

The gateway also provides a local display for readings, incidents and connection status. A separate React dashboard provides the administration interface.

## Python Gateway

The gateway handles:

- Reading enabled sensors through 1-Wire, I2C and RS485 Modbus.
- Applying configured calibration and measurement conversions.
- Checking readings against site-specific limits.
- Recording incidents and operator responses.
- Saving telemetry locally in SQLite.
- Sending queued measurements to a configured server.
- Retrying failed uploads when connectivity returns.

Unavailable sensors are reported explicitly. Each reading includes its source, unit and status.

## Supported Sensor Interfaces

| Interface | Measurements |
|---|---|
| DS18B20 / 1-Wire | Water and soil temperature |
| ADS1115 / I2C | Conditioned analogue signals for pH, conductivity, turbidity and soil moisture |
| RS485 Modbus RTU | Compatible ORP and dissolved-oxygen probes |
| BME280 / I2C | Air temperature, humidity and pressure |

Sensor addresses, register mappings, units and calibration depend on the connected hardware.

## Data and Connectivity

Each telemetry packet contains:

- Unique packet identifier.
- Gateway identifier.
- Measurement timestamp.
- Sensor readings, units and status.
- Incident records.

The gateway uses the Raspberry Pi’s available network connection, including a configured cellular modem or router with an IoT SIM.

Uploads use HTTPS and bearer-token authentication. Failed packets remain in the local queue for retry. Packet identifiers allow the receiving server to prevent duplicate storage.

## Server

The Python receiver accepts authenticated telemetry and stores packets in SQLite.

Available endpoints:

- `POST /api/telemetry` — receive and store a packet.
- `GET /api/latest` — retrieve the latest received packet.

Remote access requires HTTPS termination. Device credentials remain outside the source repository.

## Local Display

The compact Python dashboard provides:

- Sensor measurements and units.
- Reading freshness.
- Incident details.
- Acknowledgement and resolution controls.
- Upload status and queue size.

Layouts are provided for 480 × 320 and 320 × 240 displays.

## Administration Dashboard

The separate React application provides farm-location views, measurement panels, incident workflows and farm-management screens.

Connecting this interface to gateway telemetry requires an API adapter to the ingestion server. The local Python display reads gateway state directly.

## Measurement Quality

Calibration records and site-specific thresholds determine how measurements are interpreted. Alerts indicate conditions requiring review; they do not independently identify pollutants, diagnose disease or prescribe treatment.

Hardware compatibility and measurement accuracy must be validated with the selected sensors before field deployment.

## Team

**Team Ezin**

- Ajmal Chengannakunnan
- Sibitha Marakkar Ajmal
- Adhil Sha Akbar

## License

MIT License. See `LICENSE`.